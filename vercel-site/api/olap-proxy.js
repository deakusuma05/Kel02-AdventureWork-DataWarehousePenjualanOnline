'use strict';

// Kelompok 02 — Resilient Multi-Origin Vercel OLAP Reverse Proxy for Native Mondrian/JPivot.
// - Primary origin  : LXC Proxmox server (https://kel02-dwo.islab.web.id)
// - Failover origin : Laptop Tomcat 9 non-Cloudflare HTTPS tunnel (localhost.run / pinggy / ngrok / localtunnel),
//                     loaded from env (KEL02_OLAP_FALLBACK_ORIGINS), live GitHub Raw failover-origin.json (15s cache),
//                     and bundled vercel-site/olap/failover-origin.json.
// - Sticky upstream : Preserves JSESSIONID affinity across all 17 JPivot toolbar actions (GET/POST/Chart/XLS/PDF)
//                     via host-only cookie KEL02_OLAP_UPSTREAM, and self-heals immediately if an origin goes down
//                     (HTTP 502/503/504/520..530, timeout, or dead-tunnel page).

const fs = require('fs');
const path = require('path');

const PRIMARY_ORIGIN = 'https://kel02-dwo.islab.web.id';
const ALLOWED_ORIGIN_RE =
  /^https:\/\/(?:kel02-dwo\.islab\.web\.id|[a-z0-9.-]+\.(?:lhr\.life|localhost\.run|pinggy\.link|ngrok-free\.app|ngrok\.app|ngrok\.io|loca\.lt|trycloudflare\.com))$/i;

const GITHUB_FAILOVER_URLS = [
  'https://raw.githubusercontent.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline/main/vercel-site/olap/failover-origin.json',
  'https://raw.githubusercontent.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline/release/kel02-production/vercel-site/olap/failover-origin.json'
];

const PRIMARY_TIMEOUT_MS = 2200;
const FAILOVER_TIMEOUT_MS = 7500;
const RETRY_DELAY_MS = 80;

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

let cachedRemoteOrigins = { ts: 0, list: [] };

function sanitizeOrigin(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  return ALLOWED_ORIGIN_RE.test(trimmed) ? trimmed : null;
}

function readBundledEntries() {
  try {
    const p = path.join(__dirname, '..', 'olap', 'failover-origin.json');
    if (!fs.existsSync(p)) return [];
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    const ts = data && data.updated_at ? Date.parse(data.updated_at) || 0 : 0;
    const list = [];
    if (data && data.origin) list.push(data.origin);
    if (data && Array.isArray(data.origins)) list.push(...data.origins);
    return list.map(sanitizeOrigin).filter(Boolean).map((origin) => ({ origin, ts: ts + 1 }));
  } catch {
    return [];
  }
}

async function fetchRemoteFailoverEntries() {
  const now = Date.now();
  if (now - cachedRemoteOrigins.ts < 15000) {
    return cachedRemoteOrigins.list;
  }
  const found = [];
  for (const url of GITHUB_FAILOVER_URLS) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 1200);
    try {
      const r = await fetch(`${url}?t=${Math.floor(now / 15000)}`, {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' },
        signal: ac.signal
      });
      clearTimeout(timer);
      if (r.ok) {
        const data = await r.json();
        const ts = data && data.updated_at ? Date.parse(data.updated_at) || 0 : 0;
        if (data && data.origin) {
          const s = sanitizeOrigin(data.origin);
          if (s) found.push({ origin: s, ts });
        }
        if (data && Array.isArray(data.origins)) {
          for (const item of data.origins) {
            const s = sanitizeOrigin(item);
            if (s) found.push({ origin: s, ts });
          }
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }
  cachedRemoteOrigins = { ts: now, list: found };
  return found;
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      out[k] = v;
    }
  }
  return out;
}

function stripProxyCookie(cookieHeader) {
  if (!cookieHeader) return '';
  return String(cookieHeader)
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p && !/^KEL02_OLAP_UPSTREAM=/i.test(p))
    .join('; ');
}

