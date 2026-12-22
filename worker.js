/**
 * Cloudflare Worker: Static Assets (dashboard/) + Reverse Proxy ke Tunnel Lokal
 * - /api/*      -> PHP Built-in Server (MySQL adventureworks_dw) via API_ORIGIN
 * - /mondrian/* -> Tomcat 9 / Mondrian JPivot via MONDRIAN_ORIGIN
 * - lainnya     -> Static files dari folder dashboard/
 */

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'x-forwarded-proto',
  'x-forwarded-host',
  'x-forwarded-for',
  'x-real-ip',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function normalizeOrigin(origin) {
  return (origin || '').trim().replace(/\/+$/, '');
}

const FALLBACK_STATUSES = new Set([500, 502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 530]);

async function serveApiFallback(env, publicUrl, method) {
  try {
    const assetUrl = new URL('/assets/data/api-fallback.json', publicUrl.origin);
    const assetResp = await env.ASSETS.fetch(new Request(assetUrl.toString()));
    if (!assetResp.ok) {
      return offlineResponse(true);
    }
    const bundle = await assetResp.json();
    const params = publicUrl.searchParams;
    const q = (params.get('q') || '').trim();
    const tahun = (params.get('tahun') || '').trim() || 'all';
    const kategori = (params.get('kategori') || '').trim() || 'all';

    let payload;
    if (q === 'tahun' || q === 'analisis') {
      payload = bundle[q];
    } else if (q) {
      payload =
        bundle[`${q}|${tahun}|${kategori}`] ??
        bundle[`${q}|${tahun}|all`] ??
        bundle[`${q}|all|${kategori}`] ??
        bundle[`${q}|all|all`];
    }

    if (payload === undefined) {
      return new Response(
        JSON.stringify({ error: `Parameter query '${q}' tidak tersedia pada snapshot fallback.` }),
        {
          status: 404,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Data-Source': 'snapshot-fallback',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    const body = method === 'HEAD' ? null : JSON.stringify(payload);
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Data-Source': 'snapshot-fallback',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  } catch (_) {
    return offlineResponse(true);
  }
}

function offlineResponse(isApi) {
  if (isApi) {
    return new Response(
      JSON.stringify({
        error: 'Backend API lokal tidak terjangkau. Pastikan laptop dan Cloudflare Tunnel menyala.',
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
        },
      }
    );
  }
  return new Response(
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mondrian OLAP Sedang Offline</title></head>` +
      `<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F4F8FF;font-family:system-ui,-apple-system,sans-serif;color:#17324F;padding:24px">` +
      `<div style="max-width:520px;background:#fff;border:1px solid #D9E6FA;border-radius:18px;padding:28px;box-shadow:0 12px 32px rgba(23,50,79,.08)">` +
      `<div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#FFF4E5;color:#9A4E00;font-size:12px;font-weight:700;margin-bottom:12px">MODE STANDBY 24/7</div>` +
      `<h2 style="margin:0 0 10px;font-size:20px">Server Tomcat / Mondrian Lokal Sedang Offline</h2>` +
      `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4A627D">Dashboard, halaman Analysis, Eksplorasi, dan Rekonsiliasi MDX &harr; SQL tetap berjalan 24/7 menggunakan snapshot terverifikasi. Untuk menjalankan pivot JPivot langsung ke Tomcat lokal, aktifkan XAMPP &amp; Cloudflare Tunnel atau gunakan mode OLAP lokal di bawah ini.</p>` +
      `<a href="/wireframe-dashboard.html#page-olap" target="_top" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#1A56DB;color:#fff;text-decoration:none;font-weight:600;font-size:14px">Buka Mode OLAP Lokal</a>` +
      `</div></body></html>`,
    {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Data-Source': 'mondrian-offline-notice',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    }
  );
}

async function proxyRequest(request, env, targetOrigin, publicUrl) {
  const isApi = publicUrl.pathname.startsWith('/api/');
  const method = request.method.toUpperCase();
  const origin = normalizeOrigin(targetOrigin);
  if (!origin) {
    return isApi ? serveApiFallback(env, publicUrl, method) : offlineResponse(false);
  }

  const originUrl = new URL(origin);
  const targetUrl = new URL(publicUrl.pathname + publicUrl.search, originUrl);
  if (targetUrl.origin !== originUrl.origin) {
    return new Response(
      JSON.stringify({ error: 'Invalid proxy target path.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  const headers = new Headers();

  for (const [key, value] of request.headers.entries()) {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_REQUEST_HEADERS.has(lower)) continue;
    if (lower === 'origin') {
      headers.set('origin', origin);
      continue;
    }
    if (lower === 'referer') {
      try {
        const ref = new URL(value);
        if (ref.origin === publicUrl.origin) {
          headers.set('referer', origin + ref.pathname + ref.search + ref.hash);
          continue;
        }
      } catch (_) {
        // biarkan diabaikan jika referer tidak valid
      }
    }
    headers.set(key, value);
  }

  headers.set('x-forwarded-host', publicUrl.host);
  headers.set('x-forwarded-proto', publicUrl.protocol.replace(':', ''));

  const hasBody = method !== 'GET' && method !== 'HEAD';
  const qParam = (publicUrl.searchParams.get('q') || '').trim();
  const timeoutMs = isApi ? (qParam === 'analisis' ? 18000 : 8000) : 12000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let upstream;
  try {
    upstream = await fetch(targetUrl.toString(), {
      method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    return isApi ? serveApiFallback(env, publicUrl, method) : offlineResponse(false);
  }
  clearTimeout(timer);

  // Fallback otomatis ketika Cloudflare Quick Tunnel mati (530) atau origin error (502/503/522/524)
  if (FALLBACK_STATUSES.has(upstream.status)) {
    return isApi ? serveApiFallback(env, publicUrl, method) : offlineResponse(false);
  }

  const respHeaders = new Headers();
  for (const [key, value] of upstream.headers.entries()) {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_RESPONSE_HEADERS.has(lower)) continue;
    if (lower === 'set-cookie') continue;
    if (lower === 'location') {
      try {
        const locUrl = new URL(value, targetUrl);
        if (locUrl.origin === new URL(origin).origin) {
          respHeaders.set('location', publicUrl.origin + locUrl.pathname + locUrl.search + locUrl.hash);
          continue;
        }
      } catch (_) {
        // pakai nilai asli jika gagal diparse
      }
    }
    respHeaders.set(key, value);
  }

  // Pertahankan seluruh header Set-Cookie (mis. JSESSIONID dari Tomcat) tanpa domain origin tunnel
  const setCookies = typeof upstream.headers.getSetCookie === 'function'
    ? upstream.headers.getSetCookie()
    : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) {
      const cleaned = cookie.replace(/;\s*Domain=[^;]*/gi, '');
      respHeaders.append('set-cookie', cleaned);
    }
  } else {
    const single = upstream.headers.get('set-cookie');
    if (single) {
      respHeaders.append('set-cookie', single.replace(/;\s*Domain=[^;]*/gi, ''));
    }
  }

  respHeaders.set('cache-control', 'no-store');
  respHeaders.set('x-content-type-options', 'nosniff');
  respHeaders.set('x-data-source', isApi ? 'mysql-live' : 'mondrian-live');

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: respHeaders,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/api/')) {
      if (path !== '/api/api.php') {
        return new Response(
          JSON.stringify({ error: 'Endpoint API tidak diizinkan.' }),
          {
            status: 403,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'X-Content-Type-Options': 'nosniff',
            },
          }
        );
      }
      const method = request.method.toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') {
        return new Response(
          JSON.stringify({ error: 'Metode HTTP tidak diizinkan. API bersifat baca-saja.' }),
          {
            status: 405,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Allow': 'GET, HEAD',
              'X-Content-Type-Options': 'nosniff',
            },
          }
        );
      }
      return proxyRequest(request, env, env.API_ORIGIN, url);
    }

    if (path === '/mondrian') {
      return Response.redirect(url.origin + '/mondrian/' + url.search, 302);
    }

    if (path.startsWith('/mondrian/')) {
      return proxyRequest(request, env, env.MONDRIAN_ORIGIN, url);
    }

    return env.ASSETS.fetch(request);
  },
};
