/* ==========================================================================
   Component 3: Skeleton Screen (Placeholder Konten Dashboard, Analysis, Sankey, OLAP)
   - Mengganti kotak kosong atau teks "Loading..." dengan shimmer placeholder
     yang menyerupai tata letak kartu KPI, grafik, Sankey, dan tabel asli.
   - Bekerja otomatis pada #loading-skeleton, #analysis-skeleton, #ek-skeleton,
     dan #wb-skeleton serta dapat dipanggil ulang saat retry / reload async.
   ========================================================================== */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  K02.transitions = K02.transitions || {};

  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };
  const shimmerLine = (extra = '') => el('div', `k02-skel-shimmer k02-skel-line ${extra}`.trim());

  function buildKpiCardSkeleton() {
    const card = el('div', 'k02-skel-card');
    const top = el('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px';
    top.append(shimmerLine('sm'), el('div', 'k02-skel-shimmer k02-skel-circle'));
    card.append(top, shimmerLine('big'), shimmerLine('md'));
    return card;
  }

  function buildChartCardSkeleton(barHeights) {
    const card = el('div', 'k02-skel-card');
    card.append(shimmerLine('sm'), shimmerLine('md'));
    const chart = el('div', 'k02-skel-chart');
    for (const h of barHeights) {
      const b = el('div', 'k02-skel-shimmer k02-skel-bar');
      b.style.height = `${h}%`;
      chart.appendChild(b);
    }
    card.appendChild(chart);
    return card;
  }

  function buildTableSkeleton(rowCount = 5) {
    const card = el('div', 'k02-skel-card');
    card.append(shimmerLine('sm'));
    for (let i = 0; i < rowCount; i++) {
      const row = el('div', 'k02-skel-table-row');
      row.append(shimmerLine(''), shimmerLine(''), shimmerLine(''), shimmerLine(''), shimmerLine(''));
      card.appendChild(row);
    }
    return card;
  }

  function renderDashboardSkeleton(host) {
    host.className = 'k02-skel-stack';
    host.replaceChildren();

    // 4 KPI Cards mirroring .kpi-grid
    const kpis = el('div', 'k02-skel-kpi-grid');
    for (let i = 0; i < 4; i++) kpis.appendChild(buildKpiCardSkeleton());

    // Warm Buttercream Focus Banner skeleton
    const banner = el('div', 'k02-skel-banner');
    banner.appendChild(el('div', 'k02-skel-shimmer k02-skel-circle'));
    const bCopy = el('div');
    bCopy.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:8px';
    bCopy.append(shimmerLine('xs'), shimmerLine('md'));
    banner.appendChild(bCopy);

    // Full-width Monthly Trend Chart skeleton
    const heroChart = buildChartCardSkeleton([22, 46, 54, 42, 60, 50, 40, 56, 72, 85, 96, 78]);

    // 3-Column Analytical Cards + 2-Column Table Cards skeleton
    const tri = el('div', 'k02-skel-grid-3');
    tri.append(
      buildChartCardSkeleton([32, 55, 92, 68]),
      buildTableSkeleton(4),
      buildTableSkeleton(5)
    );

    host.append(kpis, banner, heroChart, tri);
  }

  function renderAnalysisSkeleton(host) {
    host.className = 'k02-skel-stack';
    host.replaceChildren();
    const kpis = el('div', 'k02-skel-kpi-grid');
    for (let i = 0; i < 4; i++) kpis.appendChild(buildKpiCardSkeleton());
    const pair = el('div', 'k02-skel-grid-2');
    pair.append(buildChartCardSkeleton([35, 62, 80, 95, 70, 52]), buildTableSkeleton(5));
    host.append(kpis, pair, buildTableSkeleton(5));
  }

  function renderEksplorasiSkeleton(host) {
    host.className = 'k02-skel-stack';
    host.replaceChildren();
    const kpis = el('div', 'k02-skel-kpi-grid cols-5');
    for (let i = 0; i < 5; i++) kpis.appendChild(buildKpiCardSkeleton());

    const skCard = el('div', 'k02-skel-card');
    skCard.append(shimmerLine('sm'), shimmerLine('md'));
    const sk = el('div', 'k02-skel-sankey');
    const col1 = el('div', 'k02-skel-sankey-col');
    [70, 18, 12].forEach((f) => { const n = el('div', 'k02-skel-shimmer'); n.style.flex = String(f); col1.appendChild(n); });
    const mid1 = el('div', 'k02-skel-shimmer');
    const col2 = el('div', 'k02-skel-sankey-col');
    [40, 30, 18, 12].forEach((f) => { const n = el('div', 'k02-skel-shimmer'); n.style.flex = String(f); col2.appendChild(n); });
    const mid2 = el('div', 'k02-skel-shimmer');
    const col3 = el('div', 'k02-skel-sankey-col');
    [32, 24, 18, 14, 12].forEach((f) => { const n = el('div', 'k02-skel-shimmer'); n.style.flex = String(f); col3.appendChild(n); });
    sk.append(col1, mid1, col2, mid2, col3);
    skCard.appendChild(sk);

    host.append(kpis, skCard, buildTableSkeleton(5));
  }

  function renderOlapSkeleton(host) {
    host.className = 'k02-skel-stack';
    host.replaceChildren();
    host.appendChild(buildTableSkeleton(7));
  }

  function initSkeletons() {
    const dash = document.getElementById('loading-skeleton');
    if (dash && !dash.hidden) renderDashboardSkeleton(dash);

    const an = document.getElementById('analysis-skeleton');
    if (an && !an.hidden) renderAnalysisSkeleton(an);

    const ek = document.getElementById('ek-skeleton');
    if (ek && !ek.hidden) renderEksplorasiSkeleton(ek);

    const wb = document.getElementById('wb-skeleton');
    if (wb && !wb.hidden) renderOlapSkeleton(wb);

    // Re-show skeleton cleanly when Retry is clicked on Dashboard
    const retry = document.getElementById('retry-button');
    if (retry && dash) {
      retry.addEventListener('click', () => {
        renderDashboardSkeleton(dash);
        dash.hidden = false;
        K02.transitions.preloader?.showBrief?.('Memuat ulang data…', 'Menghubungkan ulang ke data warehouse');
      });
    }
  }

  K02.transitions.skeleton = {
    renderDashboardSkeleton,
    renderAnalysisSkeleton,
    renderEksplorasiSkeleton,
    renderOlapSkeleton
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSkeletons);
  else initSkeletons();
})();
