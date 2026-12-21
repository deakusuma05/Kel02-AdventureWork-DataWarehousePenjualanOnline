'use strict';
/**
 * Kelompok 02 — Local Unified Reverse Proxy Gateway (127.0.0.1:8099)
 * Mirrors deployment/config/Caddyfile.template 1-to-1 on Windows loopback:
 *   - /                       -> deployment/app/index.html
 *   - /analysis, /analysis/   -> deployment/app/analysis/index.html
 *   - /eksplorasi, /eksplorasi/ -> deployment/app/eksplorasi/index.html
 *   - /assets/*               -> deployment/app/assets/*
 *   - /api/dashboard.php      -> PHP 127.0.0.1:8098 /dashboard/api/dashboard.php
 *   - /api/orders.php         -> PHP 127.0.0.1:8098 /dashboard/api/orders.php
 *   - /api/pb.php             -> PHP 127.0.0.1:8098 /dashboard/api/pb.php
 *   - /api/olap/live-status   -> PHP 127.0.0.1:8098 /dashboard/api/olap-status.php
 *   - /olap, /olap/*          -> Tomcat 127.0.0.1:8080 /olap/* (full GET/POST/cookie/session/redirect/binary proxy)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const LISTEN_HOST = '127.0.0.1';
const LISTEN_PORT = Number(process.env.KEL02_GATEWAY_PORT || 8099);
const PHP_HOST = '127.0.0.1';
const PHP_PORT = Number(process.env.KEL02_PHP_PORT || 8098);
const TOMCAT_HOST = '127.0.0.1';
const TOMCAT_PORT = Number(process.env.KEL02_TOMCAT_PORT || 8080);
const APP_ROOT = path.resolve(process.env.KEL02_APP_ROOT || 'C:\\Users\\Haura Taqiya\\Documents\\kel02-release-worktree\\deployment\\app');
const PHP_BIN = process.env.KEL02_PHP_BIN || 'C:\\laragon\\bin\\php\\php-8.4.12-nts-Win32-vs17-x64\\php.exe';
const DB_PW_FILE = process.env.KEL02_DB_PW_FILE || 'C:\\Kel02Local\\private\\db-password.txt';

let phpChild = null;
if (process.argv.includes('--with-php')) {
  const dbPassword = fs.readFileSync(DB_PW_FILE, 'utf8').trim();
  const childEnv = {
    ...process.env,
    DW_HOST: '127.0.0.1',
    DW_PORT: '3306',
    DW_DATABASE: 'adventureworks_dw_haura_bersih',
    DW_USER: 'kel02_local_olap_ro',
    DW_PASSWORD: dbPassword,
    KEL02_TOMCAT_ORIGIN: `http://${TOMCAT_HOST}:${TOMCAT_PORT}`
  };
  phpChild = spawn(PHP_BIN, ['-S', `${PHP_HOST}:${PHP_PORT}`, '-t', APP_ROOT], {
    cwd: APP_ROOT,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  phpChild.stderr.on('data', (d) => process.stderr.write(`[php-8098] ${d}`));
  phpChild.on('exit', (code) => console.error(`[php-8098] exited with code ${code}`));
  process.on('SIGINT', () => { if (phpChild) phpChild.kill(); process.exit(0); });
  process.on('SIGTERM', () => { if (phpChild) phpChild.kill(); process.exit(0); });
  process.on('exit', () => { if (phpChild) try { phpChild.kill(); } catch {} });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

const API_MAP = {
  '/api/dashboard.php': '/dashboard/api/dashboard.php',
  '/api/orders.php': '/dashboard/api/orders.php',
  '/api/pb.php': '/dashboard/api/pb.php',
  '/api/olap/live-status': '/dashboard/api/olap-status.php'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'"
};

function sendError(res, code, msg) {
  if (res.headersSent) return res.end();
  res.writeHead(code, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(msg);
}

function proxyRequest(req, res, targetHost, targetPort, targetPath, opts = {}) {
  const headers = { ...req.headers };
  if (opts.overrideHost) {
    headers.host = opts.overrideHost;
  }
  headers['x-forwarded-proto'] = 'http';
  headers['x-forwarded-host'] = req.headers.host || `${LISTEN_HOST}:${LISTEN_PORT}`;
  // Avoid upstream gzip if we don't decompress; Tomcat/PHP loopback is instant
  if (opts.noEncoding) delete headers['accept-encoding'];

  const upstream = http.request({
    hostname: targetHost,
    port: targetPort,
    path: targetPath,
    method: req.method,
    headers,
    timeout: opts.timeoutMs || 120000
  }, (upRes) => {
    const outHeaders = { ...upRes.headers };
    // Rewrite absolute Tomcat redirect Locations back to same-origin relative /olap/...
    if (opts.rewriteLocation && typeof outHeaders.location === 'string') {
      outHeaders.location = outHeaders.location
        .replace(new RegExp(`^https?://${TOMCAT_HOST}:${TOMCAT_PORT}`, 'i'), '')
        .replace(/^https?:\/\/localhost:8080/i, '');
    }
    // For local HTTP loopback, strip Secure attribute from Set-Cookie so session survives on http://127.0.0.1:8099
    if (opts.stripSecureCookie && outHeaders['set-cookie']) {
      const cookies = Array.isArray(outHeaders['set-cookie']) ? outHeaders['set-cookie'] : [outHeaders['set-cookie']];
      outHeaders['set-cookie'] = cookies.map(c => c.replace(/;\s*Secure\b/gi, ''));
    }
    if (!opts.skipSecurityHeaders) {
      outHeaders['X-Content-Type-Options'] = outHeaders['X-Content-Type-Options'] || 'nosniff';
      outHeaders['X-Frame-Options'] = outHeaders['X-Frame-Options'] || 'SAMEORIGIN';
      outHeaders['Referrer-Policy'] = outHeaders['Referrer-Policy'] || 'strict-origin-when-cross-origin';
    }
    res.writeHead(upRes.statusCode || 502, outHeaders);
    upRes.pipe(res);
  });

  upstream.on('timeout', () => {
    upstream.destroy(new Error('Upstream timeout'));
  });
  upstream.on('error', (err) => {
    sendError(res, 502, `Upstream error: ${err.message}`);
  });

  req.pipe(upstream);
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendError(res, 405, 'Method Not Allowed');
  }
  let clean = pathname;
  try {
    clean = decodeURIComponent(pathname);
  } catch {
    return sendError(res, 400, 'Bad Request');
  }
  if (clean.includes('\0') || /\.php$/i.test(clean)) {
    return sendError(res, 404, 'Not Found');
  }
  if (clean === '/' || clean === '/index.html') clean = '/index.html';
  else if (clean === '/analysis' || clean === '/analysis/') clean = '/analysis/index.html';
  else if (clean === '/eksplorasi' || clean === '/eksplorasi/') clean = '/eksplorasi/index.html';

  const rel = clean.replace(/^\/+/, '');
  const fullPath = path.resolve(APP_ROOT, rel);
  if (!fullPath.startsWith(APP_ROOT + path.sep) && fullPath !== APP_ROOT) {
    return sendError(res, 403, 'Forbidden');
  }
  // Hide dot-files / hidden dirs
  if (rel.split(/[\\/]/).some(seg => seg.startsWith('.'))) {
    return sendError(res, 404, 'Not Found');
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      return sendError(res, 404, 'Not Found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const headers = {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': ext === '.html' || ext === '.css' || ext === '.js' ? 'no-cache' : 'public, max-age=300'
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(fullPath).pipe(res);
  });
}

const ALLOWED_HOST_RE =
  /^(127\.0\.0\.1|localhost|\[::1\]|kel02-dwo\.islab\.web\.id|[a-z0-9.-]+\.(lhr\.life|localhost\.run|pinggy\.link|ngrok-free\.app|ngrok\.app|ngrok\.io|loca\.lt|trycloudflare\.com))(:[0-9]{1,5})?$/i;

const server = http.createServer((req, res) => {
  const hostHeader = String(req.headers.host || '');
  if (!ALLOWED_HOST_RE.test(hostHeader)) {
    return sendError(res, 403, 'Host tidak diizinkan.');
  }

  const isHttpsTunnel = !/^(127\.0\.0\.1|localhost|\[::1\])(:[0-9]{1,5})?$/i.test(hostHeader);

  const rawUrl = req.url || '/';
  const qIndex = rawUrl.indexOf('?');
  const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  const search = qIndex >= 0 ? rawUrl.slice(qIndex) : '';

  // 1. Live PHP API routes (exact allowlist, mirrors Caddyfile.template)
  if (Object.prototype.hasOwnProperty.call(API_MAP, pathname)) {
    return proxyRequest(req, res, PHP_HOST, PHP_PORT, API_MAP[pathname] + search, {
      overrideHost: `${PHP_HOST}:${PHP_PORT}`,
      timeoutMs: 30000
    });
  }

  // 2. Native Mondrian/JPivot reverse proxy (/olap and /olap/*)
  if (pathname === '/olap') {
    res.writeHead(302, { Location: '/olap/view.jsp?query=mondrian', 'Cache-Control': 'no-store' });
    return res.end();
  }
  if (pathname === '/olap/' || pathname.startsWith('/olap/')) {
    const target = pathname === '/olap/' ? '/olap/view.jsp?query=mondrian' : rawUrl;
    return proxyRequest(req, res, TOMCAT_HOST, TOMCAT_PORT, target, {
      overrideHost: `${TOMCAT_HOST}:${TOMCAT_PORT}`,
      rewriteLocation: true,
      stripSecureCookie: !isHttpsTunnel,
      skipSecurityHeaders: true,
      timeoutMs: 120000
    });
  }

  // 3. Static files from canonical deployment/app
  return serveStatic(req, res, pathname);
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  console.log(`[kel02-gateway] Listening on http://${LISTEN_HOST}:${LISTEN_PORT}`);
  console.log(`[kel02-gateway] Static root : ${APP_ROOT}`);
  console.log(`[kel02-gateway] PHP backend : http://${PHP_HOST}:${PHP_PORT}`);
  console.log(`[kel02-gateway] Tomcat OLAP : http://${TOMCAT_HOST}:${TOMCAT_PORT}/olap`);
});
