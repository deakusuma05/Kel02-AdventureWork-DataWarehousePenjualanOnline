'use strict';

// Kelompok 02 — Resilient Vercel OLAP Reverse Proxy for Native Mondrian/JPivot.
// - Forwards GET, POST, HEAD, query strings, form bodies, binary responses (charts/XLS),
//   and JSESSIONID cookies transparently to the LXC origin (https://kel02-dwo.islab.web.id).
// - Automatically retries transient 502/503/504 responses from Cloudflare Tunnel connectors
//   so users get HTTP 200 on the first load without manual refreshing.
// - Strictly allowlists only the shipped OLAP dynamic endpoints (prevents SSRF/path traversal).

const ORIGIN = 'https://kel02-dwo.islab.web.id';
const MAX_ATTEMPTS = 12;
const RETRY_DELAY_MS = 85;
const ATTEMPT_TIMEOUT_MS = 18000;

const ALLOWED_PATHS = new Set([
  'view.jsp',
  'index.jsp',
  'index.html',
  'kel02-olap.html',
  'export.jsp',
  'print.jsp',
  'testpage.jsp',
  'logout.jsp',
  'busy.jsp',
  'error.jsp',
  'wcf/showxml.jsp',
  'DisplayChart',
  'GetChart',
  'j_security_check',
  'login.html',
  'login-error.html'
]);

const OLAP_CSP =
  "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; frame-src 'self'; " +
  "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function rewriteSetCookie(raw) {
  // Remove upstream Domain so the browser binds JSESSIONID to the Vercel host.
  let c = String(raw).replace(/;\s*Domain=[^;]*/gi, '');
  if (!/;\s*Path=/i.test(c)) c += '; Path=/olap';
  if (!/;\s*SameSite=/i.test(c)) c += '; SameSite=Lax';
  if (!/;\s*Secure\b/i.test(c)) c += '; Secure';
  return c;
}

function rewriteLocation(loc) {
  if (!loc) return loc;
  return String(loc)
    .replace(/^https?:\/\/kel02-dwo\.islab\.web\.id/i, '')
    .replace(/^http:\/\/127\.0\.0\.1:808[01]/i, '');
}

async function handler(req, res) {
  const parsed = new URL(req.url, 'https://kel02-online-sales-dashboard.vercel.app');
  const rawPath = (parsed.searchParams.get('__olapPath') || 'view.jsp').replace(/^\/+/, '');
  parsed.searchParams.delete('__olapPath');

  if (!ALLOWED_PATHS.has(rawPath)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not Found');
    return;
  }

  const qs = parsed.searchParams.toString();
  const targetUrl = `${ORIGIN}/olap/${rawPath}${qs ? '?' + qs : ''}`;
  const method = (req.method || 'GET').toUpperCase();
  const bodyBuf = method === 'GET' || method === 'HEAD' ? null : await readRawBody(req);

  const forwardHeaders = {
    'Accept': req.headers['accept'] || '*/*',
    'Accept-Language': req.headers['accept-language'] || 'id,en;q=0.9',
    'User-Agent': req.headers['user-agent'] || 'Kel02-Vercel-OLAP-Proxy/1.0'
  };
  if (req.headers['cookie']) forwardHeaders['Cookie'] = req.headers['cookie'];
  if (req.headers['content-type']) forwardHeaders['Content-Type'] = req.headers['content-type'];
  if (req.headers['referer']) forwardHeaders['Referer'] = req.headers['referer'];

  let lastResp = null;
  let lastBuf = null;
  let lastErr = null;
  let usedAttempts = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    usedAttempts = attempt;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), ATTEMPT_TIMEOUT_MS);
    try {
      const upstream = await fetch(targetUrl, {
        method,
        headers: forwardHeaders,
        body: bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined,
        redirect: 'manual',
        signal: ac.signal
      });
      clearTimeout(timer);
      const buf = Buffer.from(await upstream.arrayBuffer());
      lastResp = upstream;
      lastBuf = buf;

      // Retry ONLY on transient gateway 502/503/504 (never arrived at Tomcat).
      if ((upstream.status === 502 || upstream.status === 503 || upstream.status === 504) && attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      break;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
    }
  }

  if (!lastResp) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>OLAP Sedang Menghubungkan</title></head>' +
      '<body style="font-family:system-ui,sans-serif;padding:40px;background:#EFF7FF;color:#102543">' +
      '<h2>Origin OLAP (LXC Tomcat) sementara tidak terjangkau</h2>' +
      '<p>Proxy sudah mencoba ' + usedAttempts + ' kali (' + String(lastErr && lastErr.message || 'timeout') + ').</p>' +
      '<p><a href="/olap/view.jsp?query=mondrian">Coba muat ulang</a> &middot; <a href="/">Kembali ke Dashboard</a></p>' +
      '</body></html>'
    );
    return;
  }

  // Copy safe response headers
  res.statusCode = lastResp.status;
  const ct = lastResp.headers.get('content-type') || 'text/html; charset=utf-8';
  res.setHeader('Content-Type', ct);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', OLAP_CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Kel02-Proxy-Attempts', String(usedAttempts));

  const cd = lastResp.headers.get('content-disposition');
  if (cd) res.setHeader('Content-Disposition', cd);

  const loc = lastResp.headers.get('location');
  if (loc) res.setHeader('Location', rewriteLocation(loc));

  const setCookies = typeof lastResp.headers.getSetCookie === 'function'
    ? lastResp.headers.getSetCookie()
    : (lastResp.headers.get('set-cookie') ? [lastResp.headers.get('set-cookie')] : []);
  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies.map(rewriteSetCookie));
  }

  if (ct.toLowerCase().includes('text/html') && lastResp.status === 200) {
    let html = lastBuf.toString('utf8');
    // Remove Cloudflare Insights beacon script so strict CSP produces zero console errors.
    html = html.replace(/<script[^>]+static\.cloudflareinsights\.com[^>]*><\/script>/gi, '');

    // If LXC has not yet pulled the latest view.jsp with the built-in MDX/SQL inspector mount,
    // inject the clean external inspector script so Vercel always displays the complete page.
    if (rawPath === 'view.jsp' && !html.includes('olap-inspector.js')) {
      const qVal = (parsed.searchParams.get('query') || 'mondrian').replace(/[^a-zA-Z0-9_-]/g, '');
      const mount =
        '\n  <section id="kel02-mdx-panel" class="kel02-inspector-root" data-active-query="' + qVal +
        '" aria-label="Uji MDX, SQL Pembanding, dan Rekonsiliasi"></section>\n';
      if (html.includes('</main>')) {
        html = html.replace('</main>', mount + '  </main>');
      }
      if (html.includes('</body>')) {
        html = html.replace('</body>', '  <script defer src="olap-inspector.js"></script>\n</body>');
      }
    }
    res.end(html);
    return;
  }

  res.end(lastBuf);
}

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: false
  }
};
