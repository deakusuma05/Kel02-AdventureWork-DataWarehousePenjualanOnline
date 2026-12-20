/* Kelompok 02 — Interactive Multidimensional OLAP Cube Workbench (Public Vercel Edition)
   Operates directly on all 60,398 anonymized fact rows of OnlineSalesCube (reconciled 100% with Mondrian MDX).
   Supports: 9 Official Query Presets (?query=mondrian | kel02-00_query..kel02-07_query),
   7 Conformed Dimensions with multi-level +/- Drill-Down & Roll-Up, Cross-Tab Columns, Swap Axes,
   Non-Empty toggle, Sort, 7 Measures + Calculated Members (AOV, Rev/Unit), Live MDX/SQL Code Viewer,
   Cell-Level Drill-Through (non-PII) + Order Detail Drawer, Synced SVG Chart, Excel (.xls), CSV, Print/PDF. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const $ = (id) => document.getElementById(id);
  const SCALE = 10000;
  const nf = new Intl.NumberFormat('id-ID');
  const dec2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
  const money = (s) => dec2.format((Number(s) || 0) / SCALE);
  const svgNS = 'http://www.w3.org/2000/svg';

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  };
  const svgEl = (tag, attrs = {}, text) => {
    const n = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text !== undefined) n.textContent = String(text);
    return n;
  };

  const DIMS = {
    time: {
      name: '[Tanggal.Kalender]',
      levels: [
        { label: 'Tahun', mdx: '[Tanggal.Kalender].[Tahun]', get: (r) => r.year },
        { label: 'Kuartal', mdx: '[Tanggal.Kalender].[Kuartal]', get: (r) => `${r.year} · Q${r.kuartal}` },
        { label: 'Bulan', mdx: '[Tanggal.Kalender].[Bulan]', get: (r) => r.month }
      ]
    },
    product: {
      name: '[Produk.Katalog]',
      levels: [
        { label: 'Kategori', mdx: '[Produk.Katalog].[Kategori]', get: (r) => r.category },
        { label: 'Subkategori', mdx: '[Produk.Katalog].[Subkategori]', get: (r) => r.subcategory },
        { label: 'Produk', mdx: '[Produk.Katalog].[Produk]', get: (r) => r.product }
      ]
    },
    geo: {
      name: '[Wilayah.Geografi]',
      levels: [
        { label: 'Grup Regional', mdx: '[Wilayah.Geografi].[Grup Regional]', get: (r) => r.regionGroup },
        { label: 'Negara', mdx: '[Wilayah.Geografi].[Negara]', get: (r) => r.country },
        { label: 'Wilayah', mdx: '[Wilayah.Geografi].[Wilayah]', get: (r) => r.territory }
      ]
    },
    customer: {
      name: '[Pelanggan.Profil]',
      levels: [
        { label: 'Tipe Pelanggan', mdx: '[Pelanggan.Profil].[Tipe]', get: (r) => r.customerType },
        { label: 'Pelanggan Anonim', mdx: '[Pelanggan.Profil].[Pelanggan]', get: (r) => r.customerLabel }
      ]
    },
    promo: {
      name: '[Promosi.Penawaran]',
      levels: [
        { label: 'Tipe Promosi', mdx: '[Promosi.Penawaran].[Tipe]', get: (r) => r.promoType },
        { label: 'Penawaran', mdx: '[Promosi.Penawaran].[Penawaran]', get: (r) => r.promoDesc }
      ]
    },
    currency: {
      name: '[Kurs.Referensi]',
      levels: [
        { label: 'Status Kurs', mdx: '[Kurs.Referensi].[Status Kurs]', get: (r) => r.rateStatus },
        { label: 'Kode Tujuan', mdx: '[Kurs.Referensi].[Kode Tujuan]', get: (r) => r.currencyCode }
      ]
    },
    ship: {
      name: '[Pengiriman.Layanan]',
      levels: [
        { label: 'Metode Kirim', mdx: '[Pengiriman.Layanan].[Metode]', get: (r) => r.shipMethod }
      ]
    }
  };

  const COL_DIMS = {
    '': { label: 'Measures', mdx: null, get: null },
    year: { label: 'Tahun', mdx: '[Tanggal.Kalender].[Tahun].Members', get: (r) => r.year },
    category: { label: 'Kategori', mdx: '[Produk.Katalog].[Kategori].Members', get: (r) => r.category },
    regionGroup: { label: 'Grup Regional', mdx: '[Wilayah.Geografi].[Grup Regional].Members', get: (r) => r.regionGroup },
    rateStatus: { label: 'Status Kurs', mdx: '[Kurs.Referensi].[Status Kurs].Members', get: (r) => r.rateStatus }
  };

  const MEASURES = [
    { key: 'sales', label: 'Sales Amount', mdx: '[Measures].[Sales Amount]', fmt: (a) => money(a.sales), val: (a) => a.sales },
    { key: 'orders', label: 'Distinct Orders', mdx: '[Measures].[Distinct Orders]', fmt: (a) => nf.format(a.orders.size), val: (a) => a.orders.size },
    { key: 'units', label: 'Order Quantity', mdx: '[Measures].[Order Quantity]', fmt: (a) => nf.format(a.units), val: (a) => a.units },
    { key: 'details', label: 'Detail Transaksi', mdx: '[Measures].[Detail Transaksi]', fmt: (a) => nf.format(a.details), val: (a) => a.details },
    { key: 'aov', label: 'AOV (Calc)', mdx: '[Measures].[Average Order Value]', fmt: (a) => money(a.orders.size ? a.sales / a.orders.size : 0), val: (a) => (a.orders.size ? a.sales / a.orders.size : 0) },
    { key: 'rpu', label: 'Rev/Unit (Calc)', mdx: '[Measures].[Revenue per Unit]', fmt: (a) => money(a.units ? a.sales / a.units : 0), val: (a) => (a.units ? a.sales / a.units : 0) },
    { key: 'estPromo', label: 'Est. Promo Discount', mdx: '[Measures].[Estimated Promo Discount]', fmt: (a) => money(a.estPromo), val: (a) => a.estPromo }
  ];

  const PRESETS = {
    mondrian: { title: 'Default Pivot — Kalender × Kategori', pb: null, rowDim: 'time', colDim: 'category', levelDepth: 0, measures: ['sales', 'orders', 'units'], limit: 50, sortMode: 'label' },
    'kel02-00_query': { title: 'Q0 — Baseline Seluruh Measure Cube', pb: null, rowDim: 'time', colDim: '', levelDepth: 0, measures: ['sales', 'orders', 'units', 'details', 'aov', 'rpu'], limit: 50, sortMode: 'label' },
    'kel02-01_query': { title: 'PB-01 (Q1) — Tren Penjualan Bulanan', pb: 'PB-01', rowDim: 'time', colDim: '', levelDepth: 2, measures: ['sales', 'orders', 'units', 'aov'], limit: 60, sortMode: 'label' },
    'kel02-02_query': { title: 'PB-02 (Q2) — Top Produk & Kategori', pb: 'PB-02', rowDim: 'product', colDim: '', levelDepth: 2, measures: ['sales', 'units', 'orders', 'rpu'], limit: 15, sortMode: 'desc' },
    'kel02-03_query': { title: 'PB-03 (Q4) — Top Pelanggan Anonim', pb: 'PB-03', rowDim: 'customer', colDim: '', levelDepth: 1, measures: ['sales', 'orders', 'aov', 'units'], limit: 15, sortMode: 'desc' },
    'kel02-04_query': { title: 'PB-04 (Q3) — Distribusi Geografis Wilayah', pb: 'PB-04', rowDim: 'geo', colDim: '', levelDepth: 2, measures: ['sales', 'orders', 'units', 'aov'], limit: 25, sortMode: 'desc' },
    'kel02-05_query': { title: 'PB-05 (Q5) — Kontribusi Program Promosi', pb: 'PB-05', rowDim: 'promo', colDim: '', levelDepth: 1, measures: ['sales', 'orders', 'details', 'estPromo'], limit: 25, sortMode: 'desc' },
    'kel02-06_query': { title: 'PB-06 (Q7) — Status Referensi Kurs & Mata Uang', pb: 'PB-06', rowDim: 'currency', colDim: '', levelDepth: 1, measures: ['orders', 'details', 'sales'], limit: 25, sortMode: 'desc' },
    'kel02-07_query': { title: 'PB-07 (Q6) — Frekuensi Metode Pengiriman', pb: 'PB-07', rowDim: 'ship', colDim: '', levelDepth: 0, measures: ['orders', 'units', 'details', 'sales'], limit: 25, sortMode: 'desc' }
  };

  const state = {
    preset: 'mondrian',
    rowDim: 'time',
    colDim: 'category',
    sliceYear: '',
    sliceCat: '',
    sliceRegion: '',
    activeMeasures: new Set(['sales', 'orders', 'units']),
    expanded: new Set(),
    flatDepth: null, // null = hierarchical drill; 0..2 = show specific level directly
    nonEmpty: true,
    sortMode: 'desc', // 'desc' | 'asc' | 'label'
    showChart: true,
    showCode: false,
    codeTab: 'mdx',
    limit: 50,
    rows: [],
    lastTable: { headers: [], rows: [] }
  };

  function unpackFacts(data) {
    const C = data.fact_columns;
    const ix = (n) => C.indexOf(n);
    const iO = ix('sales_order_id'), iT = ix('tanggal_key'), iP = ix('product_key'),
      iC = ix('customer_key'), iTe = ix('territory_key'), iPr = ix('promotion_key'),
      iCu = ix('currency_key'), iS = ix('ship_method_key'), iQ = ix('order_qty'),
      iL = ix('line_total_scaled'), iUP = ix('unit_price_scaled');
    const D = data.dimensions;
    return data.facts.map((r) => {
      const d = D.dim_tanggal[String(r[iT])] || {};
      const p = D.dim_product[String(r[iP])] || {};
      const c = D.dim_customer[String(r[iC])] || {};
      const t = D.dim_territory[String(r[iTe])] || {};
      const pr = D.dim_promotion[String(r[iPr])] || {};
      const cu = D.dim_currency[String(r[iCu])] || {};
      const sh = D.dim_ship_method[String(r[iS])] || {};
      const hasRate = Number(cu.currency_rate_id) > 0;
      return {
        orderId: r[iO],
        date: d.tanggal || '—',
        year: d.tahun != null ? String(d.tahun) : 'Unknown',
        kuartal: d.kuartal != null ? String(d.kuartal) : '?',
        month: d.tanggal ? String(d.tanggal).slice(0, 7) : 'Unknown',
        category: p.category_name || 'Unknown',
        subcategory: p.subcategory_name || 'Unknown',
        product: p.product_name || 'Unknown',
        regionGroup: t.territory_group || 'Unknown',
        country: t.country_code || 'Unknown',
        territory: t.territory_name || 'Unknown',
        customerType: c.customer_type || 'Individual',
        customerLabel: `${c.customer_name || 'Pelanggan Anonim'} (#${c.customer_id || 'Unknown'})`,
        promoType: pr.type || 'No Discount',
        promoDesc: pr.description || 'No Discount',
        promoPct: Number(pr.discount_pct) || 0,
        rateStatus: cu.rate_status || (hasRate ? 'Memiliki referensi kurs' : 'Tanpa referensi kurs'),
        currencyCode: hasRate ? (cu.to_currency_code || 'Kode tidak diketahui') : 'Unknown (-1)',
        shipMethod: sh.ship_method_name || 'Unknown',
        qty: r[iQ],
        unitPrice: r[iUP],
        sales: r[iL],
        estPromo: r[iL] * (Number(pr.discount_pct) || 0)
      };
    });
  }

  function newAgg() {
    return { sales: 0, units: 0, details: 0, estPromo: 0, orders: new Set(), sampleRows: [] };
  }
  function addAgg(a, r) {
    a.sales += r.sales;
    a.units += r.qty;
    a.details += 1;
    a.estPromo += r.estPromo;
    a.orders.add(r.orderId);
    if (a.sampleRows.length < 150) a.sampleRows.push(r);
  }

  function filteredRows() {
    return state.rows.filter((r) =>
      (!state.sliceYear || r.year === state.sliceYear) &&
      (!state.sliceCat || r.category === state.sliceCat) &&
      (!state.sliceRegion || r.territory === state.sliceRegion)
    );
  }

  function openDrillThrough(label, rows) {
    document.getElementById('k02-dt-backdrop')?.remove();
    const back = el('div', 'k02-modal-backdrop');
    back.id = 'k02-dt-backdrop';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');

    const modal = el('div', 'k02-modal');
    modal.style.maxWidth = '900px';
    const close = () => back.remove();

    const head = el('div', 'k02-modal-head');
    const hl = el('div');
    hl.append(el('span', 'section-index', 'OLAP DRILL-THROUGH · BARIS FAKTA NON-PII'), el('h3', null, `Rincian Sel: ${label}`));
    const closeBtn = el('button', 'btn btn-outline btn-sm', 'Tutup');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', close);
    head.append(hl, closeBtn);

    const body = el('div', 'k02-modal-body');
    const totalSales = rows.reduce((s, r) => s + r.sales, 0);
    const uniqOrd = new Set(rows.map((r) => r.orderId)).size;
    body.append(el('p', 'small-note', `Menampilkan ${Math.min(100, rows.length)} dari ${nf.format(rows.length)} baris fakta cocok (${nf.format(uniqOrd)} pesanan unik · total penjualan ${money(totalSales)}). Klik nomor pesanan untuk membuka laci detail.`));

    const scroller = el('div', 'table-scroller');
    const tbl = el('table');
    const thead = el('thead');
    const trh = el('tr');
    ['Order ID', 'Tanggal', 'Produk', 'Wilayah', 'Pelanggan Anonim', 'Qty', 'Penjualan'].forEach((h, i) => {
      trh.append(el('th', i >= 5 ? 'right' : '', h));
    });
    thead.append(trh);
    const tbody = el('tbody');
    rows.slice(0, 100).forEach((r) => {
      const tr = el('tr', 'order-clickable');
      [String(r.orderId), r.date, r.product, r.territory, r.customerLabel, nf.format(r.qty), money(r.sales)].forEach((v, i) => {
        tr.append(el('td', i >= 5 ? 'numeric' : '', v));
      });
      tr.addEventListener('click', () => {
        const orderItems = state.rows.filter((x) => x.orderId === r.orderId).map((x) => ({
          date: x.date, customerLabel: x.customerLabel, territory: x.territory, regionGroup: x.regionGroup,
          currency: x.currencyCode, shipMethod: x.shipMethod, product: x.product, category: x.category,
          qty: x.qty, unitPrice: x.unitPrice, lineTotal: x.sales, promo: x.promoDesc
        }));
        close();
        K02.shell?.openOrderDrawer?.(r.orderId, orderItems);
      });
      tbody.append(tr);
    });
    tbl.append(thead, tbody);
    scroller.append(tbl);
    body.append(scroller);

    modal.append(head, body);
    back.append(modal);
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    document.body.appendChild(back);
  }

  function buildGeneratedMdx() {
    const dim = DIMS[state.rowDim];
    const depth = state.flatDepth !== null ? Math.min(state.flatDepth, dim.levels.length - 1) : 0;
    const ms = MEASURES.filter((m) => state.activeMeasures.has(m.key)).map((m) => m.mdx);
    const colMdx = state.colDim
      ? `CrossJoin({${COL_DIMS[state.colDim].mdx}}, {${ms[0] || '[Measures].[Sales Amount]'}})`
      : `{${ms.join(', ')}}`;
    const rowExpr = `${state.nonEmpty ? 'NON EMPTY ' : ''}${dim.levels[depth].mdx}.Members`;
    const slicers = [];
    if (state.sliceYear) slicers.push(`[Tanggal.Kalender].[${state.sliceYear}]`);
    if (state.sliceCat) slicers.push(`[Produk.Katalog].[${state.sliceCat}]`);
    if (state.sliceRegion) slicers.push(`[Wilayah.Geografi].[${state.sliceRegion}]`);
    const whereClause = slicers.length ? `\nWHERE (${slicers.join(', ')})` : '';
    return `SELECT\n  ${colMdx} ON COLUMNS,\n  ${rowExpr} ON ROWS\nFROM [OnlineSalesCube]${whereClause}`;
  }

  function buildGeneratedSql() {
    const presetObj = PRESETS[state.preset];
    if (presetObj?.pb) {
      const item = K02.pb?.list?.find((x) => x.id === presetObj.pb);
      if (item?.sql) return item.sql;
    }
    return `-- Query SQL pembanding OnlineSalesCube (READ-ONLY)\nUSE adventureworks_dw_haura_bersih;\nSELECT d.tahun, p.category_name,\n       ROUND(SUM(f.line_total), 4) AS sales_amount,\n       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n       SUM(f.order_qty) AS order_quantity\nFROM v_online_sales_cube f\nJOIN dim_tanggal d ON d.tanggal_key = f.tanggal_key\nJOIN dim_product p ON p.product_key = f.product_key\nGROUP BY d.tahun, p.category_name\nORDER BY d.tahun, sales_amount DESC;`;
  }

  function renderChart(displayRows, primaryMeasure) {
    const card = $('wb-chart-card');
    const svg = $('wb-chart-svg');
    if (!card || !svg) return;
    card.hidden = !state.showChart;
    if (!state.showChart) return;
    svg.replaceChildren();
    const topRows = displayRows.filter((r) => r.depth === (state.flatDepth !== null ? Math.min(state.flatDepth, DIMS[state.rowDim].levels.length - 1) : 0)).slice(0, 12);
    if (!topRows.length) {
      svg.append(svgEl('text', { x: 460, y: 130, 'text-anchor': 'middle', fill: '#64748B', 'font-size': 13 }, 'Tidak ada data untuk digambar.'));
      return;
    }
    const W = 920, H = 260, left = 64, right = 900, top = 24, bottom = 212;
    const vals = topRows.map((r) => primaryMeasure.val(r.agg));
    const max = Math.max(1, ...vals);
    for (let i = 0; i <= 4; i++) {
      const y = bottom - ((bottom - top) * i) / 4;
      svg.append(svgEl('line', { x1: left, y1: y, x2: right, y2: y, stroke: '#E5EDF8', 'stroke-width': 1 }));
      const tickVal = primaryMeasure.key === 'sales' || primaryMeasure.key === 'aov' || primaryMeasure.key === 'rpu' || primaryMeasure.key === 'estPromo'
        ? compact.format((max * i) / 4 / SCALE) : compact.format((max * i) / 4);
      svg.append(svgEl('text', { x: left - 8, y: y + 4, 'text-anchor': 'end', fill: '#64748B', 'font-size': 10.5 }, tickVal));
    }
    const slot = (right - left) / topRows.length;
    const bw = Math.min(54, slot * 0.58);
    topRows.forEach((row, idx) => {
      const v = vals[idx];
      const cx = left + slot * idx + slot / 2;
      const bh = Math.max(3, (v / max) * (bottom - top));
      const rect = svgEl('rect', { x: cx - bw / 2, y: bottom - bh, width: bw, height: bh, rx: 6, fill: idx === 0 ? '#102543' : '#2563EB', style: 'cursor:pointer' });
      rect.addEventListener('pointerenter', (evt) => {
        rect.setAttribute('fill', '#1D4ED8');
        K02.shell?.showTooltip(evt, row.label, [
          [primaryMeasure.label, primaryMeasure.fmt(row.agg)],
          ['Pesanan Unik', nf.format(row.agg.orders.size)],
          ['Unit Terjual', nf.format(row.agg.units)]
        ], 'Klik batang untuk Drill-Through baris fakta');
      });
      rect.addEventListener('pointerleave', () => {
        rect.setAttribute('fill', idx === 0 ? '#102543' : '#2563EB');
        K02.shell?.hideTooltip();
      });
      rect.addEventListener('click', () => openDrillThrough(row.label, row.rows));
      svg.append(rect);
      const shortLbl = row.label.length > 13 ? `${row.label.slice(0, 12)}…` : row.label;
      svg.append(svgEl('text', { x: cx, y: bottom + 18, 'text-anchor': 'middle', fill: '#17253B', 'font-size': 10.5, 'font-weight': 650 }, shortLbl));
    });
  }

  function renderPivot() {
    const dim = DIMS[state.rowDim];
    const rows = filteredRows();
    const measures = MEASURES.filter((m) => state.activeMeasures.has(m.key));
    const activeMs = measures.length ? measures : [MEASURES[0]];
    const primaryMeasure = activeMs[0];
    const colDimDef = COL_DIMS[state.colDim] || COL_DIMS[''];

    const grandAgg = newAgg();
    const colKeysSet = new Set();
    for (const r of rows) {
      addAgg(grandAgg, r);
      if (colDimDef.get) colKeysSet.add(colDimDef.get(r));
    }
    const colKeys = [...colKeysSet].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

    // Build flat OR hierarchical rows
    const displayRows = [];
    const buildLevel = (subset, depth, prefixKey) => {
      const level = dim.levels[depth];
      const map = new Map();
      for (const r of subset) {
        const k = level.get(r);
        let entry = map.get(k);
        if (!entry) { entry = { label: k, pathKey: `${prefixKey}/${k}`, depth, agg: newAgg(), byCol: new Map(), rows: [] }; map.set(k, entry); }
        addAgg(entry.agg, r);
        entry.rows.push(r);
        if (colDimDef.get) {
          const ck = colDimDef.get(r);
          let ca = entry.byCol.get(ck);
          if (!ca) { ca = { agg: newAgg(), rows: [] }; entry.byCol.set(ck, ca); }
          addAgg(ca.agg, r);
          ca.rows.push(r);
        }
      }
      let list = [...map.values()];
      if (state.nonEmpty) list = list.filter((x) => x.agg.details > 0);
      list.sort((a, b) => {
        if (state.sortMode === 'label') return a.label.localeCompare(b.label, 'id', { numeric: true });
        const diff = primaryMeasure.val(b.agg) - primaryMeasure.val(a.agg);
        return state.sortMode === 'asc' ? -diff : diff;
      });
      list = list.slice(0, state.limit);
      for (const item of list) {
        displayRows.push(item);
        const canDrill = state.flatDepth === null && depth < dim.levels.length - 1;
        if (canDrill && state.expanded.has(item.pathKey)) {
          buildLevel(item.rows, depth + 1, item.pathKey);
        }
      }
    };

    if (state.flatDepth !== null) {
      const targetDepth = Math.min(state.flatDepth, dim.levels.length - 1);
      buildLevel(rows, targetDepth, 'flat');
    } else {
      buildLevel(rows, 0, 'root');
    }

    // Render Table Header
    const thead = $('wb-pivot-head');
    const tbody = $('wb-pivot-body');
    thead.replaceChildren();
    tbody.replaceChildren();

    const trH = el('tr');
    const rowHeaderTitle = state.flatDepth !== null
      ? `${dim.name} · ${dim.levels[Math.min(state.flatDepth, dim.levels.length - 1)].label}`
      : `${dim.name} (${dim.levels.map((l) => l.label).join(' › ')})`;
    trH.append(el('th', null, rowHeaderTitle));

    const exportHeaders = [rowHeaderTitle];
    if (colDimDef.get) {
      for (const ck of colKeys) {
        const hdr = `${ck} (${primaryMeasure.label})`;
        trH.append(el('th', 'right', hdr));
        exportHeaders.push(hdr);
      }
      trH.append(el('th', 'right', `Total (${primaryMeasure.label})`));
      exportHeaders.push(`Total (${primaryMeasure.label})`);
    } else {
      for (const m of activeMs) {
        trH.append(el('th', 'right', m.label));
        exportHeaders.push(m.label);
      }
    }
    thead.append(trH);

    const exportRows = [];
    if (!displayRows.length) {
      const tr = el('tr');
      const td = el('td', null, 'Tidak ada data yang cocok dengan slicer terpilih.');
      td.colSpan = exportHeaders.length;
      tr.append(td);
      tbody.append(tr);
    } else {
      const frag = document.createDocumentFragment();
      for (const item of displayRows) {
        const tr = el('tr');
        const tdLbl = el('td');
        const indent = state.flatDepth === null ? item.depth * 20 : 0;
        tdLbl.style.paddingLeft = `${12 + indent}px`;
        const canDrill = state.flatDepth === null && item.depth < dim.levels.length - 1;
        if (canDrill) {
          const isExp = state.expanded.has(item.pathKey);
          const btn = el('button', 'olap-drill-btn', isExp ? '−' : '+');
          btn.type = 'button';
          btn.title = isExp ? `Roll-up ${item.label}` : `Drill-down ${item.label}`;
          btn.addEventListener('click', () => {
            if (state.expanded.has(item.pathKey)) state.expanded.delete(item.pathKey);
            else state.expanded.add(item.pathKey);
            renderPivot();
          });
          tdLbl.append(btn);
        }
        tdLbl.append(document.createTextNode(item.label));
        tr.append(tdLbl);

        const rowExport = [ `${'  '.repeat(state.flatDepth === null ? item.depth : 0)}${item.label}` ];
        if (colDimDef.get) {
          for (const ck of colKeys) {
            const cell = item.byCol.get(ck);
            const td = el('td', 'numeric');
            if (cell) {
              const txt = primaryMeasure.fmt(cell.agg);
              const sp = el('span', 'olap-cell-drill', txt);
              sp.title = 'Klik untuk Drill-Through baris fakta';
              sp.addEventListener('click', () => openDrillThrough(`${item.label} × ${ck}`, cell.rows));
              td.append(sp);
              rowExport.push(txt);
            } else {
              td.textContent = '—';
              rowExport.push('0');
            }
            tr.append(td);
          }
          const tdTot = el('td', 'numeric');
          const totTxt = primaryMeasure.fmt(item.agg);
          const spT = el('span', 'olap-cell-drill', totTxt);
          spT.addEventListener('click', () => openDrillThrough(item.label, item.rows));
          tdTot.append(spT);
          tr.append(tdTot);
          rowExport.push(totTxt);
        } else {
          for (const m of activeMs) {
            const td = el('td', 'numeric');
            const txt = m.fmt(item.agg);
            const sp = el('span', 'olap-cell-drill', txt);
            sp.title = 'Klik untuk Drill-Through baris fakta';
            sp.addEventListener('click', () => openDrillThrough(item.label, item.rows));
            td.append(sp);
            tr.append(td);
            rowExport.push(txt);
          }
        }
        exportRows.push(rowExport);
        frag.append(tr);
      }

      // Grand Total Row
      const trTot = el('tr', 'olap-pivot-total');
      trTot.append(el('td', null, 'GRAND TOTAL (OnlineSalesCube)'));
      const totExport = ['GRAND TOTAL'];
      if (colDimDef.get) {
        const colTotals = new Map();
        for (const r of rows) {
          const ck = colDimDef.get(r);
          let a = colTotals.get(ck);
          if (!a) { a = newAgg(); colTotals.set(ck, a); }
          addAgg(a, r);
        }
        for (const ck of colKeys) {
          const v = colTotals.get(ck) ? primaryMeasure.fmt(colTotals.get(ck)) : '—';
          trTot.append(el('td', 'numeric', v));
          totExport.push(v);
        }
        const gv = primaryMeasure.fmt(grandAgg);
        trTot.append(el('td', 'numeric', gv));
        totExport.push(gv);
      } else {
        for (const m of activeMs) {
          const v = m.fmt(grandAgg);
          trTot.append(el('td', 'numeric', v));
          totExport.push(v);
        }
      }
      exportRows.push(totExport);
      frag.append(trTot);
      tbody.append(frag);
    }

    state.lastTable = { headers: exportHeaders, rows: exportRows };

    // Update KPIs, Slicer bar, Code panel, Chart
    $('wb-row-count').textContent = nf.format(displayRows.length);
    $('wb-total-kpi').textContent = primaryMeasure.fmt(grandAgg);
    $('wb-total-sub').textContent = `${primaryMeasure.label} · ${nf.format(rows.length)} fakta`;
    $('wb-chart-title').textContent = `${primaryMeasure.label} menurut ${dim.name}`;
    $('wb-slicer-bar').textContent = `Slicer Aktif: [Tahun: ${state.sliceYear || 'Semua'}] · [Kategori: ${state.sliceCat || 'Semua'}] · [Wilayah: ${state.sliceRegion || 'Semua'}] · ${nf.format(rows.length)} baris fakta · ${nf.format(grandAgg.orders.size)} pesanan unik`;

    const codeCard = $('wb-code-card');
    codeCard.hidden = !state.showCode;
    if (state.showCode) {
      $('wb-code-pre').textContent = state.codeTab === 'mdx' ? buildGeneratedMdx() : buildGeneratedSql();
    }
    renderChart(displayRows, primaryMeasure);
  }

  function applyPreset(presetKey, pushUrl = false) {
    const key = PRESETS[presetKey] ? presetKey : 'mondrian';
    const p = PRESETS[key];
    state.preset = key;
    state.rowDim = p.rowDim;
    state.colDim = p.colDim;
    state.flatDepth = key === 'mondrian' || key === 'kel02-00_query' ? null : p.levelDepth;
    state.expanded.clear();
    state.activeMeasures = new Set(p.measures);
    state.limit = p.limit;
    state.sortMode = p.sortMode;

    $('wb-row-dim').value = state.rowDim;
    $('wb-col-dim').value = state.colDim;
    $('wb-preset-heading').textContent = `OnlineSalesCube — ${p.title}`;
    $('wb-topbar-title').textContent = p.title;
    $('wb-sort-btn').textContent = state.sortMode === 'desc' ? 'Urut: Nilai ↓' : state.sortMode === 'asc' ? 'Urut: Nilai ↑' : 'Urut: Label A–Z';

    document.querySelectorAll('[data-preset]').forEach((a) => {
      a.classList.toggle('active', a.dataset.preset === key);
    });
    syncMeasureBar();
    if (pushUrl) {
      const u = new URL(location.href);
      u.searchParams.set('query', key);
      history.replaceState(null, '', u.toString());
    }
    if (state.rows.length) renderPivot();
  }

  function syncMeasureBar() {
    const bar = $('wb-measure-bar');
    if (!bar) return;
    bar.replaceChildren();
    bar.append(el('span', null, 'Measures aktif:'));
    for (const m of MEASURES) {
      const lbl = el('label', 'upgrade-legend-item');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.activeMeasures.has(m.key);
      cb.addEventListener('change', () => {
        if (cb.checked) state.activeMeasures.add(m.key);
        else if (state.activeMeasures.size > 1) state.activeMeasures.delete(m.key);
        else cb.checked = true;
        renderPivot();
      });
      lbl.append(cb, document.createTextNode(m.label));
      bar.append(lbl);
    }
  }

  function downloadFile(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function exportCsv() {
    const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const lines = [state.lastTable.headers.map(esc).join(',')];
    for (const r of state.lastTable.rows) lines.push(r.map(esc).join(','));
    downloadFile('\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8', `kel02-olap-${state.preset}.csv`);
  }

  function exportExcel() {
    const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const ths = state.lastTable.headers.map((h) => `<th style="background:#102543;color:#fff;padding:6px;border:1px solid #cbd5e1">${esc(h)}</th>`).join('');
    const trs = state.lastTable.rows.map((r) => `<tr>${r.map((c, i) => `<td style="padding:5px;border:1px solid #cbd5e1;text-align:${i > 0 ? 'right' : 'left'}">${esc(c)}</td>`).join('')}</tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><h3>AdventureWorks Online Sales — ${esc(PRESETS[state.preset].title)}</h3><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
    downloadFile(html, 'application/vnd.ms-excel;charset=utf-8', `kel02-olap-${state.preset}.xls`);
  }

  function wireControls() {
    $('wb-row-dim').addEventListener('change', (e) => {
      state.rowDim = e.target.value;
      state.flatDepth = null;
      state.expanded.clear();
      renderPivot();
    });
    $('wb-col-dim').addEventListener('change', (e) => { state.colDim = e.target.value; renderPivot(); });
    $('wb-slice-year').addEventListener('change', (e) => { state.sliceYear = e.target.value; renderPivot(); });
    $('wb-slice-cat').addEventListener('change', (e) => { state.sliceCat = e.target.value; renderPivot(); });
    $('wb-slice-region').addEventListener('change', (e) => { state.sliceRegion = e.target.value; renderPivot(); });

    $('wb-swap-btn').addEventListener('click', () => {
      const colToRow = { year: 'time', category: 'product', regionGroup: 'geo', rateStatus: 'currency' };
      const rowToCol = { time: 'year', product: 'category', geo: 'regionGroup', currency: 'rateStatus' };
      const nextRow = colToRow[state.colDim] || (state.rowDim === 'time' ? 'product' : 'time');
      const nextCol = rowToCol[state.rowDim] || '';
      state.rowDim = nextRow;
      state.colDim = nextCol;
      state.flatDepth = null;
      state.expanded.clear();
      $('wb-row-dim').value = state.rowDim;
      $('wb-col-dim').value = state.colDim;
      renderPivot();
    });

    $('wb-expand-btn').addEventListener('click', () => {
      state.flatDepth = null;
      const dim = DIMS[state.rowDim];
      const rows = filteredRows();
      const l0 = new Set(rows.map((r) => dim.levels[0].get(r)));
      l0.forEach((k) => state.expanded.add(`root/${k}`));
      renderPivot();
    });

    $('wb-collapse-btn').addEventListener('click', () => {
      state.flatDepth = null;
      state.expanded.clear();
      renderPivot();
    });

    $('wb-nonempty-btn').addEventListener('click', (e) => {
      state.nonEmpty = !state.nonEmpty;
      e.currentTarget.classList.toggle('active', state.nonEmpty);
      e.currentTarget.setAttribute('aria-pressed', String(state.nonEmpty));
      renderPivot();
    });

    $('wb-sort-btn').addEventListener('click', (e) => {
      const order = ['desc', 'asc', 'label'];
      state.sortMode = order[(order.indexOf(state.sortMode) + 1) % order.length];
      e.currentTarget.textContent = state.sortMode === 'desc' ? 'Urut: Nilai ↓' : state.sortMode === 'asc' ? 'Urut: Nilai ↑' : 'Urut: Label A–Z';
      renderPivot();
    });

    $('wb-chart-btn').addEventListener('click', (e) => {
      state.showChart = !state.showChart;
      e.currentTarget.classList.toggle('active', state.showChart);
      e.currentTarget.setAttribute('aria-pressed', String(state.showChart));
      renderPivot();
    });

    $('wb-mdx-btn').addEventListener('click', (e) => {
      state.showCode = !state.showCode;
      e.currentTarget.classList.toggle('active', state.showCode);
      e.currentTarget.setAttribute('aria-pressed', String(state.showCode));
      renderPivot();
    });

    $('wb-tab-mdx').addEventListener('click', () => {
      state.codeTab = 'mdx';
      $('wb-tab-mdx').classList.add('active'); $('wb-tab-sql').classList.remove('active');
      $('wb-code-pre').textContent = buildGeneratedMdx();
    });
    $('wb-tab-sql').addEventListener('click', () => {
      state.codeTab = 'sql';
      $('wb-tab-sql').classList.add('active'); $('wb-tab-mdx').classList.remove('active');
      $('wb-code-pre').textContent = buildGeneratedSql();
    });
    $('wb-copy-code').addEventListener('click', (e) => {
      navigator.clipboard?.writeText($('wb-code-pre').textContent || '').then(() => {
        e.currentTarget.textContent = 'Tersalin!';
        setTimeout(() => { e.currentTarget.textContent = 'Salin'; }, 1200);
      }).catch(() => {});
    });

    $('wb-excel-btn').addEventListener('click', exportExcel);
    $('wb-side-excel').addEventListener('click', exportExcel);
    $('wb-csv-btn').addEventListener('click', exportCsv);
    $('wb-print-btn').addEventListener('click', () => window.print());

    const doReset = () => {
      state.sliceYear = ''; state.sliceCat = ''; state.sliceRegion = '';
      $('wb-slice-year').value = ''; $('wb-slice-cat').value = ''; $('wb-slice-region').value = '';
      applyPreset('mondrian', true);
    };
    $('wb-reset-btn').addEventListener('click', doReset);
    $('wb-side-reset').addEventListener('click', doReset);

    document.querySelectorAll('[data-preset]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        applyPreset(a.dataset.preset, true);
      });
    });
  }

  async function init() {
    wireControls();
    const qParam = new URLSearchParams(location.search).get('query') || 'mondrian';
    applyPreset(qParam, false);
    try {
      const { data } = await K02.shell.loadWarehouseData();
      state.rows = unpackFacts(data);
      const cats = [...new Set(state.rows.map((r) => r.category))].sort();
      const regs = [...new Set(state.rows.map((r) => r.territory))].sort();
      cats.forEach((v) => $('wb-slice-cat').add(new Option(v, v)));
      regs.forEach((v) => $('wb-slice-region').add(new Option(v, v)));
      $('wb-skeleton').hidden = true;
      renderPivot();
    } catch (err) {
      $('wb-skeleton').hidden = true;
      $('wb-pivot-body').replaceChildren(el('tr', null, ''));
      $('wb-slicer-bar').textContent = `Gagal memuat data cube: ${err.message}`;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
