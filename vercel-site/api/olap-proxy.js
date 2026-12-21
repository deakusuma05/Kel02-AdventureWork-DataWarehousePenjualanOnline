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
      const attemptHeaders = Object.assign({}, forwardHeaders);
      if (attempt > 1) {
        attemptHeaders['Connection'] = 'close';
        attemptHeaders['Cache-Control'] = 'no-cache';
      }
      const upstream = await fetch(targetUrl, {
        method,
        headers: attemptHeaders,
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

  if (!lastResp || (rawPath === 'view.jsp' && (lastResp.status === 502 || lastResp.status === 503 || lastResp.status === 504))) {
    const qVal = (parsed.searchParams.get('query') || 'mondrian').replace(/[^a-zA-Z0-9_-]/g, '');
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', OLAP_CSP);
    res.setHeader('X-Kel02-Proxy-Attempts', String(usedAttempts));
    res.end(
      '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Analisis Data dengan OLAP — AdventureWorks Online Sales</title>' +
      '<link rel="stylesheet" href="/olap/css/k02-enterprise.css">' +
      '<link rel="stylesheet" href="/olap/kel02-theme.css"></head>' +
      '<body class="kel02-olap">' +
      '<header class="topbar">' +
      '  <div class="topbar-brand-group">' +
      '    <a class="editorial-brand" href="/">AdventureWorks<span class="dot">.</span></a>' +
      '    <span class="brand-divider" aria-hidden="true"></span>' +
      '    <span class="brand-meta">Online Sales DW · Kelompok 02</span>' +
      '  </div>' +
      '  <nav aria-label="Navigasi utama" class="top-primary-nav">' +
      '    <a class="top-nav-link" href="/"><span class="nav-step-num">1</span>Dashboard</a>' +
      '    <a class="top-nav-link" href="/analysis"><span class="nav-step-num">2</span>Analysis</a>' +
      '    <a class="top-nav-link" href="/eksplorasi"><span class="nav-step-num">3</span>Eksplorasi</a>' +
      '    <a class="top-nav-link active" href="/olap/view.jsp?query=mondrian" aria-current="page"><span class="nav-step-num">4</span>OLAP View</a>' +
      '  </nav>' +
      '  <div class="topbar-right">' +
      '    <span class="status-chip"><i></i><span>MENUNGGU ORIGIN LXC</span></span>' +
      '    <span class="schema-pill">Star Schema · 2011–2014</span>' +
      '  </div>' +
      '</header>' +
      '<main class="kel02-olap-body">' +
      '  <div class="kel02-page-head"><div class="kel02-page-head-row"><div>' +
      '    <h1 class="kel02-h1">AdventureWorks Online Sales - Kelompok 2<span class="kel02-dot">.</span></h1>' +
      '    <p class="kel02-desc">Tabel pivot Mondrian/JPivot live terhubung ke server LXC (<code>kel02-dwo.islab.web.id</code>).</p>' +
      '  </div></div></div>' +
      '  <div class="kel02-card" style="border-color:#F5DFA6;background:#FFFDF5">' +
      '    <h2>Origin Tomcat/Caddy LXC sedang tidak terjangkau (HTTP ' + (lastResp ? lastResp.status : 'TIMEOUT') + ' setelah ' + usedAttempts + ' percobaan)</h2>' +
      '    <p class="kel02-insp-sub">Pastikan layanan <code>kel02-web</code> &amp; <code>kel02-tomcat</code> aktif di LXC <code>ildsrv</code> dan Cloudflare Tunnel menunjuk ke alamat yang di-bind Caddy (<code>http://10.2.4.1:8081</code> setelah <code>UPDATE-CADDY.sh</code>). Panel Uji MDX, SQL Pembanding, Rekonsiliasi &amp; 6 Contoh Uji MDX tetap dapat digunakan di bawah.</p>' +
      '    <p class="kel02-actions" style="margin-top:12px">' +
      '      <a href="/olap/view.jsp?query=' + qVal + '">Coba Muat Ulang Tabel JPivot</a>' +
      '      <a href="/">Kembali ke Dashboard</a>' +
      '      <a href="/analysis">Buka Analysis 7 PB</a>' +
      '      <a href="/eksplorasi">Buka Eksplorasi Sankey</a>' +
      '    </p>' +
      '  </div>' +
      '  <section id="kel02-mdx-panel" class="kel02-inspector-root" data-active-query="' + qVal + '" aria-label="Uji MDX, SQL Pembanding, dan Rekonsiliasi"></section>' +
      '</main>' +
      '<footer class="footer"><span><strong>AdventureWorks Online Sales</strong> · OLAP Kelompok 02</span><span>Mondrian/JPivot native · read-only</span><span>SQL &amp; MDX aktual · 2011–2014</span></footer>' +
      '<script defer src="/olap/olap-inspector.js"></script></body></html>'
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