function isGatewayOrTunnelDown(status, buf, contentType) {
  if (status === 502 || status === 503 || status === 504 || (status >= 520 && status <= 530)) {
    return true;
  }
  if ((status === 404 || status === 400 || status === 200) && String(contentType || '').toLowerCase().includes('text/html') && buf && buf.length < 16384) {
    const snippet = buf.toString('utf8');
    if (
      /No tunnel here|There is no localhost\.run tunnel|ERR_NGROK_|Tunnel .* not found|503 - Tunnel Unavailable|Tunnel Unavailable/i.test(
        snippet
      )
    ) {
      return true;
    }
  }
  return false;
}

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
  let c = String(raw).replace(/;\s*Domain=[^;]*/gi, '');
  if (!/;\s*Path=/i.test(c)) c += '; Path=/olap';
  if (!/;\s*SameSite=/i.test(c)) c += '; SameSite=Lax';
  if (!/;\s*Secure\b/i.test(c)) c += '; Secure';
  return c;
}

function rewriteLocation(loc, activeOrigin) {
  if (!loc) return loc;
  let out = String(loc)
    .replace(/^https?:\/\/kel02-dwo\.islab\.web\.id/i, '')
    .replace(/^http:\/\/127\.0\.0\.1:808[019]/i, '')
    .replace(/^http:\/\/127\.0\.0\.1:8099/i, '');
  if (activeOrigin) {
    const esc = activeOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp('^' + esc, 'i'), '');
  }
  return out;
}

async function buildCandidateOrigins(stickyOrigin) {
  const envRaw = [
    process.env.KEL02_OLAP_PRIMARY_ORIGIN || PRIMARY_ORIGIN,
    ...(process.env.KEL02_OLAP_FALLBACK_ORIGINS || '').split(','),
    process.env.KEL02_OLAP_FALLBACK_ORIGIN || ''
  ];
  const bundled = readBundledEntries();
  const remote = await fetchRemoteFailoverEntries();
  // Sort failover entries strictly by updated_at DESC so newly rotated Vercel-bundled origin wins over older GitHub Raw cache
  const dynamicSorted = [...bundled, ...remote].sort((a, b) => b.ts - a.ts);

  const ordered = [];
  const pushUnique = (o) => {
    const s = sanitizeOrigin(o);
    if (s && !ordered.includes(s)) ordered.push(s);
  };

  if (stickyOrigin) pushUnique(stickyOrigin);
  pushUnique(envRaw[0]);
  for (const e of envRaw.slice(1)) pushUnique(e);
  for (const d of dynamicSorted) pushUnique(d.origin);

  return ordered;
}

async function tryOrigin(origin, rawPath, qs, method, forwardHeaders, bodyBuf, hasOtherCandidates) {
  const targetUrl = `${origin}/olap/${rawPath}${qs ? '?' + qs : ''}`;
  const isPrimary = origin === PRIMARY_ORIGIN;
  const maxAttempts = hasOtherCandidates ? 1 : 2;
  const timeoutMs = isPrimary && hasOtherCandidates ? PRIMARY_TIMEOUT_MS : FAILOVER_TIMEOUT_MS;

  let lastResp = null;
  let lastBuf = null;
  let attempts = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attempts = attempt;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const hdrs = Object.assign({}, forwardHeaders, {
        'ngrok-skip-browser-warning': '1',
        'bypass-tunnel-reminder': 'true'
      });
      if (attempt > 1) {
        hdrs['Connection'] = 'close';
        hdrs['Cache-Control'] = 'no-cache';
      }
      const upstream = await fetch(targetUrl, {
        method,
        headers: hdrs,
        body: bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined,
        redirect: 'manual',
        signal: ac.signal
      });
      clearTimeout(timer);
      const buf = Buffer.from(await upstream.arrayBuffer());
      const ct = upstream.headers.get('content-type') || '';
      lastResp = upstream;
      lastBuf = buf;

      if (isGatewayOrTunnelDown(upstream.status, buf, ct)) {
        if (attempt < maxAttempts) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        return { ok: false, resp: lastResp, buf: lastBuf, attempts, origin };
      }
      return { ok: true, resp: upstream, buf, attempts, origin };
    } catch {
      clearTimeout(timer);
      if (attempt < maxAttempts) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
    }
  }
  return { ok: false, resp: lastResp, buf: lastBuf, attempts, origin };
}

