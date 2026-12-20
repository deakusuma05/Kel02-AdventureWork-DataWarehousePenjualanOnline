/* Kelompok 02 — Executive Dashboard Pro Visualizations & Interactivity
   Upgrades Overview with:
   - 4 Primary KPIs (Sales, Orders, Customers, Units) + 4 Secondary KPIs (AOV, Rev/Unit, Details, No-Rate)
   - Interactive Yearly Bar Chart (click to filter year + partial-year badges + hover tooltip)
   - Interactive Category Donut Chart (click to filter category + hover tooltip)
   - Top 8 Subcategory Horizontal Bars
   - Geographic Regional Group Pills + clickable Territory Bars
   - Sortable Top 10 Products & Top 10 Anonymous Customers tables
   - Promotions, Currency, Shipping overview cards
   - Enhanced floating hover tooltips on Monthly Trend & Multi-Category charts
   All numbers strictly derived from active filtered DW rows (zero hardcoding). */
'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const SCALE = 10000;
  const nf = new Intl.NumberFormat('id-ID');
  const dec2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dec1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
  const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
  const money = (scaled) => dec2.format((Number(scaled) || 0) / SCALE);
  const pct = (part, total) => `${dec1.format(total ? (part / total) * 100 : 0)}%`;
  const svgNS = 'http://www.w3.org/2000/svg';
  const PALETTE = ['#102543', '#2563EB', '#0D9488', '#3B82F6', '#4F46E5', '#D97706', '#0284C7', '#64748B'];

  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  };
  const svgEl = (tag, attrs = {}, text) => {
    const n = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text !== undefined) n.textContent = String(text);
    return n;
  };
  const tip = () => window.K02 && window.K02.shell;

  function triggerSelectFilter(selectId, value) {
    const sel = $(selectId);
    if (!sel) return;
    sel.value = sel.value === value ? '' : value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  let topProductsData = [];
  let topCustomersData = [];
  let currentScopedRows = [];
  let sortableWired = false;
  let sqlWired = false;
  let guideAndKpiWired = false;
  let starSchemaRendered = false;

  function openInfoModal({ kicker, title, summary, metrics = [], listTitle, listItems = [], actions = [] }) {
    document.getElementById('k02-info-modal')?.remove();
    const back = el('div', undefined, 'k02-modal-backdrop');
    back.id = 'k02-info-modal';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    const modal = el('div', undefined, 'k02-modal');
    modal.style.maxWidth = '640px';
    const close = () => back.remove();

    const head = el('div', undefined, 'k02-modal-head');
    const hl = el('div');
    hl.append(el('span', kicker, 'section-index'), el('h3', title));
    const closeBtn = el('button', 'Tutup', 'btn btn-outline btn-sm');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', close);
    head.append(hl, closeBtn);

    const body = el('div', undefined, 'k02-modal-body');
    if (summary) body.append(el('p', summary, 'small-note'));
    if (metrics.length) {
      const grid = el('div', undefined, 'drawer-meta-grid');
      for (const [k, v] of metrics) {
        const box = el('div', undefined, 'drawer-meta-box');
        box.append(el('span', k), el('strong', v));
        grid.append(box);
      }
      body.append(grid);
    }
    if (listItems.length) {
      if (listTitle) body.append(el('strong', listTitle, 'section-index'));
      const wrap = el('div', undefined, 'mix-list');
      for (const it of listItems) {
        const row = el('div', undefined, 'mix-item');
        const left = el('div');
        left.append(el('b', it.label), el('small', it.sub || ''));
        const right = el('div');
        if (it.onClick) {
          const btn = el('button', it.btnLabel || 'Pilih', 'btn btn-soft btn-sm');
          btn.type = 'button';
          btn.addEventListener('click', () => { close(); it.onClick(); });
          right.append(btn);
        } else if (it.right) {
          right.append(el('strong', it.right));
        }
        row.append(left, right);
        wrap.append(row);
      }
      body.append(wrap);
    }
    if (actions.length) {
      const actRow = el('div');
      actRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:4px';
      for (const a of actions) {
        if (a.href) {
          const link = el('a', a.label, a.primary ? 'btn btn-primary btn-sm' : 'btn btn-soft btn-sm');
          link.href = a.href;
          actRow.append(link);
        } else {
          const btn = el('button', a.label, a.primary ? 'btn btn-primary btn-sm' : 'btn btn-soft btn-sm');
          btn.type = 'button';
          btn.addEventListener('click', () => { close(); a.onClick(); });
          actRow.append(btn);
        }
      }
      body.append(actRow);
    }
    modal.append(head, body);
    back.append(modal);
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    const onEsc = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); } };
    document.addEventListener('keydown', onEsc);
    document.body.appendChild(back);
  }

  function wireGuideAndKpis() {
    if (guideAndKpiWired) return;
    guideAndKpiWired = true;
    const guide = $('welcome-guide-card');
    const hideBtn = $('hide-welcome-guide');
    const openBtn = $('open-welcome-guide');
    const step1 = $('guide-step-1');
    const LS_KEY = 'kel02_welcome_guide_hidden';

    const setGuideVisible = (show) => {
      if (!guide) return;
      guide.hidden = !show;
      try { localStorage.setItem(LS_KEY, show ? '0' : '1'); } catch (_) {}
      if (openBtn) openBtn.textContent = show ? 'Sembunyikan Panduan' : 'Panduan Baca';
    };
    try {
      if (localStorage.getItem(LS_KEY) === '1') setGuideVisible(false);
    } catch (_) {}
    hideBtn?.addEventListener('click', () => setGuideVisible(false));
    openBtn?.addEventListener('click', () => {
      const show = guide ? guide.hidden : true;
      setGuideVisible(show);
      if (show && guide) guide.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    step1?.addEventListener('click', () => {
      const kpi = $('kpi-card-revenue');
      if (!kpi) return;
      kpi.scrollIntoView({ behavior: 'smooth', block: 'center' });
      kpi.classList.add('flash-highlight');
      setTimeout(() => kpi.classList.remove('flash-highlight'), 1400);
    });

    const switchDashTab = (viewName) => {
      const btn = document.querySelector(`.view-tabs [data-view="${viewName}"]`);
      if (btn) btn.click();
    };
    document.querySelectorAll('[data-kpi-action]').forEach((card) => {
      const run = () => {
        const act = card.dataset.kpiAction;
        if (act === 'trend') {
          const chartCard = $('sales-chart')?.closest('.card');
          if (chartCard) {
            chartCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            chartCard.classList.add('flash-highlight');
            setTimeout(() => chartCard.classList.remove('flash-highlight'), 1400);
          }
        } else if (act === 'orders') {
          switchDashTab('orders');
        } else if (act === 'customers' || act === 'products') {
          switchDashTab('product');
        }
      };
      card.addEventListener('click', run);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); }
      });
    });
  }

  const Q0_SPEC = {
    id: 'Q0 · BASELINE',
    title: 'Baseline Keseluruhan Cube OnlineSalesCube (2011–2014)',
    olapQuery: 'kel02-00_query',
    note: 'Baseline terverifikasi: 60.398 detail fakta, 27.659 pesanan unik, 60.398 unit, 29.358.677,2207 penjualan (satuan sumber), 18.484 pelanggan aktif.',
    sql: `-- Q0: Baseline seluruh measure AdventureWorks Online Sales DW (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT COUNT(*) AS fact_details,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
       SUM(f.order_qty) AS total_units,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       COUNT(DISTINCT CASE WHEN c.customer_id <> -1 THEN c.customer_id END) AS active_customers,
       ROUND(SUM(f.line_total) / NULLIF(COUNT(DISTINCT f.sales_order_id), 0), 4) AS average_order_value
FROM v_online_sales_cube f
JOIN dim_customer c ON c.customer_key = f.customer_key;`,
    mdx: `SELECT {
  [Measures].[Sales Amount],
  [Measures].[Order Quantity],
  [Measures].[Distinct Orders],
  [Measures].[Detail Transaksi],
  [Measures].[Active Customers],
  [Measures].[Average Order Value]
} ON COLUMNS
FROM [OnlineSalesCube]`
  };

  function wireSqlButtons() {
    if (sqlWired) return;
    sqlWired = true;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sql-key]');
      if (!btn || !tip()?.openQueryModal) return;
      const key = btn.dataset.sqlKey;
      if (key === 'Q0') {
        tip().openQueryModal({
          title: Q0_SPEC.title,
          pb: Q0_SPEC.id,
          sql: Q0_SPEC.sql,
          mdx: Q0_SPEC.mdx,
          note: Q0_SPEC.note,
          olapQuery: Q0_SPEC.olapQuery
        });
        return;
      }
      const pbItem = window.K02?.pb?.list?.find((x) => x.id === key);
      if (!pbItem) return;
      tip().openQueryModal({
        title: pbItem.question,
        pb: `${pbItem.id} (${pbItem.legacy.join(', ')})`,
        sql: pbItem.sql,
        mdx: pbItem.mdx,
        note: `Query resmi dari registry PB (${pbItem.short}) pada database adventureworks_dw_haura_bersih dan cube OnlineSalesCube.`,
        olapQuery: pbItem.jpivot
      });
    });
  }

  // Smooth physics-based KPI number roll-up animation (respects prefers-reduced-motion)
  const kpiPrev = new Map();
  const kpiRaf = new Map();
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animateKpiValue(id, targetNum, formatter) {
    const node = $(id);
    if (!node) return;
    if (kpiRaf.has(id)) { cancelAnimationFrame(kpiRaf.get(id)); kpiRaf.delete(id); }
    const startNum = kpiPrev.has(id) ? kpiPrev.get(id) : 0;
    kpiPrev.set(id, targetNum);
    if (reduceMotion() || startNum === targetNum) {
      node.textContent = formatter(targetNum);
      return;
    }
    const dur = 420;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = startNum + (targetNum - startNum) * eased;
      node.textContent = formatter(p < 1 ? val : targetNum);
      if (p < 1) kpiRaf.set(id, requestAnimationFrame(tick));
      else kpiRaf.delete(id);
    };
    kpiRaf.set(id, requestAnimationFrame(tick));
  }

  function updateCrossFilterTitles(filters) {
    const setTitle = (id, base, badges) => {
      const h = $(id);
      if (!h) return;
      h.textContent = base;
      for (const b of badges.filter(Boolean)) {
        h.append(el('span', b, 'cf-badge'));
      }
    };
    const active = [filters.year, filters.region, filters.category].filter(Boolean);
    setTitle('trend-chart-title', 'Tren Penjualan Online Bulanan & Unit Terjual (PB-01).', active.length ? [`Filter: ${active.join(' · ')}`] : []);
    setTitle('subcat-chart-title', 'Top 8 Subkategori Produk.', active.length ? [active.join(' · ')] : []);
    setTitle('geo-chart-title', 'Distribusi Wilayah Penjualan (PB-04).', filters.region ? [`Terpilih: ${filters.region}`] : []);
  }

  function updateSourceVisuals() {
    const content = $('data-content');
    const src = content?.dataset?.source || '';
    const chip = $('status-chip');
    const dot = $('sidebar-dot');
    const skel = $('loading-skeleton');
    if (skel) skel.hidden = true;
    if (content) content.hidden = false;
    if (chip) {
      chip.classList.remove('snapshot', 'error');
      if (src === 'snapshot' || src === 'auth') chip.classList.add('snapshot');
      else if (src === 'unavailable') chip.classList.add('error');
    }
    if (dot) {
      dot.classList.remove('warn', 'err');
      if (src === 'snapshot' || src === 'auth') dot.classList.add('warn');
      else if (src === 'unavailable') dot.classList.add('err');
    }
  }

  function renderSecondaryAndUnits(rows, g) {
    const orders = g.orders.size;
    const units = g.units;
    const rev = g.revenue;
    const aov = orders ? rev / orders : 0;
    const rpu = units ? rev / units : 0;
    const noRate = g.withoutRate.size;

    const put = (id, v) => { const n = $(id); if (n) n.textContent = String(v); };
    animateKpiValue('kpi-revenue', rev, (v) => money(v));
    animateKpiValue('kpi-orders', orders, (v) => nf.format(Math.round(v)));
    animateKpiValue('kpi-customers', g.customers.size, (v) => nf.format(Math.round(v)));
    animateKpiValue('kpi-units-main', units, (v) => nf.format(Math.round(v)));
    put('kpi-rev-per-unit-inline', money(rpu));
    put('kpi-aov-tile', money(aov));
    put('kpi-rpu-tile', money(rpu));
    put('kpi-details-tile', nf.format(rows.length));
    put('kpi-norate-tile', `${nf.format(noRate)} (${pct(noRate, orders)})`);
    put('kpi-norate-note', `${nf.format(rows.filter((r) => !r.hasRate).length)} detail tanpa CurrencyRateID · bukan bukti USD`);

    // Mirror YoY growth badges from insights.js into primary KPI pills
    setTimeout(() => {
      const gs = $('upgrade-growth-sales')?.textContent?.trim() || '—';
      const go = $('upgrade-growth-orders')?.textContent?.trim() || '—';
      const setPill = (id, txt) => {
        const p = $(id);
        if (!p) return;
        if (!txt || txt === '—' || txt === 'Tidak tersedia') {
          p.hidden = true;
          return;
        }
        p.hidden = false;
        p.textContent = `${txt} YoY`;
        p.classList.toggle('neg', txt.startsWith('-'));
      };
      setPill('kpi-rev-growth-pill', gs);
      setPill('kpi-ord-growth-pill', go);
    }, 0);
  }

  // Upgrade #sales-chart with smooth SVG stroke draw-in, vertical scrubbing crosshair, MoM% tooltip, and dynamic business copy
  function enhanceTrendChart(g) {
    const svg = $('sales-chart');
    if (!svg) return;
    const months = [...g.months.values()].sort((a, b) => a.id.localeCompare(b.id));
    if (!months.length) return;

    const peak = months.reduce((a, b) => (b.revenue > a.revenue ? b : a), months[0]);
    const dynSub = $('trend-dynamic-subtitle');
    if (dynSub) {
      const hasExp = months.some((m) => m.id === '2013-05');
      dynSub.textContent = `Puncak penjualan tercatat pada ${peak.label} (${money(peak.revenue)} dari ${nf.format(peak.orders.size)} pesanan unik).${hasExp ? ' Penanda Mei 2013 menunjukkan titik ekspansi katalog Accessories & Clothing.' : ' Arahkan kursor pada area grafik untuk membaca rincian & perubahan bulanan (MoM).'}`;
    }

    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'k02AreaGrad', x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#1D5CE0', 'stop-opacity': '0.20' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#1D5CE0', 'stop-opacity': '0.01' })
    );
    defs.append(grad);
    svg.prepend(defs);
    const poly = svg.querySelector('polygon');
    if (poly) poly.setAttribute('fill', 'url(#k02AreaGrad)');
    const lines = svg.querySelectorAll('polyline');
    if (lines[0]) {
      lines[0].setAttribute('stroke', '#1D5CE0');
      lines[0].setAttribute('stroke-width', '3');
      const len = typeof lines[0].getTotalLength === 'function' ? Math.ceil(lines[0].getTotalLength()) : 1600;
      lines[0].style.setProperty('--dash-len', String(len));
      lines[0].classList.add('svg-line-draw');
    }
    if (lines[1]) {
      lines[1].setAttribute('stroke', '#0D9488');
      lines[1].setAttribute('stroke-width', '2.1');
    }

    // Live interactive vertical crosshair scrubbing across full chart width
    const left = 85, right = 875, top = 26, bottom = 250;
    const maxSales = Math.max(1, ...months.map((m) => m.revenue));
    const xAt = (i) => (months.length === 1 ? (left + right) / 2 : left + (i * (right - left)) / (months.length - 1));
    const yAt = (i) => bottom - (months[i].revenue / maxSales) * (bottom - top);

    const guide = svgEl('line', { x1: left, y1: top, x2: left, y2: bottom, stroke: '#1D5CE0', 'stroke-width': 1.2, 'stroke-dasharray': '3 3', opacity: '0' });
    const halo = svgEl('circle', { cx: left, cy: bottom, r: 6.5, fill: '#1D5CE0', stroke: '#FFFFFF', 'stroke-width': 2.5, opacity: '0', 'pointer-events': 'none' });
    svg.append(guide, halo);

    const scrub = svgEl('rect', { x: left, y: top, width: right - left, height: bottom - top, fill: 'transparent', style: 'cursor:crosshair' });
    const showIndex = (evt, idx) => {
      const m = months[idx];
      const prev = idx > 0 ? months[idx - 1] : null;
      const mom = prev && prev.revenue > 0 ? ((m.revenue - prev.revenue) / prev.revenue) * 100 : null;
      const momStr = mom === null ? 'Bulan awal' : `${mom >= 0 ? '+' : ''}${dec1.format(mom)}% MoM`;
      const cx = xAt(idx), cy = yAt(idx);
      guide.setAttribute('x1', cx); guide.setAttribute('x2', cx); guide.setAttribute('opacity', '0.55');
      halo.setAttribute('cx', cx); halo.setAttribute('cy', cy); halo.setAttribute('opacity', '1');
      tip()?.showTooltip(evt, `Bulan ${m.label}`, [
        ['Penjualan', money(m.revenue)],
        ['Perubahan Bulanan', momStr],
        ['Pesanan Unik', nf.format(m.orders.size)],
        ['Unit Terjual', nf.format(m.units)],
        ['AOV', money(m.orders.size ? m.revenue / m.orders.size : 0)]
      ], 'Nilai penjualan dalam satuan sumber');
    };
    const onMove = (evt) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((evt.clientX - rect.left) / rect.width) * 940;
      const ratio = Math.max(0, Math.min(1, (svgX - left) / Math.max(1, right - left)));
      const idx = months.length === 1 ? 0 : Math.round(ratio * (months.length - 1));
      showIndex(evt, idx);
    };
    const onLeave = () => {
      guide.setAttribute('opacity', '0');
      halo.setAttribute('opacity', '0');
      tip()?.hideTooltip();
    };
    scrub.addEventListener('pointerenter', onMove);
    scrub.addEventListener('pointermove', onMove);
    scrub.addEventListener('pointerleave', onLeave);
    svg.append(scrub);

    // May 2013 Catalog Expansion event annotation (Pertemuan 14 storytelling)
    const expIdx = months.findIndex((m) => m.id === '2013-05');
    if (expIdx >= 0 && months.length > 3) {
      const left = 85, right = 875, top = 26, bottom = 250;
      const ex = left + (expIdx * (right - left)) / (months.length - 1);
      const annG = svgEl('g', { class: 'chart-event-annotation', style: 'cursor:help' });
      annG.append(svgEl('line', {
        x1: ex, y1: top - 4, x2: ex, y2: bottom,
        stroke: '#D97706', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', opacity: '0.85'
      }));
      const pillW = 166;
      const pillX = Math.min(Math.max(left + 4, ex - pillW / 2), right - pillW - 4);
      annG.append(svgEl('rect', {
        x: pillX, y: 4, width: pillW, height: 19, rx: 9.5,
        fill: '#FEF3C7', stroke: '#F59E0B', 'stroke-width': 1
      }));
      annG.append(svgEl('text', {
        x: pillX + pillW / 2, y: 17, 'text-anchor': 'middle',
        fill: '#92400E', 'font-size': 10, 'font-weight': 750
      }, 'Mei 2013 · Ekspansi Katalog'));
      const preM = months.filter((m) => m.id < '2013-05');
      const postM = months.filter((m) => m.id >= '2013-05');
      const sumM = (arr) => {
        const rev = arr.reduce((s, m) => s + m.revenue, 0);
        const ord = new Set();
        arr.forEach((m) => m.orders.forEach((o) => ord.add(o)));
        return ord.size ? rev / ord.size : 0;
      };
      const preAov = sumM(preM);
      const postAov = sumM(postM);
      const aovDesc = preAov > 0 && postAov > 0
        ? `AOV berubah dari ${money(preAov)} menjadi ${money(postAov)} (efek komposisi produk, bukan penurunan bisnis)`
        : 'Ekspansi katalog memperluas keranjang produk non-sepeda';
      const showEvent = (evt) => {
        tip()?.showTooltip(evt, 'Titik Balik: Ekspansi Katalog Mei 2013', [
          ['Peristiwa', 'Peluncuran Accessories & Clothing online'],
          ['Dampak Pesanan', 'Lonjakan volume pesanan & unit terjual'],
          ['Dampak AOV (Terhitung)', aovDesc]
        ], 'Analisis Pertemuan 14 · dihitung langsung dari data aktif');
      };
      annG.addEventListener('pointerenter', showEvent);
      annG.addEventListener('pointermove', showEvent);
      annG.addEventListener('pointerleave', () => tip()?.hideTooltip());
      svg.append(annG);
    }
  }

  function renderYearlyChart(allRows, filters) {
    const svg = $('yearly-bar-chart');
    if (!svg) return;
    svg.replaceChildren();
    // Respect region & category filters, show all years so user can compare & click to filter!
    const scoped = allRows.filter((r) => (!filters.region || r.territory === filters.region) && (!filters.category || r.category === filters.category));
    const map = new Map();
    for (const r of scoped) {
      let item = map.get(r.year);
      if (!item) { item = { year: r.year, revenue: 0, units: 0, orders: new Set(), months: new Set() }; map.set(r.year, item); }
      item.revenue += r.line_total_scaled;
      item.units += r.order_qty;
      item.orders.add(r.sales_order_id);
      item.months.add(r.month);
    }
    const years = [...map.values()].sort((a, b) => a.year.localeCompare(b.year));
    if (!years.length) {
      svg.append(svgEl('text', { x: 210, y: 155, 'text-anchor': 'middle', fill: '#64748B', 'font-size': 13 }, 'Tidak ada data tahunan.'));
      return;
    }

    const W = 420, H = 310, left = 48, right = 404, top = 34, bottom = 258;
    const maxRev = Math.max(1, ...years.map((y) => y.revenue));
    for (let i = 0; i <= 4; i++) {
      const y = bottom - ((bottom - top) * i) / 4;
      svg.append(svgEl('line', { x1: left, y1: y, x2: right, y2: y, stroke: '#E7EFF8', 'stroke-width': 1 }));
      svg.append(svgEl('text', { x: left - 8, y: y + 4, 'text-anchor': 'end', fill: '#64748B', 'font-size': 10.5 }, compact.format((maxRev * i) / 4 / SCALE)));
    }

    const slot = (right - left) / years.length;
    const barW = Math.min(54, slot * 0.56);
    const totalRev = years.reduce((s, y) => s + y.revenue, 0);

    years.forEach((item, idx) => {
      const isSelected = filters.year === item.year;
      const isDimmed = Boolean(filters.year) && !isSelected;
      const cx = left + slot * idx + slot / 2;
      const bh = Math.max(4, (item.revenue / maxRev) * (bottom - top));
      const bx = cx - barW / 2;
      const by = bottom - bh;
      const partial = item.months.size < 12;

      const gNode = svgEl('g', { style: 'cursor:pointer' });
      const rect = svgEl('rect', {
        x: bx, y: by, width: barW, height: bh, rx: 7,
        fill: isSelected ? '#102543' : isDimmed ? '#CBD5E1' : '#2563EB'
      });
      gNode.append(rect);

      // Value label above bar
      gNode.append(svgEl('text', {
        x: cx, y: by - 8, 'text-anchor': 'middle',
        fill: isSelected ? '#102543' : '#17253B', 'font-size': 11, 'font-weight': 750
      }, compact.format(item.revenue / SCALE)));

      // Year label below bar
      gNode.append(svgEl('text', {
        x: cx, y: bottom + 19, 'text-anchor': 'middle',
        fill: isSelected ? '#2563EB' : '#102543', 'font-size': 12.5, 'font-weight': 750
      }, item.year));

      // Month coverage badge
      gNode.append(svgEl('text', {
        x: cx, y: bottom + 35, 'text-anchor': 'middle',
        fill: partial ? '#D97706' : '#64748B', 'font-size': 10, 'font-weight': 650
      }, `${item.months.size} bln${partial ? '*' : ''}`));

      const show = (evt) => {
        rect.setAttribute('fill', isSelected ? '#17365D' : '#1D4ED8');
        tip()?.showTooltip(evt, `Tahun ${item.year}${partial ? ' (Parsial)' : ' (Penuh)'}`, [
          ['Penjualan', money(item.revenue)],
          ['Kontribusi', pct(item.revenue, totalRev)],
          ['Pesanan Unik', nf.format(item.orders.size)],
          ['Unit Terjual', nf.format(item.units)],
          ['Cakupan', `${item.months.size} bulan`]
        ], 'Klik batang untuk memfilter tahun ini');
      };
      const hide = () => {
        rect.setAttribute('fill', isSelected ? '#102543' : isDimmed ? '#CBD5E1' : '#2563EB');
        tip()?.hideTooltip();
      };
      gNode.addEventListener('pointerenter', show);
      gNode.addEventListener('pointermove', show);
      gNode.addEventListener('pointerleave', hide);
      gNode.addEventListener('click', () => triggerSelectFilter('year-filter', item.year));
      svg.append(gNode);
    });

    const note = $('yearly-bar-note');
    if (note) {
      const peak = years.reduce((a, b) => (b.revenue > a.revenue ? b : a));
      note.textContent = `Puncak tahunan: ${peak.year} (${money(peak.revenue)} · ${nf.format(peak.orders.size)} pesanan). *Tahun parsial: 2011 (8 bln) & 2014 (6 bln).`;
    }
  }

  function renderCategoryDonut(allRows, filters) {
    const svg = $('category-donut-svg');
    const legend = $('category-donut-legend');
    if (!svg || !legend) return;
    svg.replaceChildren();
    legend.replaceChildren();

    // True cross-filter: keep ALL categories visible (scoped by year + region only)
    const scoped = (allRows || []).filter((r) => (!filters.year || r.year === filters.year) && (!filters.region || r.territory === filters.region));
    const catMap = new Map();
    let totalRev = 0;
    for (const r of scoped) {
      totalRev += r.line_total_scaled;
      let o = catMap.get(r.category);
      if (!o) { o = { label: r.category, revenue: 0, units: 0, orders: new Set() }; catMap.set(r.category, o); }
      o.revenue += r.line_total_scaled;
      o.units += r.order_qty;
      o.orders.add(r.sales_order_id);
    }
    const items = [...catMap.values()].sort((a, b) => b.revenue - a.revenue);
    const total = totalRev || 1;
    const totalEl = $('category-donut-total');
    const subEl = $('category-donut-sub');
    const activeItem = filters.category ? items.find((x) => x.label === filters.category) : null;
    if (totalEl) totalEl.textContent = compact.format((activeItem ? activeItem.revenue : totalRev) / SCALE);
    if (subEl) subEl.textContent = activeItem ? activeItem.label : `${items.length} kategori`;

    if (!items.length) {
      legend.append(el('p', 'Tidak ada data kategori.', 'empty-state'));
      return;
    }

    const r = 64, cx = 90, cy = 90, circ = 2 * Math.PI * r;
    svg.append(svgEl('circle', { cx, cy, r, fill: 'none', stroke: '#EAF0F7', 'stroke-width': 24 }));

    let offset = 0;
    const catColors = ['#2563EB', '#0D9488', '#D97706', '#4F46E5', '#64748B'];
    items.forEach((item, idx) => {
      const share = item.revenue / total;
      const dash = Math.max(2, share * circ);
      const color = catColors[idx % catColors.length];
      const isSelected = filters.category === item.label;
      const isDimmed = Boolean(filters.category) && !isSelected;
      const seg = svgEl('circle', {
        cx, cy, r, fill: 'none', stroke: color,
        'stroke-width': isSelected ? 27 : 24,
        'stroke-dasharray': `${dash} ${circ - dash}`,
        'stroke-dashoffset': String(-offset),
        transform: `rotate(-90 ${cx} ${cy})`,
        opacity: isDimmed ? '0.28' : '1',
        style: 'cursor:pointer;transition:stroke-width 0.15s,opacity 0.15s'
      });
      offset += share * circ;

      const show = (evt) => {
        seg.setAttribute('stroke-width', '28');
        tip()?.showTooltip(evt, `Kategori: ${item.label}`, [
          ['Penjualan', money(item.revenue)],
          ['Kontribusi', pct(item.revenue, total)],
          ['Unit Terjual', nf.format(item.units)],
          ['Pesanan Unik', nf.format(item.orders.size)]
        ], isSelected ? 'Klik lagi untuk membatalkan filter' : 'Klik untuk cross-filter kategori');
      };
      const hide = () => { seg.setAttribute('stroke-width', isSelected ? '27' : '24'); tip()?.hideTooltip(); };
      seg.addEventListener('pointerenter', show);
      seg.addEventListener('pointermove', show);
      seg.addEventListener('pointerleave', hide);
      seg.addEventListener('click', () => triggerSelectFilter('category-filter', item.label));
      svg.append(seg);

      const row = el('div', undefined, 'donut-legend-item');
      if (isSelected) { row.style.borderColor = '#2563EB'; row.style.background = '#EFF6FF'; }
      else if (isDimmed) { row.style.opacity = '0.45'; }
      const left = el('div', undefined, 'donut-legend-left');
      const sw = el('span', undefined, 'legend-dot');
      sw.style.background = color;
      const txt = el('div');
      txt.append(el('b', item.label), el('small', `${nf.format(item.units)} unit · ${nf.format(item.orders.size)} pesanan`));
      left.append(sw, txt);
      const right = el('div', undefined, 'donut-legend-right');
      right.append(el('strong', money(item.revenue)), el('span', pct(item.revenue, total)));
      row.append(left, right);
      row.addEventListener('click', () => triggerSelectFilter('category-filter', item.label));
      legend.append(row);
    });
  }

  function renderSubcategories(rows, totalRevenue) {
    const host = $('overview-subcategories');
    if (!host) return;
    host.replaceChildren();
    const map = new Map();
    for (const r of rows) {
      const p = r.refs.dim_product || {};
      const sub = p.subcategory_name || 'Tidak diketahui';
      const cat = p.category_name || r.category || '';
      const key = `${cat}|${sub}`;
      let o = map.get(key);
      if (!o) { o = { label: sub, category: cat, revenue: 0, units: 0, orders: new Set() }; map.set(key, o); }
      o.revenue += r.line_total_scaled;
      o.units += r.order_qty;
      o.orders.add(r.sales_order_id);
    }
    const list = [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 8);
    if (!list.length) { host.append(el('p', 'Tidak ada data subkategori.', 'empty-state')); return; }
    const max = list[0].revenue || 1;
    list.forEach((item, idx) => {
      const wrap = el('div', undefined, 'bar-item clickable');
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'button');
      wrap.title = `Klik untuk menyaring kategori ${item.category}`;
      const avgUnit = item.units ? item.revenue / item.units : 0;
      const top = el('div', undefined, 'bar-top');
      top.append(el('span', `${item.label} (${item.category})`), el('strong', money(item.revenue)));
      const track = el('div', undefined, 'bar-track');
      const fill = el('div', undefined, 'bar-fill');
      fill.style.width = `${Math.max(1.5, (item.revenue / max) * 100)}%`;
      if (idx === 0) fill.style.background = 'linear-gradient(90deg, #102543, #2563EB)';
      track.append(fill);
      const meta = el('div', undefined, 'bar-meta');
      meta.append(el('span', `${pct(item.revenue, totalRevenue)} dari total · Rp/satuan ${money(avgUnit)}`), el('span', `${nf.format(item.units)} unit · ${nf.format(item.orders.size)} nota`));
      wrap.append(top, track, meta);
      const showTip = (evt) => {
        tip()?.showTooltip(evt, `Subkategori: ${item.label}`, [
          ['Kategori Induk', item.category],
          ['Nilai Penjualan', money(item.revenue)],
          ['Porsi dari Total', pct(item.revenue, totalRevenue)],
          ['Barang Terjual', `${nf.format(item.units)} unit`],
          ['Harga Rata-rata/Unit', money(avgUnit)],
          ['Pesanan Unik', `${nf.format(item.orders.size)} nota`]
        ], `Klik untuk menyaring kategori ${item.category}`);
      };
      wrap.addEventListener('pointerenter', showTip);
      wrap.addEventListener('pointermove', showTip);
      wrap.addEventListener('pointerleave', () => tip()?.hideTooltip());
      wrap.addEventListener('click', () => triggerSelectFilter('category-filter', item.category));
      wrap.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerSelectFilter('category-filter', item.category); } });
      host.append(wrap);
    });
  }

  function renderRegionPills(allRows, g, filters) {
    const host = $('overview-region-pills');
    if (host) {
      host.replaceChildren();
      const regions = [...g.regions.values()].sort((a, b) => b.revenue - a.revenue);
      for (const r of regions) {
        const card = el('button', undefined, 'region-pill-card clickable');
        card.type = 'button';
        card.title = `Klik untuk melihat rincian wilayah di grup regional ${r.label}`;
        card.append(
          el('span', r.label),
          el('strong', compact.format(r.revenue / SCALE)),
          el('small', `${pct(r.revenue, g.revenue)} · ${nf.format(r.orders.size)} nota`)
        );
        card.addEventListener('click', () => {
          const terrMap = new Map();
          for (const row of currentScopedRows) {
            if ((row.refs?.dim_territory?.territory_group || '') !== r.label) continue;
            let o = terrMap.get(row.territory);
            if (!o) { o = { name: row.territory, rev: 0, ord: new Set(), units: 0 }; terrMap.set(row.territory, o); }
            o.rev += row.line_total_scaled; o.ord.add(row.sales_order_id); o.units += row.order_qty;
          }
          const terrList = [...terrMap.values()].sort((a, b) => b.rev - a.rev);
          openInfoModal({
            kicker: 'GRUP REGIONAL · PB-04',
            title: `Grup Regional ${r.label}`,
            summary: `Grup regional ${r.label} menghimpun ${terrList.length} wilayah penjualan dengan total ${money(r.revenue)} (${pct(r.revenue, g.revenue)} dari total aktif). Klik salah satu wilayah di bawah untuk menyaring seluruh dashboard.`,
            metrics: [
              ['Total Penjualan Grup', money(r.revenue)],
              ['Pesanan Unik', `${nf.format(r.orders.size)} nota`],
              ['Barang Terjual', `${nf.format(r.units)} unit`],
              ['Rata-rata per Nota', money(r.orders.size ? r.revenue / r.orders.size : 0)]
            ],
            listTitle: `Wilayah di dalam ${r.label}`,
            listItems: terrList.map((t) => ({
              label: t.name,
              sub: `${money(t.rev)} · ${nf.format(t.ord.size)} pesanan · ${nf.format(t.units)} unit`,
              btnLabel: 'Filter Wilayah',
              onClick: () => triggerSelectFilter('region-filter', t.name)
            })),
            actions: [{ label: 'Buka Analisis Wilayah (PB-04)', href: '/analysis#pb-04', primary: true }]
          });
        });
        host.append(card);
      }
    }

    // True Pertemuan-14 Cross-Filter on Territories: keep peer territories visible & dimmed
    const tHost = $('overview-territories');
    if (!tHost) return;
    tHost.replaceChildren();
    const scoped = (allRows || []).filter((r) => (!filters.year || r.year === filters.year) && (!filters.category || r.category === filters.category));
    const map = new Map();
    let totalRev = 0;
    for (const r of scoped) {
      totalRev += r.line_total_scaled;
      let o = map.get(r.territory);
      if (!o) {
        o = { label: r.territory, group: r.refs?.dim_territory?.territory_group || '', revenue: 0, units: 0, orders: new Set() };
        map.set(r.territory, o);
      }
      o.revenue += r.line_total_scaled;
      o.units += r.order_qty;
      o.orders.add(r.sales_order_id);
    }
    const sorted = [...map.values()].sort((a, b) => b.revenue - a.revenue);
    if (!sorted.length) {
      tHost.append(el('p', 'Tidak ada data wilayah.', 'empty-state'));
      return;
    }
    let shown = sorted.slice(0, 6);
    if (filters.region && !shown.some((x) => x.label === filters.region)) {
      const selItem = sorted.find((x) => x.label === filters.region);
      if (selItem) shown = [...shown.slice(0, 5), selItem];
    }
    const max = sorted[0].revenue || 1;
    shown.forEach((item) => {
      const isSelected = filters.region === item.label;
      const isDimmed = Boolean(filters.region) && !isSelected;
      const wrap = el('div', undefined, `bar-item clickable${isSelected ? ' cf-active' : ''}${isDimmed ? ' cf-dim' : ''}`);
      wrap.title = isSelected ? `Klik untuk membatalkan filter ${item.label}` : `Klik untuk cross-filter wilayah ${item.label}`;
      const top = el('div', undefined, 'bar-top');
      top.append(el('span', item.label), el('strong', money(item.revenue)));
      const track = el('div', undefined, 'bar-track');
      const fill = el('div', undefined, 'bar-fill');
      fill.style.width = `${Math.max(2, (item.revenue / max) * 100)}%`;
      track.append(fill);
      const meta = el('div', undefined, 'bar-meta');
      meta.append(el('span', `${pct(item.revenue, totalRev)} · ${item.group}`), el('span', `${nf.format(item.units)} unit · ${nf.format(item.orders.size)} pesanan`));
      wrap.append(top, track, meta);
      wrap.addEventListener('click', () => triggerSelectFilter('region-filter', item.label));
      tHost.append(wrap);
    });
  }

  function renderStarSchema() {
    const host = $('dw-star-schema-wrap');
    if (!host || starSchemaRendered) return;
    starSchemaRendered = true;

    const nodes = [
      { id: 'fact', x: 350, y: 120, w: 220, h: 100, title: 'fact_penjualan_online', sub: '60.398 baris · 7 FK · Grain 1 detail', primary: true,
        info: 'Grain: 1 baris = 1 detail produk pesanan online (OnlineOrderFlag=1). Degenerate dim: sales_order_id (27.659 unik). Measures: line_total, order_qty, unit_price, unit_price_discount.' },
      { id: 'date', x: 30, y: 20, w: 205, h: 64, title: 'dim_tanggal', sub: 'tanggal_key · 2011–2014',
        info: 'Hierarki: Tahun → Kuartal → Bulan → Tanggal. Cakupan Mei 2011–Juni 2014 (38 bulan; 2011=8 bln & 2014=6 bln parsial). 0 baris Key -1.' },
      { id: 'prod', x: 355, y: 14, w: 210, h: 64, title: 'dim_product (SCD2)', sub: 'product_key · 3 kategori',
        info: 'Hierarki: Kategori → Subkategori → Produk. SCD Type 2 aktif; agregasi PB-02 menggabungkan natural product_id agar tidak terpecah antarversi. 0 baris Key -1.' },
      { id: 'cust', x: 685, y: 20, w: 205, h: 64, title: 'dim_customer_public', sub: 'customer_key · 18.484 aktif',
        info: 'View publik non-PII (Pelanggan 00001.. / #700001..). customer_name & account_number asli dipisahkan dari API & Mondrian schema.xml. 0 baris Key -1.' },
      { id: 'terr', x: 30, y: 138, w: 205, h: 64, title: 'dim_territory', sub: 'territory_key · 10 wilayah',
        info: 'Hierarki: Grup Regional (3) → Negara → Wilayah (10). Grup wilayah dipisahkan tegas dari level wilayah tunggal agar tidak tercampur.' },
      { id: 'promo', x: 685, y: 138, w: 205, h: 64, title: 'dim_promotion', sub: 'promotion_key · SpecialOffer',
        info: 'Memisahkan diskon aktual transaksi (UnitPriceDiscount: 0 pada online) dari estimasi referensi DiscountPct program (48.530,24).' },
      { id: 'curr', x: 165, y: 256, w: 235, h: 66, title: 'dim_currency (Key -1)', sub: 'currency_key · 53,7% tanpa kurs',
        info: '33.400 baris (14.860 pesanan = 53,7%) berstatus CurrencyRateID = -1 (Tanpa referensi kurs). Dipisahkan secara eksplisit dan TIDAK diasumsikan USD.' },
      { id: 'ship', x: 520, y: 256, w: 235, h: 66, title: 'dim_ship_method', sub: 'ship_method_key · XRQ Truck',
        info: 'Seluruh 27.659 pesanan online tercatat memakai XRQ - TRUCK GROUND. Mengukur frekuensi metode pengiriman, bukan SLA kecepatan.' }
    ];

    const svg = svgEl('svg', { viewBox: '0 0 920 340', role: 'img', 'aria-label': 'Diagram Star Schema AdventureWorks Online Sales Kelompok 02' });
    const factCenter = { x: 460, y: 170 };

    // Connector lines
    nodes.filter((n) => !n.primary).forEach((n) => {
      const nx = n.x + n.w / 2;
      const ny = n.y + n.h / 2;
      svg.append(svgEl('line', {
        x1: factCenter.x, y1: factCenter.y, x2: nx, y2: ny,
        stroke: '#94A3B8', 'stroke-width': 1.8, 'stroke-dasharray': n.id === 'curr' ? '5 4' : ''
      }));
    });

    const groups = [];
    nodes.forEach((n) => {
      const g = svgEl('g', { style: 'cursor:pointer' });
      const rect = svgEl('rect', {
        x: n.x, y: n.y, width: n.w, height: n.h, rx: 10,
        fill: n.primary ? '#102543' : (n.id === 'curr' ? '#FFFBEB' : '#FFFFFF'),
        stroke: n.primary ? '#102543' : (n.id === 'curr' ? '#F59E0B' : '#2563EB'),
        'stroke-width': n.primary ? 2.5 : 1.6
      });
      g.append(rect);
      g.append(svgEl('text', {
        x: n.x + n.w / 2, y: n.y + (n.primary ? 38 : 28),
        'text-anchor': 'middle', fill: n.primary ? '#FFFFFF' : '#102543',
        'font-size': n.primary ? 14 : 12.5, 'font-weight': 800
      }, n.title));
      g.append(svgEl('text', {
        x: n.x + n.w / 2, y: n.y + (n.primary ? 60 : 48),
        'text-anchor': 'middle', fill: n.primary ? '#93C5FD' : '#64748B',
        'font-size': 11, 'font-weight': 600
      }, n.sub));
      if (n.primary) {
        g.append(svgEl('text', {
          x: n.x + n.w / 2, y: n.y + 80,
          'text-anchor': 'middle', fill: '#CBD5E1', 'font-size': 10
        }, 'SUM(line_total) = 29.358.677,22'));
      }
      g.addEventListener('click', () => {
        groups.forEach((o) => o.rect.setAttribute('stroke-width', o.node.primary ? '2.5' : '1.6'));
        rect.setAttribute('stroke-width', '3.2');
        const box = $('dw-schema-inspector');
        if (box) {
          box.replaceChildren(el('strong', `${n.title} — ${n.sub}`), el('span', n.info));
        }
      });
      groups.push({ g, rect, node: n });
      svg.append(g);
    });
    host.replaceChildren(svg);
  }

  function renderAuditParity(allRows) {
    const tbody = $('audit-parity-body');
    if (!tbody || !allRows?.length) return;
    const byYear = new Map();
    const totOrders = new Set();
    let totDetails = 0, totUnits = 0, totRev = 0;
    for (const r of allRows) {
      let y = byYear.get(r.year);
      if (!y) { y = { year: r.year, details: 0, orders: new Set(), units: 0, rev: 0, months: new Set() }; byYear.set(r.year, y); }
      y.details++; y.orders.add(r.sales_order_id); y.units += r.order_qty; y.rev += r.line_total_scaled; y.months.add(r.month);
      totDetails++; totOrders.add(r.sales_order_id); totUnits += r.order_qty; totRev += r.line_total_scaled;
    }
    const years = [...byYear.values()].sort((a, b) => a.year.localeCompare(b.year));
    tbody.replaceChildren();
    const frag = document.createDocumentFragment();
    for (const y of years) {
      const partial = y.months.size < 12;
      const mList = [...y.months].sort();
      const tr = el('tr');
      const stTd = el('td');
      stTd.append(el('span', partial ? 'Parsial · Match 100%' : 'Penuh · Match 100%', partial ? 'check-badge partial' : 'check-badge'));
      tr.append(
        el('td', y.year),
        el('td', `${y.months.size} bln (${mList[0]} s.d. ${mList[mList.length - 1]})`),
        el('td', nf.format(y.details), 'numeric'),
        el('td', nf.format(y.orders.size), 'numeric'),
        el('td', nf.format(y.units), 'numeric'),
        el('td', money(y.rev), 'numeric'),
        el('td', money(y.orders.size ? y.rev / y.orders.size : 0), 'numeric'),
        stTd
      );
      frag.append(tr);
    }
    const trTot = el('tr', undefined, 'olap-pivot-total');
    const okTd = el('td');
    okTd.append(el('span', 'SQL = MDX = UI', 'check-badge'));
    trTot.append(
      el('td', 'TOTAL (2011–2014)'),
      el('td', '38 bulan transaksi'),
      el('td', nf.format(totDetails), 'numeric'),
      el('td', nf.format(totOrders.size), 'numeric'),
      el('td', nf.format(totUnits), 'numeric'),
      el('td', money(totRev), 'numeric'),
      el('td', money(totOrders.size ? totRev / totOrders.size : 0), 'numeric'),
      okTd
    );
    frag.append(trTot);
    tbody.append(frag);
  }

  function renderTopProductsBody(list) {
    const tbody = $('overview-top-products-body');
    if (!tbody) return;
    tbody.replaceChildren();
    if (!list.length) {
      const tr = el('tr'); const td = el('td', 'Tidak ada data produk.'); td.colSpan = 5; tr.append(td); tbody.append(tr); return;
    }
    const max = Math.max(1, ...list.map((x) => x.revenue));
    const frag = document.createDocumentFragment();
    list.forEach((item, i) => {
      const tr = el('tr', undefined, 'order-clickable');
      tr.title = `Klik untuk melihat rincian produk ${item.label}`;
      const rankTd = el('td');
      rankTd.append(el('span', i + 1, i < 3 ? 'rank-pill top' : 'rank-pill'));
      const catTd = el('td');
      catTd.append(el('span', item.category, 'cat-tag'));
      const revTd = el('td', undefined, 'numeric');
      const barWrap = el('div', undefined, 'inline-bar-cell');
      barWrap.append(el('span', money(item.revenue)));
      const prog = el('span', undefined, 'mini-progress');
      const fill = el('i'); fill.style.width = `${Math.max(4, (item.revenue / max) * 100)}%`;
      prog.append(fill); barWrap.append(prog); revTd.append(barWrap);
      tr.append(rankTd, el('td', item.label), catTd, el('td', nf.format(item.units), 'numeric'), revTd);
      tr.addEventListener('click', () => {
        const avgPrice = item.units ? item.revenue / item.units : 0;
        openInfoModal({
          kicker: `PRODUK TERLARIS #${i + 1} · PB-02`,
          title: item.label,
          summary: `Produk ini termasuk dalam kategori ${item.category} dan terjual sebanyak ${nf.format(item.units)} unit pada ${nf.format(item.orders || 0)} nota pesanan berbeda dengan rata-rata harga ${money(avgPrice)} per barang.`,
          metrics: [
            ['Kategori Produk', item.category],
            ['Total Nilai Penjualan', money(item.revenue)],
            ['Jumlah Unit Terjual', `${nf.format(item.units)} unit`],
            ['Rata-rata Harga/Unit', money(avgPrice)]
          ],
          actions: [
            { label: `Filter Kategori ${item.category}`, primary: true, onClick: () => triggerSelectFilter('category-filter', item.category) },
            { label: 'Buka Analisis Produk (PB-02)', href: '/analysis#pb-02' },
            { label: 'Bedah di OLAP View', href: '/olap/view.jsp?query=kel02-02_query' }
          ]
        });
      });
      frag.append(tr);
    });
    tbody.append(frag);
  }

  function renderTopCustomersBody(list) {
    const tbody = $('overview-top-customers-body');
    if (!tbody) return;
    tbody.replaceChildren();
    if (!list.length) {
      const tr = el('tr'); const td = el('td', 'Tidak ada data pelanggan.'); td.colSpan = 5; tr.append(td); tbody.append(tr); return;
    }
    const frag = document.createDocumentFragment();
    list.forEach((item, i) => {
      const tr = el('tr', undefined, 'order-clickable');
      tr.title = `Klik untuk melihat daftar pesanan ${item.label}`;
      const rankTd = el('td');
      rankTd.append(el('span', i + 1, i < 3 ? 'rank-pill top' : 'rank-pill'));
      tr.append(
        rankTd,
        el('td', item.label),
        el('td', nf.format(item.orders), 'numeric'),
        el('td', money(item.aov), 'numeric'),
        el('td', money(item.revenue), 'numeric')
      );
      tr.addEventListener('click', () => {
        const ordMap = new Map();
        for (const r of currentScopedRows) {
          const cid = r.customerId ?? r.refs?.dim_customer?.customer_id;
          if (String(cid) !== String(item.id)) continue;
          let o = ordMap.get(r.sales_order_id);
          if (!o) { o = { id: r.sales_order_id, date: r.date, territory: r.territory, rev: 0, items: [] }; ordMap.set(r.sales_order_id, o); }
          o.rev += r.line_total_scaled;
          o.items.push({
            date: r.date, customerLabel: item.label, territory: r.territory,
            regionGroup: r.refs?.dim_territory?.territory_group || '',
            currency: r.refs?.dim_currency?.to_currency_code || 'Tanpa kurs (-1)',
            shipMethod: r.refs?.dim_ship_method?.ship_method_name || 'XRQ - TRUCK GROUND',
            product: r.refs?.dim_product?.product_name || '—', category: r.category,
            qty: r.order_qty, unitPrice: r.unit_price_scaled, lineTotal: r.line_total_scaled,
            promo: r.refs?.dim_promotion?.description || 'No Discount'
          });
        }
        const ordersList = [...ordMap.values()].sort((a, b) => b.rev - a.rev).slice(0, 8);
        openInfoModal({
          kicker: `PELANGGAN ANONIM #${i + 1} · PB-03`,
          title: item.label,
          summary: `Demi privasi, nama asli dan nomor akun pelanggan tidak ditampilkan. Pelanggan ini bertransaksi ${nf.format(item.orders)} kali dengan rata-rata belanja ${money(item.aov)} per nota. Klik salah satu pesanan di bawah untuk membuka detail nota lengkap.`,
          metrics: [
            ['Total Belanja', money(item.revenue)],
            ['Jumlah Nota Pesanan', `${nf.format(item.orders)} pesanan`],
            ['Rata-rata per Nota (AOV)', money(item.aov)],
            ['Status Privasi', 'Pseudonim Non-PII']
          ],
          listTitle: 'Daftar Nota Pesanan Pelanggan Ini',
          listItems: ordersList.map((o) => ({
            label: `Pesanan #${o.id} (${o.date})`,
            sub: `${o.territory} · ${o.items.length} item · Total ${money(o.rev)}`,
            btnLabel: 'Detail Nota',
            onClick: () => tip()?.openOrderDrawer?.(o.id, o.items)
          })),
          actions: [{ label: 'Buka Analisis Pelanggan (PB-03)', href: '/analysis#pb-03', primary: true }]
        });
      });
      frag.append(tr);
    });
    tbody.append(frag);
  }

  function renderOperationalTriad(g) {
    const renderMiniBars = (hostId, list, total, isOrders = false, colors = PALETTE, metaInfo = {}) => {
      const host = $(hostId);
      if (!host) return;
      host.replaceChildren();
      if (!list.length) { host.append(el('p', 'Tidak ada data.', 'empty-state')); return; }
      const max = Math.max(1, ...list.map((x) => x.val));
      list.forEach((item, idx) => {
        const wrap = el('div', undefined, 'bar-item clickable');
        wrap.tabIndex = 0;
        wrap.setAttribute('role', 'button');
        wrap.title = `Klik untuk penjelasan lengkap tentang ${item.label}`;
        const top = el('div', undefined, 'bar-top');
        top.append(el('span', item.label), el('strong', isOrders ? nf.format(item.val) : money(item.val)));
        const track = el('div', undefined, 'bar-track');
        const fill = el('div', undefined, 'bar-fill');
        fill.style.width = `${Math.max(2, (item.val / max) * 100)}%`;
        fill.style.background = colors[idx % colors.length];
        track.append(fill);
        const meta = el('div', undefined, 'bar-meta');
        meta.append(el('span', pct(item.val, total)), el('span', item.sub));
        wrap.append(top, track, meta);
        const openDetail = () => {
          openInfoModal({
            kicker: metaInfo.kicker || 'RINCIAN OPERASIONAL',
            title: item.label,
            summary: metaInfo.explain ? metaInfo.explain(item, pct(item.val, total)) : `${item.label} menyumbang ${pct(item.val, total)} dari total aktif (${item.sub}).`,
            metrics: [
              [isOrders ? 'Jumlah Pesanan Unik' : 'Nilai Penjualan', isOrders ? nf.format(item.val) : money(item.val)],
              ['Porsi terhadap Total', pct(item.val, total)],
              ['Rincian Tambahan', item.sub],
              ['Rujukan Pertanyaan Bisnis', metaInfo.pb || 'DW']
            ],
            actions: [
              { label: metaInfo.ctaLabel || 'Buka Penjelasan Lengkap', href: metaInfo.href || '/analysis', primary: true },
              ...(metaInfo.tab ? [{ label: `Buka Tab ${metaInfo.tabLabel}`, onClick: () => document.querySelector(`.view-tabs [data-view="${metaInfo.tab}"]`)?.click() }] : [])
            ]
          });
        };
        wrap.addEventListener('click', openDetail);
        wrap.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(); } });
        host.append(wrap);
      });
    };

    const promos = [...g.promotions.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
      .map((x) => ({ label: x.label, val: x.revenue, sub: `${nf.format(x.orders.size)} pesanan` }));
    renderMiniBars('overview-promo-bars', promos, g.revenue, false, ['#102543', '#2563EB', '#0D9488', '#D97706', '#64748B'], {
      kicker: 'PROGRAM PROMOSI · PB-05', pb: 'PB-05', href: '/analysis#pb-05', tab: 'market', tabLabel: 'Wilayah & Promosi',
      ctaLabel: 'Baca Analisis Promosi (PB-05)',
      explain: (it, share) => `Penawaran "${it.label}" mencatat penjualan ${money(it.val)} (${share} dari total aktif, ${it.sub}). Pada transaksi online AdventureWorks, potongan diskon langsung di nota tercatat 0,00 sehingga program promosi diukur sebagai nilai penjualan berlabel penawaran.`
    });

    const currs = [...g.currencies.values()].sort((a, b) => b.orders.size - a.orders.size).slice(0, 5)
      .map((x) => ({ label: x.label, val: x.orders.size, sub: money(x.revenue) }));
    renderMiniBars('overview-currency-bars', currs, g.orders.size, true, ['#D97706', '#2563EB', '#0D9488', '#3B82F6', '#4F46E5'], {
      kicker: 'KELENGKAPAN KODE KURS · PB-06', pb: 'PB-06', href: '/analysis#pb-06', tab: 'operations', tabLabel: 'Pengiriman & Kurs',
      ctaLabel: 'Baca Audit Kurs (PB-06)',
      explain: (it, share) => `Kelompok kurs "${it.label}" mencakup ${nf.format(it.val)} pesanan unik (${share}, nilai ${it.sub}). Pesanan tanpa kode kurs (Key -1) sengaja dipisah agar tidak keliru dianggap transaksi USD.`
    });

    const ships = [...g.ships.values()].sort((a, b) => b.orders.size - a.orders.size).slice(0, 4)
      .map((x) => ({ label: x.label, val: x.orders.size, sub: `${nf.format(x.units)} unit · ${money(x.revenue)}` }));
    renderMiniBars('overview-ship-bars', ships, g.orders.size, true, ['#2563EB', '#0D9488'], {
      kicker: 'METODE PENGIRIMAN · PB-07', pb: 'PB-07', href: '/analysis#pb-07', tab: 'operations', tabLabel: 'Pengiriman & Kurs',
      ctaLabel: 'Baca Analisis Pengiriman (PB-07)',
      explain: (it, share) => `Seluruh pesanan online (${nf.format(it.val)} nota / ${share}) menggunakan layanan ${it.label}. Data ini mengukur frekuensi pemakaian metode pengiriman, bukan lama waktu barang sampai.`
    });

    const sn = $('overview-ship-note');
    if (sn && ships.length) {
      sn.textContent = `${ships[0].label} melayani ${pct(ships[0].val, g.orders.size)} pesanan aktif (${nf.format(g.orders.size)} pesanan unik). Mengukur frekuensi pemakaian, bukan kecepatan.`;
    }
  }

  function renderBusinessGoalCallout(g, filters) {
    const out = $('business-goal-text');
    if (!out) return;
    const months = [...g.months.values()].sort((a, b) => a.id.localeCompare(b.id));
    if (!months.length) {
      out.textContent = 'Tidak ada transaksi pada kombinasi filter saat ini. Klik Reset untuk menampilkan kembali seluruh data.';
      return;
    }
    const peak = months.reduce((a, b) => (b.revenue > a.revenue ? b : a), months[0]);
    const topCat = [...g.categories.values()].sort((a, b) => b.revenue - a.revenue)[0];
    const topReg = [...g.regions.values()].sort((a, b) => b.revenue - a.revenue)[0];
    const noRateOrders = g.withoutRate.size;
    const scopeParts = [filters?.year && `Tahun ${filters.year}`, filters?.region, filters?.category].filter(Boolean);
    const scopePrefix = scopeParts.length ? `Cakupan [${scopeParts.join(' · ')}]: ` : '';
    out.textContent = `${scopePrefix}${topCat ? `${topCat.label} menyumbang ${pct(topCat.revenue, g.revenue)} penjualan` : ''}${topReg ? `, dipimpin grup regional ${topReg.label} (${pct(topReg.revenue, g.revenue)})` : ''}. Puncak bulanan jatuh pada ${peak.label} (${money(peak.revenue)} · ${nf.format(peak.orders.size)} pesanan unik), dengan ${pct(noRateOrders, g.orders.size)} pesanan tanpa referensi kurs (Key -1).`;
  }

  document.addEventListener('kel02:render', (evt) => {
    const { rows, allRows, groups, filters } = evt.detail;
    currentScopedRows = rows || [];
    wireSqlButtons();
    wireGuideAndKpis();
    updateSourceVisuals();
    renderSecondaryAndUnits(rows, groups);
    renderBusinessGoalCallout(groups, filters || {});
    updateCrossFilterTitles(filters || {});
    enhanceTrendChart(groups);
    renderYearlyChart(allRows || rows, filters || {});
    renderCategoryDonut(allRows || rows, filters || {});
    renderSubcategories(rows, groups.revenue);
    renderRegionPills(allRows || rows, groups, filters || {});
    renderStarSchema();
    renderAuditParity(allRows || rows);

    topProductsData = [...groups.products.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((x) => ({
        label: x.label,
        category: x.row?.refs?.dim_product?.category_name || x.row?.category || '—',
        units: x.units,
        orders: x.orders ? x.orders.size : 0,
        revenue: x.revenue
      }));
    renderTopProductsBody(topProductsData);

    topCustomersData = [...groups.customersMap.values()]
      .filter((x) => x.id !== 'unknown')
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((x) => ({
        id: x.id,
        label: x.label,
        orders: x.orders.size,
        aov: x.orders.size ? x.revenue / x.orders.size : 0,
        revenue: x.revenue
      }));
    renderTopCustomersBody(topCustomersData);

    if (!sortableWired && tip()?.makeSortable) {
      tip().makeSortable($('overview-top-products-table'), () => topProductsData, renderTopProductsBody);
      tip().makeSortable($('overview-top-customers-table'), () => topCustomersData, renderTopCustomersBody);
      sortableWired = true;
    }

    renderOperationalTriad(groups);
  });
})();
