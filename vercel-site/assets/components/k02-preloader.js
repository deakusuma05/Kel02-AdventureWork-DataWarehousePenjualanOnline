/* ==========================================================================
   Component 2: Preloader (Overlay Pemuatan Aset & Data Awal + Top Progress Bar)
   - Menampilkan progress bar modern di bagian atas layar & overlay pemuatan
     saat aplikasi menginisialisasi aset serta data awal warehouse.
   - Hilang otomatis saat data selesai dimuat (event kel02:render / explore-ready /
     analysis-ready / olap-ready, atau saat skeleton disembunyikan) dengan failsafe
     agar tidak pernah memblokir interaksi.
   ========================================================================== */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  K02.transitions = K02.transitions || {};

  let topBar = null;
  let barFill = null;
  let overlay = null;
  let titleEl = null;
  let subEl = null;
  let done = false;
  let progressVal = 18;
  let tickTimer = null;

  function ensureDom() {
    if (topBar || !document.body) return;

    topBar = document.createElement('div');
    topBar.className = 'k02-top-progress';
    topBar.id = 'k02-top-progress';
    topBar.setAttribute('aria-hidden', 'true');
    barFill = document.createElement('div');
    barFill.className = 'k02-top-progress-bar';
    topBar.appendChild(barFill);

    overlay = document.createElement('div');
    overlay.className = 'k02-preloader';
    overlay.id = 'k02-preloader-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');

    const pill = document.createElement('div');
    pill.className = 'k02-preloader-pill';

    const spin = document.createElement('div');
    spin.className = 'k02-spinner';
    spin.setAttribute('aria-hidden', 'true');

    const copy = document.createElement('div');
    copy.className = 'k02-preloader-copy';
    titleEl = document.createElement('strong');
    titleEl.textContent = 'Memuat Data Penjualan…';
    subEl = document.createElement('small');
    subEl.textContent = 'Menghubungkan data warehouse & menyiapkan grafik';
    copy.append(titleEl, subEl);

    pill.append(spin, copy);
    overlay.appendChild(pill);

    // If splash is active, keep preloader softly behind splash so only one layer dominates visually
    document.body.append(topBar, overlay);

    tickTimer = setInterval(() => {
      if (done) return;
      progressVal = Math.min(86, progressVal + (90 - progressVal) * 0.16);
      if (barFill) barFill.style.width = `${progressVal.toFixed(1)}%`;
    }, 180);
  }

  function setProgress(pct, label, sub) {
    ensureDom();
    if (done) return;
    progressVal = Math.max(progressVal, Math.min(98, pct));
    if (barFill) barFill.style.width = `${progressVal}%`;
    if (label && titleEl) titleEl.textContent = label;
    if (sub && subEl) subEl.textContent = sub;
  }

  function finish() {
    if (done) return;
    done = true;
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (barFill) barFill.style.width = '100%';
    if (overlay) {
      overlay.classList.add('is-done');
      setTimeout(() => { overlay?.remove(); overlay = null; }, 320);
    }
    if (topBar) {
      setTimeout(() => {
        topBar?.classList.add('is-done');
        setTimeout(() => { topBar?.remove(); topBar = null; }, 320);
      }, 140);
    }
  }

  function showBrief(label = 'Memperbarui data…', sub = 'Menghitung ulang grafik sesuai filter') {
    if (!document.body) return;
    done = false;
    progressVal = 30;
    ensureDom();
    setProgress(45, label, sub);
  }

  function watchCompletion() {
    ensureDom();
    // 1. Complete on any domain data-ready event
    const readyEvents = ['kel02:render', 'kel02:explore-ready', 'kel02:analysis-ready', 'kel02:olap-ready'];
    readyEvents.forEach((ev) => document.addEventListener(ev, () => finish(), { once: true }));

    // 2. Also observe page skeleton containers hiding (covers analysis & OLAP automatically)
    const skelIds = ['loading-skeleton', 'analysis-skeleton', 'ek-skeleton', 'wb-skeleton'];
    const obs = new MutationObserver(() => {
      const anyHidden = skelIds.some((id) => {
        const n = document.getElementById(id);
        return n && n.hidden;
      });
      if (anyHidden) {
        obs.disconnect();
        finish();
      }
    });
    for (const id of skelIds) {
      const n = document.getElementById(id);
      if (n) {
        if (n.hidden) { finish(); return; }
        obs.observe(n, { attributes: true, attributeFilter: ['hidden'] });
      }
    }
    const errBanner = document.getElementById('error-banner');
    if (errBanner) {
      const errObs = new MutationObserver(() => {
        if (!errBanner.hidden) {
          const sk = document.getElementById('loading-skeleton');
          if (sk) sk.hidden = true;
          errObs.disconnect();
          finish();
        }
      });
      errObs.observe(errBanner, { attributes: true, attributeFilter: ['hidden'] });
    }

    // 3. Hard failsafe: never keep preloader blocking past 5s even on slow/offline networks
    setTimeout(() => { obs.disconnect(); finish(); }, 5000);
  }

  K02.transitions.preloader = { setProgress, finish, showBrief };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchCompletion, { once: true });
  else watchCompletion();
})();