async function handler(req, res) {
  const parsed = new URL(req.url, 'https://kel02-online-sales-dashboard.vercel.app');
  const fromPath = parsed.pathname.startsWith('/olap/')
    ? parsed.pathname.slice('/olap/'.length)
    : '';
  const rawPath = (parsed.searchParams.get('__olapPath') || fromPath || 'view.jsp').replace(/^\/+/, '');
  parsed.searchParams.delete('__olapPath');

  if (!ALLOWED_PATHS.has(rawPath)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not Found');
    return;
  }

  const qs = parsed.searchParams.toString();
  const method = (req.method || 'GET').toUpperCase();
  const bodyBuf = method === 'GET' || method === 'HEAD' ? null : await readRawBody(req);

  const cookies = parseCookies(req.headers['cookie']);
  const stickyOrigin = cookies.KEL02_OLAP_UPSTREAM
    ? sanitizeOrigin(decodeURIComponent(cookies.KEL02_OLAP_UPSTREAM))
    : null;
  const cleanCookie = stripProxyCookie(req.headers['cookie']);

  const forwardHeaders = {
    'Accept': req.headers['accept'] || '*/*',
    'Accept-Language': req.headers['accept-language'] || 'id,en;q=0.9',
    'User-Agent': req.headers['user-agent'] || 'Kel02-Vercel-OLAP-Proxy/2.0'
  };
  if (cleanCookie) forwardHeaders['Cookie'] = cleanCookie;
  if (req.headers['content-type']) forwardHeaders['Content-Type'] = req.headers['content-type'];

  const candidates = await buildCandidateOrigins(stickyOrigin);
  let totalAttempts = 0;
  let winner = null;
  let lastFail = null;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const hasOther = i < candidates.length - 1;
    // If failover switched to a different Tomcat than stickyOrigin, drop stale JSESSIONID on initial GET view.jsp
    const perOriginHeaders = Object.assign({}, forwardHeaders);
    if (stickyOrigin && candidate !== stickyOrigin && method === 'GET' && rawPath === 'view.jsp') {
      delete perOriginHeaders['Cookie'];
    }
    const result = await tryOrigin(candidate, rawPath, qs, method, perOriginHeaders, bodyBuf, hasOther);
    totalAttempts += result.attempts;
    if (result.ok) {
      winner = result;
      break;
    }
    lastFail = result;
  }

  if (!winner) {
    const qVal = (parsed.searchParams.get('query') || 'mondrian').replace(/[^a-zA-Z0-9_-]/g, '');
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', OLAP_CSP);
    res.setHeader('X-Kel02-Proxy-Attempts', String(totalAttempts));
    res.setHeader('Set-Cookie', 'KEL02_OLAP_UPSTREAM=; Path=/olap; Max-Age=0; HttpOnly; SameSite=Lax; Secure');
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
      '    <a class="top-nav-link" href="/">Dashboard</a>' +
      '    <a class="top-nav-link" href="/analysis">Analysis</a>' +
      '    <a class="top-nav-link" href="/eksplorasi">Eksplorasi</a>' +
      '    <a class="top-nav-link active" href="/olap/view.jsp?query=mondrian" aria-current="page">OLAP View</a>' +
      '  </nav>' +
      '  <div class="topbar-right">' +
      '    <span class="status-chip"><i></i><span>MODE INSPEKTOR MDX/SQL</span></span>' +
      '    <span class="schema-pill">Star Schema · 2011–2014</span>' +
      '  </div>' +
      '</header>' +
      '<main class="kel02-olap-body">' +
      '  <div class="kel02-page-head"><div class="kel02-page-head-row"><div>' +
      '    <h1 class="kel02-h1">AdventureWorks Online Sales - Kelompok 2<span class="kel02-dot">.</span></h1>' +
      '    <p class="kel02-desc">Origin utama LXC (<code>kel02-dwo.islab.web.id</code>) dan tunnel failover Tomcat laptop sedang offline.</p>' +
      '  </div></div></div>' +
      '  <div class="kel02-card" style="border-color:#F5DFA6;background:#FFFDF5">' +
      '    <h2>Menunggu Origin Tomcat (HTTP ' + (lastFail && lastFail.resp ? lastFail.resp.status : 'OFFLINE') + ')</h2>' +
      '    <p class="kel02-insp-sub">Jika server LXC sedang pemeliharaan, jalankan <code>powershell -ExecutionPolicy Bypass -File scripts\\START-LAPTOP-FAILOVER-TUNNEL.ps1</code> pada laptop untuk mengaktifkan Tomcat 9 lokal + tunnel failover otomatis. Panel MDX OLAP, SQL Pembanding, Rekonsiliasi &amp; 6 Contoh Uji MDX tetap dapat digunakan penuh di bawah.</p>' +
      '    <p class="kel02-actions" style="margin-top:12px">' +
      '      <a href="/olap/view.jsp?query=' + qVal + '">Muat Ulang OLAP View</a>' +
      '      <a href="/">Dashboard</a>' +
      '      <a href="/analysis">Analysis 7 PB</a>' +
      '      <a href="/eksplorasi">Eksplorasi Sankey</a>' +
      '    </p>' +
      '  </div>' +
      '  <section id="kel02-mdx-panel" class="kel02-inspector-root" data-active-query="' + qVal + '" aria-label="Uji MDX, SQL Pembanding, dan Rekonsiliasi"></section>' +
      '</main>' +
      '<footer class="footer"><span><strong>AdventureWorks Online Sales</strong> · OLAP Kelompok 02</span><span>Mondrian/JPivot native · read-only</span><span>SQL &amp; MDX aktual · 2011–2014</span></footer>' +
      '<script defer src="/olap/olap-inspector.js"></script></body></html>'
    );
    return;
  }

  const { resp: lastResp, buf: lastBuf, origin: activeOrigin } = winner;
  const originMode = activeOrigin === PRIMARY_ORIGIN ? 'primary-lxc' : 'laptop-failover';

  res.statusCode = lastResp.status;
  const ct = lastResp.headers.get('content-type') || 'text/html; charset=utf-8';
  res.setHeader('Content-Type', ct);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', OLAP_CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Kel02-Proxy-Attempts', String(totalAttempts));
  res.setHeader('X-Kel02-Origin-Mode', originMode);

  const cd = lastResp.headers.get('content-disposition');
  if (cd) res.setHeader('Content-Disposition', cd);

  const loc = lastResp.headers.get('location');
  if (loc) res.setHeader('Location', rewriteLocation(loc, activeOrigin));

  const setCookies = typeof lastResp.headers.getSetCookie === 'function'
    ? lastResp.headers.getSetCookie()
    : (lastResp.headers.get('set-cookie') ? [lastResp.headers.get('set-cookie')] : []);
  const outCookies = setCookies.map(rewriteSetCookie);
  outCookies.push(
    `KEL02_OLAP_UPSTREAM=${encodeURIComponent(activeOrigin)}; Path=/olap; Max-Age=1800; HttpOnly; SameSite=Lax; Secure`
  );
  res.setHeader('Set-Cookie', outCookies);

  if (ct.toLowerCase().includes('text/html') && lastResp.status === 200) {
    let html = lastBuf.toString('utf8');
    html = html.replace(/<script[^>]+static\.cloudflareinsights\.com[^>]*><\/script>/gi, '');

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
