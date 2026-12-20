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
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Mondrian Offline</title></head>` +
      `<body style="font-family:system-ui,sans-serif;padding:24px;color:#17324F">` +
      `<h3>Tomcat / Mondrian tidak terjangkau</h3>` +
      `<p>Pastikan XAMPP (Tomcat 8080 &amp; MySQL 3306) dan Cloudflare Tunnel di laptop sedang aktif.</p>` +
      `</body></html>`,
    {
      status: 502,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    }
  );
}

async function proxyRequest(request, targetOrigin, publicUrl) {
  const origin = normalizeOrigin(targetOrigin);
  if (!origin) {
    return new Response(
      JSON.stringify({ error: 'Tunnel origin belum dikonfigurasi di Worker.' }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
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

  const isApi = publicUrl.pathname.startsWith('/api/');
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

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  let upstream;
  try {
    upstream = await fetch(targetUrl.toString(), {
      method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });
  } catch (err) {
    return offlineResponse(isApi);
  }

  // Cloudflare Quick Tunnel mengembalikan HTTP 530 ketika tunnel lokal mati
  if (upstream.status === 530) {
    return offlineResponse(isApi);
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
      return proxyRequest(request, env.API_ORIGIN, url);
    }

    if (path === '/mondrian') {
      return Response.redirect(url.origin + '/mondrian/' + url.search, 302);
    }

    if (path.startsWith('/mondrian/')) {
      return proxyRequest(request, env.MONDRIAN_ORIGIN, url);
    }

    return env.ASSETS.fetch(request);
  },
};
