/* ==========================================================================
   Component 1: Splash Screen (Layar Pembuka Awal)
   - Muncul singkat (~1.2 detik) hanya pada akses pertama dalam satu sesi
     (sessionStorage key: k02_splash_seen_v1) agar tidak berulang saat pindah halaman.
   - Mendukung ?splash=1 untuk pratinjau cepat saat demonstrasi/pengujian.
   - Otomatis dihapus dari DOM setelah fade-out sehingga tidak pernah memblokir klik.
   ========================================================================== */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  K02.transitions = K02.transitions || {};

  const SESSION_KEY = 'k02_splash_seen_v1';
  const forceDemo = new URLSearchParams(window.location.search).get('splash') === '1';
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function hasSeenSplash() {
    if (forceDemo) return false;
    try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (_) { return false; }
  }
  function markSplashSeen() {
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (_) {}
  }

  function buildLogoSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('width', '46');
    svg.setAttribute('height', '46');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const rects = [
      [4, 6, 24, 20, '#1D5CE0'],
      [6, 8, 20, 16, '#FFFFFF'],
      [6, 8, 20, 4, '#DBEAFE'],
      [9, 17, 3, 5, '#60A5FA'],
      [14, 14, 3, 8, '#10B981'],
      [19, 11, 3, 11, '#F59E0B'],
      [9, 9, 2, 2, '#102543'],
      [15, 9, 2, 2, '#102543'],
      [26, 2, 2, 6, '#FBBF24'],
      [24, 4, 6, 2, '#FBBF24']
    ];
    for (const [x, y, w, h, fill] of rects) {
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', x); r.setAttribute('y', y);
      r.setAttribute('width', w); r.setAttribute('height', h);
      r.setAttribute('fill', fill);
      svg.appendChild(r);
    }
    return svg;
  }

  function mountSplash() {
    if (hasSeenSplash()) return;
    markSplashSeen();

    const root = document.createElement('div');
    root.className = 'k02-splash';
    root.id = 'k02-splash-screen';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-label', 'Membuka AdventureWorks Online Sales Dashboard Kelompok 02');

    const card = document.createElement('div');
    card.className = 'k02-splash-card';

    const logoWrap = document.createElement('div');
    logoWrap.className = 'k02-splash-logo';
    logoWrap.appendChild(buildLogoSvg());

    const brand = document.createElement('h1');
    brand.className = 'k02-splash-brand';
    brand.append('AdventureWorks');
    const dot = document.createElement('span');
    dot.textContent = '.';
    brand.appendChild(dot);

    const sub = document.createElement('p');
    sub.className = 'k02-splash-sub';
    sub.textContent = 'Online Sales Data Warehouse · Kelompok 02';

    const track = document.createElement('div');
    track.className = 'k02-splash-track';
    const fill = document.createElement('div');
    fill.className = 'k02-splash-fill';
    track.appendChild(fill);

    const meta = document.createElement('div');
    meta.className = 'k02-splash-meta';
    meta.textContent = 'Menyiapkan dashboard, analisis 7 PB, Sankey & OLAP…';

    card.append(logoWrap, brand, sub, track, meta);
    root.appendChild(card);

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      root.classList.add('is-leaving');
      setTimeout(() => root.remove(), reduceMotion() ? 20 : 220);
    };

    // Allow instant skip if user clicks during splash
    root.addEventListener('click', dismiss);

    const attach = () => {
      if (!document.body) return;
      document.body.appendChild(root);
      const holdMs = reduceMotion() ? 100 : 450;
      setTimeout(dismiss, holdMs);
    };

    if (document.body) attach();
    else document.addEventListener('DOMContentLoaded', attach, { once: true });

    K02.transitions.dismissSplash = dismiss;
  }

  mountSplash();
})();
