/* Kelompok 02 — Controller halaman /analysis:
   - Sinkronisasi filter global (tahun, wilayah, kategori) ke seluruh 7 PB
   - Indikator sumber data akurat (LIVE MYSQL vs SNAPSHOT FALLBACK)
   - Navigasi anchor #pb-01..#pb-07 + Export CSV ringkasan 7 PB */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const $ = (id) => document.getElementById(id);
  const mount = $('analysis-answers');
  if (!mount) return;

  const params = new URLSearchParams(location.search);
  const state = {
    year: '',
    region: '',
    category: '',
    simulasiTurun: params.get('simulasi') === 'turun'
  };
  let lastCards = [];

  function syncSimButton() {
    const btn = $('simulasi-turun-btn');
    if (!btn) return;
    btn.classList.toggle('btn-primary', state.simulasiTurun);
    btn.classList.toggle('btn-outline', !state.simulasiTurun);
    btn.textContent = state.simulasiTurun ? 'Simulasi Turun: AKTIF' : 'Uji Konsistensi Narasi';
    btn.setAttribute('aria-pressed', String(state.simulasiTurun));
  }

  function updateStatusUI(mode) {
    const chip = $('analysis-status-chip');
    const txt = $('analysis-status-text');
    const sideSrc = $('sidebar-source');
    const dot = $('sidebar-dot');
    const foot = $('analysis-footer-source');
    const label = mode === 'live' ? 'Terhubung ke database' : 'Data tersimpan';
    if (txt) txt.textContent = label;
    if (sideSrc) sideSrc.textContent = `SUMBER: ${label}`;
    if (foot) foot.textContent = mode === 'live'
      ? 'Sumber aktif: database warehouse (read-only)'
      : 'Sumber aktif: data tersimpan (anonim)';
    if (chip) {
      chip.classList.toggle('snapshot', mode !== 'live');
    }
    if (dot) {
      dot.classList.toggle('warn', mode !== 'live');
    }
  }

  function populateFilters(data) {
    const D = data.dimensions;
    const regions = [...new Set(Object.values(D.dim_territory).map((t) => t.territory_name).filter((v) => v && v !== 'Unknown'))].sort();
    const cats = [...new Set(Object.values(D.dim_product).map((p) => p.category_name).filter((v) => v && v !== 'Unknown'))].sort();
    const rs = $('analysis-region-filter');
    const cs = $('analysis-category-filter');
    if (rs && rs.options.length <= 1) regions.forEach((v) => rs.add(new Option(v, v)));
    if (cs && cs.options.length <= 1) cats.forEach((v) => cs.add(new Option(v, v)));
  }

  function applyFilters() {
    const parts = [state.year, state.region, state.category].filter(Boolean);
    const fc = $('analysis-filter-chip');
    const pc = $('analysis-period-chip');
    if (fc) fc.textContent = parts.length ? parts.join(' · ') : 'Semua data · tanpa filter';
    if (pc) pc.textContent = state.year ? `Tahun ${state.year}` : '2011–2014';
    document.querySelectorAll('#analysis-year-pills .year-pill').forEach((btn) => {
      const active = btn.dataset.year === state.year;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    syncSimButton();
    lastCards = K02.pbAnswers.rerender(state) || [];
    scheduleTabSync();
  }

  function exportSummaryCsv() {
    if (!lastCards.length) return;
    const esc = (v) => {
      let s = String(v ?? '');
      if (/^[\s\u0000-\u001f]*[=+@-]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const rows = [['id_pb', 'alias_q', 'pertanyaan', 'periode', 'insight', 'temuan', 'rekomendasi'].map(esc).join(',')];
    for (const c of lastCards) {
      rows.push([c.id, c.legacy.join('/'), c.question, c.period, c.insight, c.finding, c.recommendation].map(esc).join(','));
    }
    const blob = new Blob(['\uFEFF' + rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kelompok-02-analysis-7pb.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---- Navigasi berbasis tab: satu konten aktif, tanpa full-page reload ----
  // Memetakan setiap tautan TOC ke satu panel. Idempoten: panel yang sudah ada
  // dipakai ulang (tidak membuat bungkus bersarang) meski konten PB dirender ulang.
  const TOC = $('analysis-toc');
  let activeTab = '';

  function tocLinks() { return TOC ? [...TOC.querySelectorAll('a')] : []; }

  function tabIdOf(link) { return (link.getAttribute('href') || '').replace('#', ''); }

  function panelFor(id) {
    if (!id) return null;
    // Pakai panel yang sudah ada (baik untuk kartu PB maupun section statis).
    const existing = document.querySelector(`.analysis-tab-panel[data-tab="${CSS.escape(id)}"]`);
    const target = document.getElementById(id);
    if (existing) {
      // Bila isi dirender ulang, pastikan target terbaru berada di dalam panel.
      if (target && !existing.contains(target)) existing.appendChild(target);
      return existing;
    }
    if (!target) return null;
    const wrap = document.createElement('div');
    wrap.className = 'analysis-tab-panel';
    wrap.dataset.tab = id;
    target.replaceWith(wrap);
    wrap.appendChild(target);
    return wrap;
  }

  function activateTab(id, { scroll = false, updateHash = true } = {}) {
    const ids = tocLinks().map(tabIdOf).filter(Boolean);
    if (!ids.includes(id)) return;
    for (const tid of ids) {
      const panel = panelFor(tid);
      const isActive = tid === id;
      if (panel) {
        panel.hidden = !isActive;
        panel.classList.toggle('is-active', isActive);
      }
    }
    for (const link of tocLinks()) {
      const isActive = tabIdOf(link) === id;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    activeTab = id;
    if (updateHash) history.replaceState(null, '', `#${id}`);
    if (scroll) {
      const active = document.querySelector(`.analysis-tab-panel[data-tab="${CSS.escape(id)}"]`);
      if (active) active.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  function initTabs() {
    if (!TOC) return;
    TOC.setAttribute('role', 'tablist');
    for (const link of tocLinks()) {
      link.setAttribute('role', 'tab');
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const id = tabIdOf(link);
        if (id) activateTab(id, { scroll: true });
      });
    }
    const initial = (location.hash || '').replace('#', '') || 'ringkasan';
    activateTab(initial, { updateHash: false });
  }

  function scheduleTabSync() {
    // Render ulang PB membuat elemen baru; sinkronkan kembali setelah DOM selesai.
    queueMicrotask(() => {
      if (!TOC) return;
      activateTab(activeTab || 'ringkasan', { updateHash: false });
    });
  }

  function showAnchor() {
    const id = (location.hash || '').replace('#', '');
    if (!id) return;
    activateTab(id, { scroll: true, updateHash: false });
  }

  document.querySelectorAll('#analysis-year-pills .year-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.year = btn.dataset.year || '';
      applyFilters();
    });
  });
  $('analysis-region-filter')?.addEventListener('change', (e) => { state.region = e.target.value; applyFilters(); });
  $('analysis-category-filter')?.addEventListener('change', (e) => { state.category = e.target.value; applyFilters(); });
  $('simulasi-turun-btn')?.addEventListener('click', () => {
    state.simulasiTurun = !state.simulasiTurun;
    const u = new URL(location.href);
    if (state.simulasiTurun) u.searchParams.set('simulasi', 'turun');
    else u.searchParams.delete('simulasi');
    history.replaceState(null, '', u.toString());
    applyFilters();
  });

  const resetAll = () => {
    state.year = ''; state.region = ''; state.category = ''; state.simulasiTurun = false;
    if ($('analysis-region-filter')) $('analysis-region-filter').value = '';
    if ($('analysis-category-filter')) $('analysis-category-filter').value = '';
    const u = new URL(location.href); u.searchParams.delete('simulasi');
    history.replaceState(null, '', u.toString());
    applyFilters();
  };
  $('analysis-reset-btn')?.addEventListener('click', resetAll);
  $('analysis-sidebar-reset')?.addEventListener('click', resetAll);
  $('analysis-export-btn')?.addEventListener('click', exportSummaryCsv);

  document.addEventListener('kel02:pb-ready', (e) => {
    if (e.detail?.data) populateFilters(e.detail.data);
    if (e.detail?.mode) updateStatusUI(e.detail.mode);
    if (e.detail?.cards) lastCards = e.detail.cards;
    syncSimButton();
    scheduleTabSync();
    showAnchor();
  });
  window.addEventListener('hashchange', showAnchor);

  syncSimButton();
  initTabs();
  K02.pbAnswers.render(state);
})();
