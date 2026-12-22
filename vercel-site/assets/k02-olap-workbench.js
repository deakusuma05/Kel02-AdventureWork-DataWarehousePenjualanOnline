/* Kelompok 02 — OLAP View Workbench matching Kubela JPivot Layout (Image 4)
   Operates directly on all 60,398 anonymized fact rows of OnlineSalesCube (reconciled 100% with Mondrian MDX).
   Wires ALL 17 JPivot Toolbar Controls:
   1. Cube Navigator  2. MDX Editor  3. Sort Config  4. Level Style  5. Hide Spans
   6. Show Properties 7. Non Empty   8. Swap Axes    9. Drill Member 10. Drill Position
   11. Drill Replace  12. Drill Through 13. Show Chart 14. Chart Config
   15. Print Config   16. Export PDF/Print 17. Export Excel (.xls) */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const $ = (id) => document.getElementById(id);
  const SCALE = 10000;
  const nf = new Intl.NumberFormat('id-ID');
  const dec2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dec1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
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
    product: {
      name: '[Produk]',
      allMember: '[Produk].[Semua Produk]',
      short: 'Produk',
      allLabel: 'Semua Produk',
      levels: [
        { label: 'Kategori', mdx: '[Produk].[Kategori]', get: (r) => r.category },
        { label: 'Subkategori', mdx: '[Produk].[Subkategori]', get: (r) => r.subcategory },
        { label: 'Produk', mdx: '[Produk].[Produk]', get: (r) => r.product }
      ]
    },
    time: {
      name: '[Waktu]',
      allMember: '[Waktu].[Semua Waktu]',
      short: 'Waktu',
      allLabel: 'Semua Waktu',
      levels: [
        { label: 'Tahun', mdx: '[Waktu].[Tahun]', get: (r) => r.year },
        { label: 'Semester', mdx: '[Waktu].[Semester]', get: (r) => `${r.year} · S${r.semester}` },
        { label: 'Kuartal', mdx: '[Waktu].[Kuartal]', get: (r) => `${r.year} · Q${r.kuartal}` },
        { label: 'Bulan', mdx: '[Waktu].[Bulan]', get: (r) => r.month }
      ]
    },
    geo: {
      name: '[Wilayah]',
      allMember: '[Wilayah].[Semua Wilayah]',
      short: 'Wilayah',
      allLabel: 'Semua Wilayah',
      levels: [
        { label: 'Grup Regional', mdx: '[Wilayah].[Grup Wilayah]', get: (r) => r.regionGroup },
        { label: 'Negara', mdx: '[Wilayah].[Negara]', get: (r) => r.country },
        { label: 'Wilayah', mdx: '[Wilayah].[Wilayah]', get: (r) => r.territory }
      ]
    },
    customer: {
      name: '[Pelanggan]',
      allMember: '[Pelanggan].[Semua Pelanggan]',
      short: 'Pelanggan',
      allLabel: 'Semua Pelanggan',
      levels: [
        { label: 'Tipe Pelanggan', mdx: '[Pelanggan].[Tipe Pelanggan]', get: (r) => r.customerType },
        { label: 'Pelanggan Anonim', mdx: '[Pelanggan].[Pelanggan]', get: (r) => r.customerLabel }
      ]
    },
    promo: {
      name: '[Promosi]',
      allMember: '[Promosi].[Semua Promosi]',
      short: 'Promosi',
      allLabel: 'Semua Promosi',
      levels: [
        { label: 'Kategori Promosi', mdx: '[Promosi].[Kategori Promosi]', get: (r) => r.promoCategory },
        { label: 'Tipe Promosi', mdx: '[Promosi].[Tipe Promosi]', get: (r) => r.promoType },
        { label: 'Penawaran', mdx: '[Promosi].[Penawaran]', get: (r) => r.promoDesc }
      ]
    },
    currency: {
      name: '[Mata Uang]',
      allMember: '[Mata Uang].[Semua Mata Uang]',
      short: 'Mata Uang',
      allLabel: 'Semua Mata Uang',
      levels: [
        { label: 'Mata Uang Asal', mdx: '[Mata Uang].[Mata Uang Asal]', get: (r) => r.fromCurrency },
        { label: 'Mata Uang Tujuan', mdx: '[Mata Uang].[Mata Uang Tujuan]', get: (r) => r.currencyCode },
        { label: 'ID Kurs', mdx: '[Mata Uang].[ID Kurs]', get: (r) => r.rateStatus }
      ]
    },
    ship: {
      name: '[Metode Kirim]',
      allMember: '[Metode Kirim].[Semua Metode Kirim]',
      short: 'Metode Kirim',
      allLabel: 'Semua Metode',
      levels: [
        { label: 'Metode Kirim', mdx: '[Metode Kirim].[Metode Pengiriman]', get: (r) => r.shipMethod }
      ]
    }
  };

  const COL_DIMS = {
    '': { label: 'Measures', allLabel: 'Semua', mdx: null, get: null, childGet: null },
    year: { label: 'Waktu', allLabel: 'Semua Waktu', mdx: '[Waktu].[Tahun].Members', get: (r) => r.year, childGet: (r) => `${r.year}-Q${r.kuartal}` },
    category: { label: 'Produk', allLabel: 'Semua Kategori', mdx: '[Produk].[Kategori].Members', get: (r) => r.category, childGet: (r) => r.subcategory },
    regionGroup: { label: 'Wilayah', allLabel: 'Semua Wilayah', mdx: '[Wilayah].[Grup Wilayah].Members', get: (r) => r.regionGroup, childGet: (r) => r.territory },
    rateStatus: { label: 'Status Kurs', allLabel: 'Semua Mata Uang', mdx: '[Mata Uang].[ID Kurs]', get: (r) => r.rateStatus, childGet: (r) => r.currencyCode }
  };

  const MEASURES = [
    { key: 'sales', label: 'Nilai Penjualan', mdx: '[Measures].[Sales Amount]', fmt: (a) => money(a.sales), val: (a) => a.sales },
    { key: 'orders', label: 'Pesanan Unik', mdx: '[Measures].[Distinct Orders]', fmt: (a) => nf.format(a.orders.size), val: (a) => a.orders.size },
    { key: 'units', label: 'Unit Terjual', mdx: '[Measures].[Order Quantity]', fmt: (a) => nf.format(a.units), val: (a) => a.units },
    { key: 'details', label: 'Detail Transaksi', mdx: '[Measures].[Total Rows]', fmt: (a) => nf.format(a.details), val: (a) => a.details },
    { key: 'aov', label: 'AOV (Calc)', mdx: '[Measures].[Average Order Value]', fmt: (a) => money(a.orders.size ? a.sales / a.orders.size : 0), val: (a) => (a.orders.size ? a.sales / a.orders.size : 0) },
    { key: 'rpu', label: 'Rev/Unit (Calc)', mdx: '[Measures].[Average Unit Price]', fmt: (a) => money(a.units ? a.sales / a.units : 0), val: (a) => (a.units ? a.sales / a.units : 0) },
    { key: 'estPromo', label: 'Est. Promo', mdx: '[Measures].[Estimated Promo Discount]', fmt: (a) => money(a.estPromo), val: (a) => a.estPromo }
  ];

  const PRESETS = {
    mondrian: {
      title: 'Penjualan Online AdventureWorks',
      desc: 'Nilai penjualan online dan jumlah pesanan unik per kategori produk dan per tahun pada OnlineSalesCube.',
      pb: null, rowDim: 'product', colDim: 'year', levelDepth: null,
      measures: ['sales', 'orders'], limit: 50, sortMode: 'desc'
    },
    'kel02-00_query': {
      title: 'Q0 — Baseline Seluruh Measure Cube',
      desc: 'Ringkasan seluruh measure utama (Penjualan, Pesanan Unik, Unit, Detail, AOV, Rev/Unit) lintas tahun.',
      pb: null, rowDim: 'time', colDim: '', levelDepth: null,
      measures: ['sales', 'orders', 'units', 'details', 'aov', 'rpu'], limit: 50, sortMode: 'label'
    },
    'kel02-01_query': {
      title: 'PB-01 — Tren Penjualan Bulanan & Tahunan',
      desc: 'Perkembangan nilai penjualan online, pesanan unik, dan unit terjual per periode kalender.',
      pb: 'PB-01', rowDim: 'time', colDim: '', levelDepth: 2,
      measures: ['sales', 'orders', 'units', 'aov'], limit: 60, sortMode: 'label'
    },
    'kel02-02_query': {
      title: 'PB-02 — Produk & Subkategori Terlaris',
      desc: 'Kontribusi penjualan dan volume unit per kategori, subkategori, dan produk.',
      pb: 'PB-02', rowDim: 'product', colDim: 'year', levelDepth: 1,
      measures: ['sales', 'units'], limit: 25, sortMode: 'desc'
    },
    'kel02-03_query': {
      title: 'PB-03 — Pelanggan Aktif & Top Kontributor',
      desc: 'Rekapitulasi nilai penjualan dan AOV pelanggan anonim (non-PII).',
      pb: 'PB-03', rowDim: 'customer', colDim: '', levelDepth: 1,
      measures: ['sales', 'orders', 'aov', 'units'], limit: 20, sortMode: 'desc'
    },
    'kel02-04_query': {
      title: 'PB-04 — Distribusi Wilayah Geografis',
      desc: 'Perbandingan performa penjualan lintas grup regional, negara, dan wilayah penjualan.',
      pb: 'PB-04', rowDim: 'geo', colDim: 'year', levelDepth: null,
      measures: ['sales', 'orders'], limit: 25, sortMode: 'desc'
    },
    'kel02-05_query': {
      title: 'PB-05 — Kontribusi Program Promosi',
      desc: 'Nilai penjualan berlabel promosi dan estimasi diskon indikatif per penawaran.',
      pb: 'PB-05', rowDim: 'promo', colDim: '', levelDepth: 1,
      measures: ['sales', 'orders', 'details', 'estPromo'], limit: 25, sortMode: 'desc'
    },
    'kel02-06_query': {
      title: 'PB-06 — Status Referensi Kurs & Mata Uang',
      desc: 'Distribusi transaksi berdasarkan keberadaan referensi kurs (CurrencyRateID vs Key -1).',
      pb: 'PB-06', rowDim: 'currency', colDim: '', levelDepth: 1,
      measures: ['orders', 'details', 'sales'], limit: 25, sortMode: 'desc'
    },
    'kel02-07_query': {
      title: 'PB-07 — Frekuensi Metode Pengiriman',
      desc: 'Volume pesanan, unit, dan nilai penjualan menurut metode pengiriman.',
      pb: 'PB-07', rowDim: 'ship', colDim: 'year', levelDepth: null,
      measures: ['orders', 'sales'], limit: 25, sortMode: 'desc'
    }
  };

  const state = {
    preset: 'mondrian',
    rowDim: 'product',
    colDim: 'year',
    sliceYear: '',
    sliceCat: '',
    sliceRegion: '',
    activeMeasures: new Set(['sales', 'orders']),
    rootExpanded: true,
    colRootExpanded: true,
    expanded: new Set(),
    expandedCols: new Set(),
    flatDepth: null,
    levelStyleFlat: false,
    hideSpans: false,
    showProperties: false,
    nonEmpty: true,
    sortMode: 'desc',
    drillThroughEnabled: true,
    showChart: false,
    chartHorizontal: false,
    printCompact: false,
    showCubeDrawer: false,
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

  function newAgg() { return { sales: 0, units: 0, details: 0, estPromo: 0, orders: new Set() }; }
  function addAgg(a, r) { a.sales += r.sales; a.units += r.qty; a.details += 1; a.estPromo += r.estPromo; a.orders.add(r.orderId); }
  function filteredRows() {
    return state.rows.filter((r) =>
      (!state.sliceYear || r.year === state.sliceYear) &&
      (!state.sliceCat || r.category === state.sliceCat) &&
      (!state.sliceRegion || r.territory === state.sliceRegion)
    );
  }

  function openDrillThrough(label, rows) {
    if (!state.drillThroughEnabled) return;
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
    ['Order ID', 'Tanggal', 'Produk', 'Wilayah', 'Pelanggan Anonim', 'Qty', 'Penjualan'].forEach((h, i) => trh.append(el('th', i >= 5 ? 'right' : '', h)));
    thead.append(trh);
    const tbody = el('tbody');
    rows.slice(0, 100).forEach((r) => {
      const tr = el('tr', 'order-clickable');
      [String(r.orderId), r.date, r.product, r.territory, r.customerLabel, nf.format(r.qty), money(r.sales)].forEach((v, i) => tr.append(el('td', i >= 5 ? 'numeric' : '', v)));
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
      ? `CrossJoin({${COL_DIMS[state.colDim].mdx}}, {${ms.join(', ')}})`
      : `{${ms.join(', ')}}`;
    const rowExpr = `${state.nonEmpty ? 'NON EMPTY ' : ''}Hierarchize(Union({${dim.allMember}}, ${dim.levels[depth].mdx}.Members))`;
    const slicers = [];
    if (state.sliceYear) slicers.push(`[Waktu].[${state.sliceYear}]`);
    if (state.sliceCat) slicers.push(`[Produk].[${state.sliceCat}]`);
    if (state.sliceRegion) slicers.push(`[Wilayah].[${state.sliceRegion}]`);
    const whereClause = slicers.length ? `\nWHERE (${slicers.join(', ')})` : '';
    return `SELECT\n  ${colMdx} ON COLUMNS,\n  ${rowExpr} ON ROWS\nFROM [OnlineSalesCube]${whereClause}`;
  }

  function buildGeneratedSql() {
    const presetObj = PRESETS[state.preset];
    if (presetObj?.pb) {
      const item = K02.pb?.list?.find((x) => x.id === presetObj.pb);
      if (item?.sql) return item.sql;
    }
    return `-- Query SQL pembanding OnlineSalesCube (READ-ONLY)
-- Target eksekusi: adventureworks_dw_fp_final (label publik: adventureworks_dw)
USE adventureworks_dw_fp_final;
SELECT p.category_name, d.tahun,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
       SUM(f.order_qty) AS order_quantity
FROM fact_online_sales f
JOIN dim_date d ON d.tanggal_key = f.tanggal_key
JOIN dim_product p ON p.product_key = f.product_key
GROUP BY p.category_name, d.tahun
ORDER BY sales_amount DESC, d.tahun;`;
  }

  function renderSlicerBar(rows, grandAgg) {
    const host = $('wb-slicer-bar');
    if (!host) return;
    host.replaceChildren();
    const chips = [];
    if (state.sliceYear) chips.push({ label: `Tahun: ${state.sliceYear}`, clear: () => { state.sliceYear = ''; $('wb-slice-year').value = ''; renderPivot(); } });
    if (state.sliceCat) chips.push({ label: `Kategori: ${state.sliceCat}`, clear: () => { state.sliceCat = ''; $('wb-slice-cat').value = ''; renderPivot(); } });
    if (state.sliceRegion) chips.push({ label: `Wilayah: ${state.sliceRegion}`, clear: () => { state.sliceRegion = ''; $('wb-slice-region').value = ''; renderPivot(); } });

    if (!chips.length) {
      host.append(el('span', null, `Semua data OnlineSalesCube (${nf.format(rows.length)} baris fakta · ${nf.format(grandAgg.orders.size)} pesanan unik)`));
      host.style.color = '#5C728F';
      return;
    }
    host.style.color = '';
    for (const c of chips) {
      const chip = el('span', 'jp-slicer-chip');
      chip.append(document.createTextNode(c.label));
      const x = el('button', null, '×');
      x.type = 'button';
      x.title = `Hapus filter ${c.label}`;
      x.addEventListener('click', c.clear);
      chip.append(x);
      host.append(chip);
    }
    host.append(el('span', null, `(${nf.format(rows.length)} fakta · ${nf.format(grandAgg.orders.size)} pesanan unik)`));
  }

  function renderChart(displayRows, primaryMeasure) {
    const card = $('wb-chart-card');
    const svg = $('wb-chart-svg');
    if (!card || !svg) return;
    card.hidden = !state.showChart;
    if (!state.showChart) return;
    svg.replaceChildren();
    const targetDepth = state.flatDepth !== null ? Math.min(state.flatDepth, DIMS[state.rowDim].levels.length - 1) : 0;
    const topRows = displayRows.filter((r) => r.depth === targetDepth).slice(0, 12);
    if (!topRows.length) {
      svg.append(svgEl('text', { x: 460, y: 130, 'text-anchor': 'middle', fill: '#64748B', 'font-size': 13 }, 'Tidak ada data untuk digambar.'));
      return;
    }
    const vals = topRows.map((r) => primaryMeasure.val(r.agg));
    const max = Math.max(1, ...vals);
    if (state.chartHorizontal) {
      const H = Math.max(220, 36 + topRows.length * 30);
      svg.setAttribute('viewBox', `0 0 920 ${H}`);
      topRows.forEach((row, idx) => {
        const y = 20 + idx * 30;
        const w = Math.max(4, (vals[idx] / max) * 580);
        const shortLbl = row.label.length > 22 ? `${row.label.slice(0, 21)}…` : row.label;
        svg.append(svgEl('text', { x: 180, y: y + 14, 'text-anchor': 'end', fill: '#102543', 'font-size': 11.5, 'font-weight': 700 }, shortLbl));
        const rect = svgEl('rect', { x: 192, y, width: w, height: 20, rx: 6, fill: idx === 0 ? '#102543' : '#2563EB', style: 'cursor:pointer' });
        rect.addEventListener('click', () => openDrillThrough(row.label, row.rows));
        svg.append(rect);
        svg.append(svgEl('text', { x: 200 + w, y: y + 14, fill: '#1E3250', 'font-size': 11, 'font-weight': 700 }, primaryMeasure.fmt(row.agg)));
      });
      return;
    }
    svg.setAttribute('viewBox', '0 0 920 260');
    const left = 64, right = 900, top = 24, bottom = 212;
    for (let i = 0; i <= 4; i++) {
      const y = bottom - ((bottom - top) * i) / 4;
      svg.append(svgEl('line', { x1: left, y1: y, x2: right, y2: y, stroke: '#E5EDF8', 'stroke-width': 1 }));
      const tickVal = ['sales', 'aov', 'rpu', 'estPromo'].includes(primaryMeasure.key)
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
      svg.append(svgEl('text', { x: cx, y: bottom + 18, 'text-anchor': 'middle', fill: '#102543', 'font-size': 10.5, 'font-weight': 700 }, shortLbl));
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
    const colParentSet = new Set();
    const colChildrenByParent = new Map();
    for (const r of rows) {
      addAgg(grandAgg, r);
      if (colDimDef.get) {
        const ck = colDimDef.get(r);
        colParentSet.add(ck);
        if (colDimDef.childGet) {
          if (!colChildrenByParent.has(ck)) colChildrenByParent.set(ck, new Set());
          colChildrenByParent.get(ck).add(colDimDef.childGet(r));
        }
      }
    }
    const sortedParents = [...colParentSet].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

    // Build column blocks (Image 4: "−Semua Waktu", "+2011", "+2012", "+2013", "+2014", plus expanded child columns!)
    const colBlocks = [];
    if (colDimDef.get) {
      colBlocks.push({
        key: '__ALL__', label: colDimDef.allLabel, isRoot: true, isChild: false,
        canDrill: sortedParents.length > 0, isExpanded: state.colRootExpanded,
        filterFn: () => true
      });
      if (state.colRootExpanded) {
        for (const ck of sortedParents) {
          const kids = colChildrenByParent.get(ck) ? [...colChildrenByParent.get(ck)].sort((a, b) => a.localeCompare(b, 'id', { numeric: true })) : [];
          const exp = state.expandedCols.has(ck);
          colBlocks.push({
            key: ck, label: ck, isRoot: false, isChild: false,
            canDrill: kids.length > 1, isExpanded: exp,
            filterFn: (r) => colDimDef.get(r) === ck
          });
          if (exp) {
            for (const kid of kids) {
              colBlocks.push({
                key: `${ck}::${kid}`, label: kid, isRoot: false, isChild: true,
                canDrill: false, isExpanded: false,
                filterFn: (r) => colDimDef.get(r) === ck && colDimDef.childGet(r) === kid
              });
            }
          }
        }
      }
    }

    // Build hierarchical rows
    const displayRows = [];
    const buildLevel = (subset, depth, prefixKey, parentLabel) => {
      const level = dim.levels[depth];
      const map = new Map();
      for (const r of subset) {
        const k = level.get(r);
        let entry = map.get(k);
        if (!entry) { entry = { label: k, parentLabel, pathKey: `${prefixKey}/${k}`, depth, agg: newAgg(), rows: [] }; map.set(k, entry); }
        addAgg(entry.agg, r);
        entry.rows.push(r);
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
          buildLevel(item.rows, depth + 1, item.pathKey, item.label);
        }
      }
    };

    if (state.flatDepth !== null) {
      buildLevel(rows, Math.min(state.flatDepth, dim.levels.length - 1), 'flat', '');
    } else if (state.rootExpanded) {
      buildLevel(rows, 0, 'root', '');
    }

    // Render Table Header (Exact Image-4 Multi-Level Nested Headers!)
    const thead = $('wb-pivot-head');
    const tbody = $('wb-pivot-body');
    const tbl = $('wb-pivot-table');
    thead.replaceChildren();
    tbody.replaceChildren();
    tbl.style.fontSize = state.printCompact ? '11.5px' : '12.5px';

    const exportHeaders = [dim.short];
    const propCols = state.showProperties ? ['Kontribusi %', 'Detail'] : [];

    if (colDimDef.get) {
      // Row 1: Top dimension title ("Waktu" / "Produk" / etc.)
      const r1 = el('tr');
      const corner1 = el('th');
      corner1.rowSpan = 3;
      if (state.showProperties) corner1.colSpan = 3;
      r1.append(corner1);
      const thTopDim = el('th', null, colDimDef.label);
      thTopDim.colSpan = colBlocks.length * activeMs.length;
      r1.append(thTopDim);
      thead.append(r1);

      // Row 2: Column members with +/- drill buttons ("−Semua Waktu", "+2011", "+2012", "+2013", "+2014")
      const r2 = el('tr');
      for (const blk of colBlocks) {
        const th = el('th');
        th.colSpan = activeMs.length;
        if (blk.canDrill) {
          const btn = el('button', 'olap-drill-btn', blk.isExpanded ? '−' : '+');
          btn.type = 'button';
          btn.title = blk.isExpanded ? `Roll-up ${blk.label}` : `Drill-down ${blk.label}`;
          btn.addEventListener('click', () => {
            if (blk.isRoot) state.colRootExpanded = !state.colRootExpanded;
            else if (state.expandedCols.has(blk.key)) state.expandedCols.delete(blk.key);
            else state.expandedCols.add(blk.key);
            renderPivot();
          });
          th.append(btn);
        }
        th.append(document.createTextNode(blk.label));
        r2.append(th);
      }
      thead.append(r2);

      // Row 3: "Measures" label above each column block
      const r3 = el('tr');
      for (const blk of colBlocks) {
        const th = el('th', null, 'Measures');
        th.colSpan = activeMs.length;
        th.style.fontWeight = '650';
        th.style.color = '#475569';
        r3.append(th);
      }
      thead.append(r3);

      // Row 4: Row dim name + individual Measure headers with dot indicator
      const r4 = el('tr');
      r4.append(el('th', null, dim.short));
      for (const pc of propCols) { r4.append(el('th', 'col-num', pc)); exportHeaders.push(pc); }
      for (const blk of colBlocks) {
        for (const m of activeMs) {
          const th = el('th', 'col-num');
          th.append(el('span', 'jp-col-sort-dot'), document.createTextNode(m.label));
          r4.append(th);
          exportHeaders.push(`${blk.label} · ${m.label}`);
        }
      }
      thead.append(r4);
    } else {
      const rH = el('tr');
      rH.append(el('th', null, `${dim.short} (${dim.levels.map((l) => l.label).join(' › ')})`));
      for (const pc of propCols) { rH.append(el('th', 'col-num', pc)); exportHeaders.push(pc); }
      for (const m of activeMs) {
        const th = el('th', 'col-num');
        th.append(el('span', 'jp-col-sort-dot'), document.createTextNode(m.label));
        rH.append(th);
        exportHeaders.push(m.label);
      }
      thead.append(rH);
    }

    const exportRows = [];
    const frag = document.createDocumentFragment();
    const grandPrimaryVal = primaryMeasure.val(grandAgg) || 1;

    const appendMetricCells = (tr, rowLabel, subsetRows, rowAgg, rowExport) => {
      if (state.showProperties) {
        const shareStr = `${dec1.format((primaryMeasure.val(rowAgg) / grandPrimaryVal) * 100)}%`;
        tr.append(el('td', 'numeric', shareStr), el('td', 'numeric', nf.format(rowAgg.details)));
        rowExport.push(shareStr, nf.format(rowAgg.details));
      }
      if (colDimDef.get) {
        for (const blk of colBlocks) {
          const cellRows = blk.isRoot ? subsetRows : subsetRows.filter(blk.filterFn);
          const cellAgg = blk.isRoot ? rowAgg : (() => { const a = newAgg(); cellRows.forEach((r) => addAgg(a, r)); return a; })();
          activeMs.forEach((m, mi) => {
            const td = el('td', 'numeric');
            if (cellAgg.details > 0) {
              const txt = m.fmt(cellAgg);
              if (mi === 0) {
                const arrow = el('span', `jp-trend-dot ${primaryMeasure.val(cellAgg) / grandPrimaryVal >= 0.15 ? 'up' : 'mid'}`, '↓');
                td.append(arrow);
              }
              const sp = el('span', 'olap-cell-drill', txt);
              sp.title = state.drillThroughEnabled ? 'Klik untuk Drill-Through baris fakta non-PII' : 'Aktifkan Drill Through di toolbar';
              sp.addEventListener('click', () => openDrillThrough(`${rowLabel} × ${blk.label}`, cellRows));
              td.append(sp);
              rowExport.push(txt);
            } else {
              td.textContent = '—';
              rowExport.push('0');
            }
            tr.append(td);
          });
        }
      } else {
        activeMs.forEach((m, mi) => {
          const td = el('td', 'numeric');
          const txt = m.fmt(rowAgg);
          if (mi === 0) td.append(el('span', 'jp-trend-dot up', '↓'));
          const sp = el('span', 'olap-cell-drill', txt);
          sp.title = state.drillThroughEnabled ? 'Klik untuk Drill-Through baris fakta non-PII' : 'Aktifkan Drill Through di toolbar';
          sp.addEventListener('click', () => openDrillThrough(rowLabel, subsetRows));
          td.append(sp);
          tr.append(td);
          rowExport.push(txt);
        });
      }
    };

    // Root Summary Row at Top ("−Semua Produk" — exact Image 4 structure!)
    if (state.flatDepth === null) {
      const trRoot = el('tr', 'jp-row-root');
      const tdRoot = el('td');
      const rootBtn = el('button', 'olap-drill-btn', state.rootExpanded ? '−' : '+');
      rootBtn.type = 'button';
      rootBtn.title = state.rootExpanded ? `Roll-up ${dim.allLabel}` : `Drill-down ${dim.allLabel}`;
      rootBtn.addEventListener('click', () => { state.rootExpanded = !state.rootExpanded; renderPivot(); });
      tdRoot.append(rootBtn, document.createTextNode(dim.allLabel));
      trRoot.append(tdRoot);
      const rootExport = [dim.allLabel];
      appendMetricCells(trRoot, dim.allLabel, rows, grandAgg, rootExport);
      exportRows.push(rootExport);
      frag.append(trRoot);
    }

    if (!displayRows.length && state.flatDepth !== null) {
      const tr = el('tr');
      const td = el('td', null, 'Tidak ada data yang cocok dengan slicer terpilih.');
      td.colSpan = exportHeaders.length;
      tr.append(td);
      frag.append(tr);
    } else {
      for (const item of displayRows) {
        const tr = el('tr');
        const tdLbl = el('td');
        const indentPx = state.flatDepth !== null || state.levelStyleFlat ? 12 : 24 + item.depth * 20;
        tdLbl.style.paddingLeft = `${indentPx}px`;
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
        const labelText = state.hideSpans && item.parentLabel ? `${item.parentLabel} › ${item.label}` : item.label;
        tdLbl.append(document.createTextNode(labelText));
        tr.append(tdLbl);

        const rowExport = [`${'  '.repeat(state.flatDepth === null ? item.depth + 1 : 0)}${labelText}`];
        appendMetricCells(tr, labelText, item.rows, item.agg, rowExport);
        exportRows.push(rowExport);
        frag.append(tr);
      }
    }

    tbody.append(frag);
    state.lastTable = { headers: exportHeaders, rows: exportRows };

    $('wb-row-count').textContent = nf.format(displayRows.length);
    $('wb-total-kpi').textContent = primaryMeasure.fmt(grandAgg);
    $('wb-total-sub').textContent = `${primaryMeasure.label} · ${nf.format(rows.length)} fakta`;
    $('wb-chart-title').textContent = `${primaryMeasure.label} menurut ${dim.name}`;
    renderSlicerBar(rows, grandAgg);

    $('wb-code-card').hidden = !state.showCode;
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
    state.flatDepth = p.levelDepth;
    state.rootExpanded = true;
    state.colRootExpanded = true;
    state.expanded.clear();
    state.expandedCols.clear();
    state.activeMeasures = new Set(p.measures);
    state.limit = p.limit;
    state.sortMode = p.sortMode;

    $('wb-row-dim').value = state.rowDim;
    $('wb-col-dim').value = state.colDim;
    $('wb-preset-heading').textContent = p.title;
    $('wb-preset-desc').textContent = p.desc;
    $('wb-topbar-title').textContent = p.title;

    document.querySelectorAll('[data-preset]').forEach((a) => a.classList.toggle('active', a.dataset.preset === key));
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

  function setModeText(msg) {
    const n = $('wb-mode-indicator');
    if (n) n.textContent = msg;
  }

  function wireControls() {
    const toggleBtn = (id, active) => {
      const b = $(id);
      if (!b) return;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    };

    // 1. Cube Navigator
    const toggleCube = () => {
      state.showCubeDrawer = !state.showCubeDrawer;
      $('wb-cube-drawer').hidden = !state.showCubeDrawer;
      toggleBtn('jp-cube', state.showCubeDrawer);
    };
    $('jp-cube').addEventListener('click', toggleCube);
    $('wb-cube-list-btn')?.addEventListener('click', toggleCube);
    $('wb-close-cube')?.addEventListener('click', toggleCube);

    // 2. MDX Editor
    $('jp-mdx').addEventListener('click', () => {
      state.showCode = !state.showCode;
      toggleBtn('jp-mdx', state.showCode);
      renderPivot();
    });

    // 3. Sort Config
    $('jp-sort').addEventListener('click', () => {
      const order = ['desc', 'asc', 'label'];
      state.sortMode = order[(order.indexOf(state.sortMode) + 1) % order.length];
      setModeText(`Urutan: ${state.sortMode === 'desc' ? 'Nilai ↓' : state.sortMode === 'asc' ? 'Nilai ↑' : 'Label A–Z'}`);
      renderPivot();
    });

    // 4. Level Style
    $('jp-level').addEventListener('click', () => {
      state.levelStyleFlat = !state.levelStyleFlat;
      toggleBtn('jp-level', state.levelStyleFlat);
      setModeText(state.levelStyleFlat ? 'Level Style: Datar' : 'Level Style: Hierarki Menjorok');
      renderPivot();
    });

    // 5. Hide Spans
    $('jp-spans').addEventListener('click', () => {
      state.hideSpans = !state.hideSpans;
      toggleBtn('jp-spans', state.hideSpans);
      setModeText(state.hideSpans ? 'Hide Spans: Label induk ditampilkan di setiap anak' : 'Hide Spans: Nonaktif');
      renderPivot();
    });

    // 6. Show Properties
    $('jp-props').addEventListener('click', () => {
      state.showProperties = !state.showProperties;
      toggleBtn('jp-props', state.showProperties);
      setModeText(state.showProperties ? 'Properti anggota (Kontribusi % & Detail) ditampilkan' : 'Properti anggota disembunyikan');
      renderPivot();
    });

    // 7. Non Empty
    $('jp-nonempty').addEventListener('click', () => {
      state.nonEmpty = !state.nonEmpty;
      toggleBtn('jp-nonempty', state.nonEmpty);
      renderPivot();
    });

    // 8. Swap Axes
    $('jp-swap').addEventListener('click', () => {
      const colToRow = { year: 'time', category: 'product', regionGroup: 'geo', rateStatus: 'currency' };
      const rowToCol = { time: 'year', product: 'category', geo: 'regionGroup', currency: 'rateStatus' };
      const nextRow = colToRow[state.colDim] || (state.rowDim === 'product' ? 'time' : 'product');
      const nextCol = rowToCol[state.rowDim] || '';
      state.rowDim = nextRow;
      state.colDim = nextCol;
      state.flatDepth = null;
      state.rootExpanded = true;
      state.colRootExpanded = true;
      state.expanded.clear();
      state.expandedCols.clear();
      $('wb-row-dim').value = state.rowDim;
      $('wb-col-dim').value = state.colDim;
      setModeText(`Swap Axes: Baris ${DIMS[state.rowDim].short} × Kolom ${COL_DIMS[state.colDim].label}`);
      renderPivot();
    });

    // 9. Drill Member
    $('jp-drill-member').addEventListener('click', () => {
      state.flatDepth = null;
      state.rootExpanded = true;
      toggleBtn('jp-drill-member', true);
      toggleBtn('jp-drill-pos', false);
      toggleBtn('jp-drill-replace', false);
      setModeText('Mode: Drill Member (klik + / − per anggota)');
      renderPivot();
    });

    // 10. Drill Position (Expand all L0 children)
    $('jp-drill-pos').addEventListener('click', () => {
      state.flatDepth = null;
      state.rootExpanded = true;
      const dim = DIMS[state.rowDim];
      const rows = filteredRows();
      new Set(rows.map((r) => dim.levels[0].get(r))).forEach((k) => state.expanded.add(`root/${k}`));
      toggleBtn('jp-drill-pos', true);
      toggleBtn('jp-drill-member', false);
      toggleBtn('jp-drill-replace', false);
      setModeText('Drill Position: Seluruh cabang tingkat 1 dibuka');
      renderPivot();
    });

    // 11. Drill Replace (Cycle depth)
    $('jp-drill-replace').addEventListener('click', () => {
      const maxD = DIMS[state.rowDim].levels.length - 1;
      state.flatDepth = state.flatDepth === null ? Math.min(1, maxD) : state.flatDepth < maxD ? state.flatDepth + 1 : null;
      toggleBtn('jp-drill-replace', state.flatDepth !== null);
      toggleBtn('jp-drill-member', state.flatDepth === null);
      toggleBtn('jp-drill-pos', false);
      setModeText(state.flatDepth !== null ? `Drill Replace: Level ${DIMS[state.rowDim].levels[state.flatDepth].label}` : 'Mode: Drill Member (Hierarki penuh)');
      renderPivot();
    });

    // 12. Drill Through
    $('jp-drill-thru').addEventListener('click', () => {
      state.drillThroughEnabled = !state.drillThroughEnabled;
      toggleBtn('jp-drill-thru', state.drillThroughEnabled);
      setModeText(state.drillThroughEnabled ? 'Drill-Through Aktif (klik angka sel mana pun)' : 'Drill-Through Nonaktif');
      renderPivot();
    });

    // 13. Show Chart
    $('jp-chart').addEventListener('click', () => {
      state.showChart = !state.showChart;
      toggleBtn('jp-chart', state.showChart);
      renderPivot();
    });

    // 14. Chart Config
    $('jp-chart-cfg').addEventListener('click', () => {
      state.showChart = true;
      state.chartHorizontal = !state.chartHorizontal;
      toggleBtn('jp-chart', true);
      toggleBtn('jp-chart-cfg', state.chartHorizontal);
      setModeText(state.chartHorizontal ? 'Grafik: Batang Horizontal' : 'Grafik: Batang Vertikal');
      renderPivot();
    });

    // 15. Print Config
    $('jp-print-cfg').addEventListener('click', () => {
      state.printCompact = !state.printCompact;
      toggleBtn('jp-print-cfg', state.printCompact);
      setModeText(state.printCompact ? 'Tata letak cetak: Ringkas' : 'Tata letak cetak: Standar');
      renderPivot();
    });

    // 16. Export PDF / Print
    $('jp-print-pdf').addEventListener('click', () => window.print());

    // 17. Export Excel
    $('jp-export-xls').addEventListener('click', exportExcel);
    $('wb-csv-btn')?.addEventListener('click', exportCsv);

    // Axis & Slicer Selects
    $('wb-row-dim').addEventListener('change', (e) => {
      state.rowDim = e.target.value; state.flatDepth = null; state.rootExpanded = true; state.expanded.clear(); renderPivot();
    });
    $('wb-col-dim').addEventListener('change', (e) => {
      state.colDim = e.target.value; state.colRootExpanded = true; state.expandedCols.clear(); renderPivot();
    });
    $('wb-slice-year').addEventListener('change', (e) => { state.sliceYear = e.target.value; renderPivot(); });
    $('wb-slice-cat').addEventListener('change', (e) => { state.sliceCat = e.target.value; renderPivot(); });
    $('wb-slice-region').addEventListener('change', (e) => { state.sliceRegion = e.target.value; renderPivot(); });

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

    $('wb-reset-btn').addEventListener('click', () => {
      state.sliceYear = ''; state.sliceCat = ''; state.sliceRegion = '';
      $('wb-slice-year').value = ''; $('wb-slice-cat').value = ''; $('wb-slice-region').value = '';
      applyPreset('mondrian', true);
    });

    document.querySelectorAll('[data-preset]').forEach((a) => {
      a.addEventListener('click', (e) => { e.preventDefault(); applyPreset(a.dataset.preset, true); });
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
      cats.forEach((v) => $('wb-slice-cat').add(new Option(`Kategori: ${v}`, v)));
      regs.forEach((v) => $('wb-slice-region').add(new Option(`Wilayah: ${v}`, v)));
      $('wb-skeleton').hidden = true;
      renderPivot();
      document.dispatchEvent(new CustomEvent('kel02:olap-ready'));
    } catch (err) {
      $('wb-skeleton').hidden = true;
      document.dispatchEvent(new CustomEvent('kel02:olap-ready'));
      $('wb-slicer-bar').textContent = `Gagal memuat data cube: ${err.message}`;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
