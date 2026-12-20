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
    btn.textContent = state.simulasiTurun ? 'Simulasi Basi: AKTIF' : 'Uji Narasi Basi';
    btn.setAttribute('aria-pressed', String(state.simulasiTurun));
  }

  function updateStatusUI(mode) {
    const chip = $('analysis-status-chip');
    const txt = $('analysis-status-text');
    const sideSrc = $('sidebar-source');
    const dot = $('sidebar-dot');
    const foot = $('analysis-footer-source');
    const label = mode === 'live' ? 'LIVE MYSQL' : 'SNAPSHOT FALLBACK';
    if (txt) txt.textContent = label;
    if (sideSrc) sideSrc.textContent = `SUMBER: ${label}`;
    if (foot) foot.textContent = mode === 'live'
      ? 'Sumber aktif: LIVE MYSQL (adventureworks_dw_haura_bersih)'
      : 'Sumber aktif: SNAPSHOT FALLBACK (anonim)';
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

  function showAnchor() {
    const id = (location.hash || '').replace('#', '');
    if (!id) return;
    document.querySelectorAll('#analysis-toc a').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('href') === `#${id}`);
    });
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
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
    showAnchor();
  });
  window.addEventListener('hashchange', showAnchor);

  syncSimButton();
  K02.pbAnswers.render(state);
})();
