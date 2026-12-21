'use strict';

// Kelompok 02 — Resilient Multi-Origin Vercel Read-Only PHP/MySQL API Proxy.
// - Primary origin  : LXC Proxmox server (https://kel02-dwo.islab.web.id)
// - Failover origin : Laptop PHP + MySQL 8.4 non-Cloudflare HTTPS tunnel (failover-origin.json / env)
// - 24/7 Fallback   : Returns static snapshot status JSON only if both live MySQL origins are unreachable.

const fs = require('fs');
const path = require('path');

const PRIMARY_ORIGIN = 'https://kel02-dwo.islab.web.id';
const ALLOWED_ORIGIN_RE =
  /^https:\/\/(?:kel02-dwo\.islab\.web\.id|[a-z0-9.-]+\.(?:lhr\.life|localhost\.run|pinggy\.link|ngrok-free\.app|ngrok\.app|ngrok\.io|loca\.lt|trycloudflare\.com))$/i;

const GITHUB_FAILOVER_URLS = [
  'https://raw.githubusercontent.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline/main/vercel-site/olap/failover-origin.json',
  'https://raw.githubusercontent.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline/release/kel02-production/vercel-site/olap/failover-origin.json'
];

const ALLOWED_API_PATHS = new Set([
  'dashboard.php',
  'pb.php',
  'orders.php',
  'olap/live-status'
]);

const SNAPSHOT_FALLBACK_JSON = JSON.stringify({
  available: false,
  live_mysql: false,
  mode: 'snapshot',
  note: 'Live MySQL origins offline; falling back to reconciled anonymized snapshot (60,398 facts, non-PII).'
});

let cachedRemote = { ts: 0, list: [] };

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
  if (now - cachedRemote.ts < 15000) return cachedRemote.list;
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
  cachedRemote = { ts: now, list: found };
  return found;
}

async function buildCandidateOrigins() {
  const bundled = readBundledEntries();
  const remote = await fetchRemoteFailoverEntries();
  const dynamicSorted = [...bundled, ...remote].sort((a, b) => b.ts - a.ts);
  const envRaw = [
    process.env.KEL02_OLAP_PRIMARY_ORIGIN || PRIMARY_ORIGIN,
    ...(process.env.KEL02_OLAP_FALLBACK_ORIGINS || '').split(','),
    process.env.KEL02_OLAP_FALLBACK_ORIGIN || ''
  ];
  const ordered = [];
  const pushUnique = (o) => {
    const s = sanitizeOrigin(o);
    if (s && !ordered.includes(s)) ordered.push(s);
  };
  pushUnique(envRaw[0]);
  for (const e of envRaw.slice(1)) pushUnique(e);
  for (const d of dynamicSorted) pushUnique(d.origin);
  return ordered;
}

async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method Not Allowed (read-only API)' }));
    return;
  }

  const parsed = new URL(req.url, 'https://kel02-online-sales-dashboard.vercel.app');
  const fromPath = parsed.pathname.startsWith('/api/') && parsed.pathname !== '/api/api-proxy'
    ? parsed.pathname.slice('/api/'.length)
    : '';
  const apiPath = (parsed.searchParams.get('__apiPath') || fromPath || '').replace(/^\/+/, '');
  parsed.searchParams.delete('__apiPath');

  if (!ALLOWED_API_PATHS.has(apiPath)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Not Found' }));
    return;
  }

  const qs = parsed.searchParams.toString();
  const candidates = await buildCandidateOrigins();

  for (let i = 0; i < candidates.length; i++) {
    const origin = candidates[i];
    const isPrimary = origin === PRIMARY_ORIGIN;
    const timeoutMs = isPrimary && i < candidates.length - 1 ? 2000 : 5000;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const upstream = await fetch(`${origin}/api/${apiPath}${qs ? '?' + qs : ''}`, {
        method,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Kel02-Vercel-API-Proxy/2.0',
          'ngrok-skip-browser-warning': '1',
          'bypass-tunnel-reminder': 'true'
        },
        redirect: 'manual',
        signal: ac.signal
      });
      clearTimeout(timer);
      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (upstream.status === 200 && ct.includes('json')) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Kel02-Origin-Mode', isPrimary ? 'primary-lxc' : 'laptop-failover');
        res.end(buf);
        return;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  // Graceful 24/7 fallback to reconciled anonymized snapshot mode if both live MySQL servers are offline
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Kel02-Origin-Mode', 'snapshot-fallback');
  res.end(SNAPSHOT_FALLBACK_JSON);
}

module.exports = handler;
