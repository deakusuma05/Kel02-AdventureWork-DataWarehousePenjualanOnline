/* Uses native JPivot pages only; each selected query is checked on the local gateway. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const status = $('k02-live-status');
  const frame = $('k02-mondrian-frame');
  const links = $('k02-mondrian-queries');
  const external = $('k02-open-native');
  const querySelect = $('k02-query-select');
  if (!status || !frame || !external) return;

  const baseUrl = '/olap/view.jsp';
  // Q0 is the rendered AdventureWorks entry point. The bundled `query=mondrian`
  // page in our release points to OnlineSalesCube; default probe checks kel02-00_query.
  let selectedQuery = 'kel02-00_query';
  let checkVersion = 0;
  const queryUrl = query => `${baseUrl}?query=${encodeURIComponent(query)}`;

  function hideNative() {
    frame.hidden = true;
    frame.removeAttribute('src');
    if (links) links.hidden = true;
  }

  async function check(navigateFrame = true) {
    const version = ++checkVersion;
    const query = querySelect?.value || selectedQuery;
    const nativeUrl = queryUrl(query);
    status.className = 'k02-live-status pending';
    status.textContent = `Memeriksa JPivot asli — ${query}…`;
    // Never embed or link a visitor's own localhost until the gateway confirms it.
    hideNative();
    external.hidden = true;

    try {
      const response = await fetch(`/api/olap/live-status?query=${encodeURIComponent(query)}`, {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: AbortSignal.timeout(16000)
      });
      const payload = await response.json();
      if (version !== checkVersion) return;

      if (payload.mode === 'VERCEL_STATIC_WITH_EXTERNAL_OLAP') {
        status.className = 'k02-live-status ok';
        if (payload.publicUrl) {
          external.href = payload.publicUrl;
          if (/^https?:/i.test(payload.publicUrl)) {
            external.target = '_blank';
            external.rel = 'noopener noreferrer';
          } else {
            external.removeAttribute('target');
          }
          external.textContent = payload.buttonLabel || 'Buka OLAP Cube Workbench';
          external.hidden = false;
          status.textContent = payload.message || 'OLAP tersedia melalui Public Cube Workbench (60.398 fakta anonim).';
        } else {
          external.removeAttribute('href');
          status.textContent = 'JPivot lokal belum terjangkau dari hosting statis.';
        }
        return;
      }

      if (payload.mode === 'MONDRIAN_AUTH_REQUIRED') {
        // The JPivot origin is protected by FORM auth. Keep the iframe hidden
        // (no unauthenticated pivot) and offer a real top-level navigation so
        // the visitor can authenticate against Tomcat directly.
        status.className = 'k02-live-status';
        external.href = nativeUrl;
        external.removeAttribute('target');
        external.textContent = 'Masuk ke JPivot asli';
        external.hidden = false;
        status.textContent = payload.message || 'JPivot lokal dilindungi autentikasi FORM. Buka JPivot asli untuk masuk.';
        return;
      }

      if (payload.mode === 'MONDRIAN_JPIVOT_DEFAULT_MISMATCH') {
        status.className = 'k02-live-status error';
        status.textContent = payload.message || 'query=mondrian merespons halaman contoh, bukan AdventureWorks yang diminta. Query native lain tetap dapat dipilih.';
        return;
      }
      if (!response.ok || payload.mode !== 'MONDRIAN_JPIVOT_REAL' || payload.connected !== true) {
        throw new Error(payload.message || payload.detail || 'JPivot native belum terverifikasi.');
      }

      // Verified local gateway: reveal the native query and its links.
      if (navigateFrame && frame.src !== nativeUrl) frame.src = nativeUrl;
      frame.hidden = false;
      if (links) links.hidden = false;
      external.href = nativeUrl;
      external.textContent = 'Buka JPivot asli';
      external.hidden = false;
      status.className = 'k02-live-status ok';
      status.textContent = `JPivot asli tersambung — ${query} — toolbar dan hasil berasal dari Mondrian.`;
    } catch (error) {
      if (version !== checkVersion) return;
      hideNative();
      external.hidden = true;
      status.className = 'k02-live-status error';
      status.textContent = `JPivot tidak terverifikasi: ${error.message}`;
    }
  }

  querySelect?.addEventListener('change', check);
  links?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    const query = new URL(link.href).searchParams.get('query');
    if (query) selectedQuery = query;
    if (querySelect && query) querySelect.value = query;
    check(false);
  }));
  document.querySelectorAll('[data-view="olap"], [data-jump="olap"]').forEach(button => button.addEventListener('click', check));
  window.addEventListener('hashchange', () => { if (location.hash === '#olap') check(); });
  if (location.hash === '#olap') check();
})();
