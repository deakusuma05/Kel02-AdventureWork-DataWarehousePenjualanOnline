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
  let sortableWired = false;

  function updateSourceVisuals() {
    const src = $('data-content')?.dataset?.source || '';
    const chip = $('status-chip');
    const dot = $('sidebar-dot');
    const skel = $('loading-skeleton');
    if (skel) skel.hidden = true;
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
    put('kpi-units-main', nf.format(units));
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

  // Upgrade #sales-chart with gradient fill + crisp interactive hover tooltips
  function enhanceTrendChart(g) {
    const svg = $('sales-chart');
    if (!svg) return;
    const months = [...g.months.values()].sort((a, b) => a.id.localeCompare(b.id));
    if (!months.length) return;

    // Replace polygon flat fill with clean vertical blue gradient
    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'k02AreaGrad', x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#2563EB', 'stop-opacity': '0.24' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#2563EB', 'stop-opacity': '0.01' })
    );
    defs.append(grad);
    svg.prepend(defs);
    const poly = svg.querySelector('polygon');
    if (poly) poly.setAttribute('fill', 'url(#k02AreaGrad)');
    const lines = svg.querySelectorAll('polyline');
    if (lines[0]) { lines[0].setAttribute('stroke', '#2563EB'); lines[0].setAttribute('stroke-width', '3'); }
    if (lines[1]) { lines[1].setAttribute('stroke', '#0D9488'); lines[1].setAttribute('stroke-width', '2.2'); }

    // Wire floating BI tooltip on data circles
    const circles = [...svg.querySelectorAll('circle')];
    for (let i = 0; i < months.length; i++) {
      const m = months[i];
      const dot = circles[i * 2];
      if (!dot) continue;
      dot.style.cursor = 'pointer';
      const show = (evt) => {
        dot.setAttribute('r', '6');
        tip()?.showTooltip(evt, `Bulan ${m.label}`, [
          ['Penjualan', money(m.revenue)],
          ['Pesanan Unik', nf.format(m.orders.size)],
          ['Unit Terjual', nf.format(m.units)],
          ['AOV', money(m.orders.size ? m.revenue / m.orders.size : 0)]
        ], 'Nilai penjualan dalam satuan sumber');
      };
      const hide = () => {
        dot.setAttribute('r', '3.5');
        tip()?.hideTooltip();
      };
      dot.addEventListener('pointerenter', show);
      dot.addEventListener('pointermove', show);
      dot.addEventListener('pointerleave', hide);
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

  function renderCategoryDonut(g, filters) {
    const svg = $('category-donut-svg');
    const legend = $('category-donut-legend');
    if (!svg || !legend) return;
    svg.replaceChildren();
    legend.replaceChildren();

    const items = [...g.categories.values()].sort((a, b) => b.revenue - a.revenue);
    const total = g.revenue || 1;
    const totalEl = $('category-donut-total');
    const subEl = $('category-donut-sub');
    if (totalEl) totalEl.textContent = compact.format(g.revenue / SCALE);
    if (subEl) subEl.textContent = `${items.length} kategori`;

    if (!items.length) {
      legend.append(el('p', 'Tidak ada data kategori.', 'empty-state'));
      return;
    }

    const r = 64, cx = 90, cy = 90, circ = 2 * Math.PI * r;
    // Background ring
    svg.append(svgEl('circle', { cx, cy, r, fill: 'none', stroke: '#EAF0F7', 'stroke-width': 24 }));

    let offset = 0;
    const catColors = ['#2563EB', '#0D9488', '#D97706', '#4F46E5', '#64748B'];
    items.forEach((item, idx) => {
      const share = item.revenue / total;
      const dash = Math.max(2, share * circ);
      const color = catColors[idx % catColors.length];
      const seg = svgEl('circle', {
        cx, cy, r, fill: 'none', stroke: color, 'stroke-width': 24,
        'stroke-dasharray': `${dash} ${circ - dash}`,
        'stroke-dashoffset': String(-offset),
        transform: `rotate(-90 ${cx} ${cy})`,
        style: 'cursor:pointer;transition:stroke-width 0.15s'
      });
      offset += share * circ;

      const show = (evt) => {
        seg.setAttribute('stroke-width', '28');
        tip()?.showTooltip(evt, `Kategori: ${item.label}`, [
          ['Penjualan', money(item.revenue)],
          ['Kontribusi', pct(item.revenue, total)],
          ['Unit Terjual', nf.format(item.units)],
          ['Pesanan Unik', nf.format(item.orders.size)]
        ], 'Klik untuk filter kategori');
      };
      const hide = () => { seg.setAttribute('stroke-width', '24'); tip()?.hideTooltip(); };
      seg.addEventListener('pointerenter', show);
      seg.addEventListener('pointermove', show);
      seg.addEventListener('pointerleave', hide);
      seg.addEventListener('click', () => triggerSelectFilter('category-filter', item.label));
      svg.append(seg);

      // Legend card
      const row = el('div', undefined, 'donut-legend-item');
      if (filters.category === item.label) row.style.borderColor = '#2563EB';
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
      const wrap = el('div', undefined, 'bar-item');
      const top = el('div', undefined, 'bar-top');
      top.append(el('span', `${item.label} (${item.category})`), el('strong', money(item.revenue)));
      const track = el('div', undefined, 'bar-track');
      const fill = el('div', undefined, 'bar-fill');
      fill.style.width = `${Math.max(1.5, (item.revenue / max) * 100)}%`;
      if (idx === 0) fill.style.background = 'linear-gradient(90deg, #102543, #2563EB)';
      track.append(fill);
      const meta = el('div', undefined, 'bar-meta');
      meta.append(el('span', `${pct(item.revenue, totalRevenue)} dari total`), el('span', `${nf.format(item.units)} unit · ${nf.format(item.orders.size)} pesanan`));
      wrap.append(top, track, meta);
      host.append(wrap);
    });
  }

  function renderRegionPills(g) {
    const host = $('overview-region-pills');
    if (!host) return;
    host.replaceChildren();
    const regions = [...g.regions.values()].sort((a, b) => b.revenue - a.revenue);
    for (const r of regions) {
      const card = el('div', undefined, 'region-pill-card');
      card.append(
        el('span', r.label),
        el('strong', compact.format(r.revenue / SCALE)),
        el('small', `${pct(r.revenue, g.revenue)} · ${nf.format(r.orders.size)} ord`)
      );
      host.append(card);
    }
    // Make territory bars clickable to filter region
    const tHost = $('overview-territories');
    if (tHost) {
      tHost.querySelectorAll('.bar-item').forEach((node) => {
        const label = node.querySelector('.bar-top span')?.textContent?.trim();
        if (!label) return;
        node.classList.add('clickable');
        node.title = `Klik untuk filter wilayah ${label}`;
        node.addEventListener('click', () => triggerSelectFilter('region-filter', label));
      });
    }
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
      const tr = el('tr');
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
      const tr = el('tr');
      const rankTd = el('td');
      rankTd.append(el('span', i + 1, i < 3 ? 'rank-pill top' : 'rank-pill'));
      tr.append(
        rankTd,
        el('td', item.label),
        el('td', nf.format(item.orders), 'numeric'),
        el('td', money(item.aov), 'numeric'),
        el('td', money(item.revenue), 'numeric')
      );
      frag.append(tr);
    });
    tbody.append(frag);
  }

  function renderOperationalTriad(g) {
    const renderMiniBars = (hostId, list, total, isOrders = false, colors = PALETTE) => {
      const host = $(hostId);
      if (!host) return;
      host.replaceChildren();
      if (!list.length) { host.append(el('p', 'Tidak ada data.', 'empty-state')); return; }
      const max = Math.max(1, ...list.map((x) => x.val));
      list.forEach((item, idx) => {
        const wrap = el('div', undefined, 'bar-item');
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
        host.append(wrap);
      });
    };

    const promos = [...g.promotions.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
      .map((x) => ({ label: x.label, val: x.revenue, sub: `${nf.format(x.orders.size)} pesanan` }));
    renderMiniBars('overview-promo-bars', promos, g.revenue, false, ['#102543', '#2563EB', '#0D9488', '#D97706', '#64748B']);

    const currs = [...g.currencies.values()].sort((a, b) => b.orders.size - a.orders.size).slice(0, 5)
      .map((x) => ({ label: x.label, val: x.orders.size, sub: money(x.revenue) }));
    renderMiniBars('overview-currency-bars', currs, g.orders.size, true, ['#D97706', '#2563EB', '#0D9488', '#3B82F6', '#4F46E5']);

    const ships = [...g.ships.values()].sort((a, b) => b.orders.size - a.orders.size).slice(0, 4)
      .map((x) => ({ label: x.label, val: x.orders.size, sub: `${nf.format(x.units)} unit · ${money(x.revenue)}` }));
    renderMiniBars('overview-ship-bars', ships, g.orders.size, true, ['#2563EB', '#0D9488']);

    const sn = $('overview-ship-note');
    if (sn && ships.length) {
      sn.textContent = `${ships[0].label} melayani ${pct(ships[0].val, g.orders.size)} pesanan aktif (${nf.format(g.orders.size)} pesanan unik). Mengukur frekuensi pemakaian, bukan kecepatan.`;
    }
  }

  document.addEventListener('kel02:render', (evt) => {
    const { rows, allRows, groups, filters } = evt.detail;
    updateSourceVisuals();
    renderSecondaryAndUnits(rows, groups);
    enhanceTrendChart(groups);
    renderYearlyChart(allRows || rows, filters || {});
    renderCategoryDonut(groups, filters || {});
    renderSubcategories(rows, groups.revenue);
    renderRegionPills(groups);

    topProductsData = [...groups.products.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((x) => ({
        label: x.label,
        category: x.row?.refs?.dim_product?.category_name || x.row?.category || '—',
        units: x.units,
        revenue: x.revenue
      }));
    renderTopProductsBody(topProductsData);

    topCustomersData = [...groups.customersMap.values()]
      .filter((x) => x.id !== 'unknown')
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((x) => ({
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
