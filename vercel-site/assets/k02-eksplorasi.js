/* Kelompok 02 — Halaman /eksplorasi:
   1. Interactive Sankey Flow Studio (default: Kategori Produk -> Subkategori -> Wilayah Penjualan)
      - Filter tahun, filter kategori, pilihan preset alur, pilihan measure (revenue/units/details)
      - Hover tooltip pada node & pita aliran, klik node untuk highlight & kunci jalur
      - Tabel pendamping (sortable, searchable, paginated), Export CSV, tautan OLAP JPivot
      - Konservasi aliran terverifikasi (Stage 1 == Stage 2 == Stage 3, nol duplikasi join)
   2. Drill-Down Hierarki 7 Dimensi (PB-01..PB-07) */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const $ = (id) => document.getElementById(id);
  const root = $('explore-root');
  if (!root) return;

  const SCALE = 10000;
  const nf = new Intl.NumberFormat('id-ID');
  const mf = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (v) => mf.format((Number(v) || 0) / SCALE);
  const pct = (a, b) => (b ? `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format((100 * a) / b)}%` : '0%');
  const svgNS = 'http://www.w3.org/2000/svg';
  const tip = () => K02.shell;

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

  // --- Sankey Presets (all using valid DW surrogate-key dimension lookups, zero join duplication) ---
  const PRESETS = {
    cat_sub_terr: {
      title: 'Kategori Produk → Subkategori → Wilayah Penjualan',
      stages: ['Kategori Produk', 'Subkategori', 'Wilayah Penjualan'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-02_query',
      maxMidNodes: 9,
      extract: (r, D, ix) => [
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui',
        D.dim_product[String(r[ix.dim_product])]?.subcategory_name || 'Tidak diketahui',
        D.dim_territory[String(r[ix.dim_territory])]?.territory_name || 'Tidak diketahui'
      ]
    },
    year_cat_terr: {
      title: 'Tahun → Kategori Produk → Wilayah Penjualan',
      stages: ['Tahun', 'Kategori Produk', 'Wilayah Penjualan'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-01_query',
      maxMidNodes: 10,
      extract: (r, D, ix) => [
        String(D.dim_tanggal[String(r[ix.dim_tanggal])]?.tahun || 'Tidak diketahui'),
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui',
        D.dim_territory[String(r[ix.dim_territory])]?.territory_name || 'Tidak diketahui'
      ]
    },
    grp_country_cat: {
      title: 'Grup Wilayah → Negara → Kategori Produk',
      stages: ['Grup Wilayah', 'Negara', 'Kategori Produk'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-04_query',
      maxMidNodes: 12,
      extract: (r, D, ix) => [
        D.dim_territory[String(r[ix.dim_territory])]?.territory_group || 'Tidak diketahui',
        D.dim_territory[String(r[ix.dim_territory])]?.country_code || 'Tidak diketahui',
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui'
      ]
    },
    cat_sub_grp: {
      title: 'Kategori Produk → Subkategori → Grup Wilayah',
      stages: ['Kategori Produk', 'Subkategori', 'Grup Wilayah'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-04_query',
      maxMidNodes: 10,
      extract: (r, D, ix) => [
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui',
        D.dim_product[String(r[ix.dim_product])]?.subcategory_name || 'Tidak diketahui',
        D.dim_territory[String(r[ix.dim_territory])]?.territory_group || 'Tidak diketahui'
      ]
    },
    grp_cat_ship: {
      title: 'Grup Wilayah → Kategori Produk → Metode Pengiriman',
      stages: ['Grup Wilayah', 'Kategori Produk', 'Metode Pengiriman'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-07_query',
      maxMidNodes: 10,
      extract: (r, D, ix) => [
        D.dim_territory[String(r[ix.dim_territory])]?.territory_group || 'Tidak diketahui',
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui',
        D.dim_ship_method[String(r[ix.dim_ship_method])]?.ship_method_name || 'Tidak diketahui'
      ]
    },
    year_cat_grp: {
      title: 'Tahun → Kategori Produk → Grup Wilayah',
      stages: ['Tahun', 'Kategori Produk', 'Grup Wilayah'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-01_query',
      maxMidNodes: 10,
      extract: (r, D, ix) => [
        String(D.dim_tanggal[String(r[ix.dim_tanggal])]?.tahun || 'Tidak diketahui'),
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui',
        D.dim_territory[String(r[ix.dim_territory])]?.territory_group || 'Tidak diketahui'
      ]
    },
    cat_promo_curr: {
      title: 'Kategori Produk → Promosi → Status Referensi Kurs',
      stages: ['Kategori Produk', 'Tipe Promosi', 'Status Kurs'],
      colors: ['#1D4ED8', '#0D9488', '#D97706'],
      olapQuery: 'kel02-05_query',
      maxMidNodes: 8,
      extract: (r, D, ix) => [
        D.dim_product[String(r[ix.dim_product])]?.category_name || 'Tidak diketahui',
        D.dim_promotion[String(r[ix.dim_promotion])]?.type || 'Tidak diketahui',
        D.dim_currency[String(r[ix.dim_currency])]?.rate_status || 'Tidak diketahui'
      ]
    }
  };

  // --- 7 PB Hierarchies (preserved for PB-01..PB-07 contract) ---
  const HIERARCHIES = [
    { id: 'waktu', label: 'Waktu', pb: 'PB-01', dim: 'dim_tanggal', levels: [
      { name: 'Tahun', of: (t) => String(t.tahun) },
      { name: 'Bulan', of: (t) => `${t.nama_bulan} ${t.tahun}` }
    ] },
    { id: 'produk', label: 'Produk', pb: 'PB-02', dim: 'dim_product', levels: [
      { name: 'Kategori', of: (p) => p.category_name },
      { name: 'Subkategori', of: (p) => p.subcategory_name },
      { name: 'Produk', of: (p) => p.product_name, key: (p) => p.product_id }
    ] },
    { id: 'pelanggan', label: 'Pelanggan', pb: 'PB-03', dim: 'dim_customer', skipUnknown: true, levels: [
      { name: 'Tipe pelanggan', of: (c) => c.customer_type },
      { name: 'Pelanggan', of: (c) => c.customer_name }
    ] },
    { id: 'wilayah', label: 'Wilayah', pb: 'PB-04', dim: 'dim_territory', levels: [
      { name: 'Grup', of: (t) => t.territory_group },
      { name: 'Wilayah', of: (t) => t.territory_name }
    ] },
    { id: 'promosi', label: 'Promosi', pb: 'PB-05', dim: 'dim_promotion', levels: [
      { name: 'Kategori promosi', of: (p) => p.category },
      { name: 'Penawaran', of: (p) => p.description }
    ] },
    { id: 'kurs', label: 'Mata uang / kurs', pb: 'PB-06', dim: 'dim_currency', levels: [
      { name: 'Status kurs', of: (c) => c.rate_status },
      { name: 'Kode tujuan', of: (c) => c.to_currency_code }
    ] },
    { id: 'kirim', label: 'Metode pengiriman', pb: 'PB-07', dim: 'dim_ship_method', levels: [
      { name: 'Metode', of: (s) => s.ship_method_name }
    ] }
  ];

  const state = {
    data: null,
    indexes: {},
    studio: 'sankey',
    // Sankey state
    preset: 'cat_sub_terr',
    year: '',
    category: '',
    measure: 'revenue',
    detailMode: 'compact', // 'compact' | 'full'
    selectedNode: null, // { stage: 0|1|2, name: string }
    selectedLink: null, // { stage: 0|1, source: string, target: string }
    search: '',
    page: 1,
    pageSize: 15,
    sortKey: 'revenue',
    sortDir: 'desc',
    currentFlows: [],
    // Hierarchy state
    h: HIERARCHIES[0],
    hMeasure: 'nilai',
    path: []
  };

  function updateSourceUI(mode) {
    const label = mode === 'live' ? 'Terhubung ke database' : 'Sumber cadangan';
    if ($('ek-status-text')) $('ek-status-text').textContent = label;
    if ($('sidebar-source')) $('sidebar-source').textContent = `SUMBER: ${label}`;
    if ($('ek-footer-source')) $('ek-footer-source').textContent = mode === 'live'
      ? 'Sumber aktif: database warehouse (read-only)'
      : 'Sumber aktif: snapshot publik (anonim)';
    $('ek-status-chip')?.classList.toggle('snapshot', mode !== 'live');
    $('sidebar-dot')?.classList.toggle('warn', mode !== 'live');
  }

  function switchStudio(mode) {
    state.studio = mode;
    $('studio-sankey').hidden = mode !== 'sankey';
    $('studio-hierarchy').hidden = mode !== 'hierarchy';
    document.querySelectorAll('[data-studio]').forEach((b) => {
      const active = b.dataset.studio === mode;
      b.classList.toggle('active', active);
      if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', String(active));
    });
    if (mode === 'hierarchy') renderHierarchy();
  }

  // =========================================================================
  // INTERACTIVE SANKEY ENGINE
  // =========================================================================
  function measureOf(obj) {
    return state.measure === 'units' ? obj.units : state.measure === 'details' ? obj.details : obj.revenue;
  }
  function formatMeasure(v) {
    return state.measure === 'revenue' ? money(v) : nf.format(v);
  }

  function computeSankey() {
    const D = state.data.dimensions;
    const ix = state.indexes;
    const preset = PRESETS[state.preset] || PRESETS.cat_sub_terr;
    const rawFlows = new Map();
    const midTotals = new Map();
    const orderSet = new Set();
    let totalRevenue = 0, totalUnits = 0, totalDetails = 0;

    // First pass: aggregate exact tuples from filtered fact rows (no join duplication)
    const filtered = [];
    for (const r of state.data.facts) {
      if (state.year && String(D.dim_tanggal[String(r[ix.dim_tanggal])]?.tahun) !== state.year) continue;
      if (state.category && D.dim_product[String(r[ix.dim_product])]?.category_name !== state.category) continue;
      const tuple = preset.extract(r, D, ix);
      filtered.push({ r, tuple });
      const val = state.measure === 'units' ? r[ix.order_qty] : state.measure === 'details' ? 1 : r[ix.line_total_scaled];
      midTotals.set(tuple[1], (midTotals.get(tuple[1]) || 0) + val);
    }

    // Group tiny tail subcategories into "Lainnya" ONLY in compact mode when stage 2 > maxMidNodes
    const sortedMid = [...midTotals.entries()].sort((a, b) => b[1] - a[1]);
    const midCap = state.detailMode === 'full' ? 100 : preset.maxMidNodes;
    const keepMid = new Set(sortedMid.slice(0, midCap).map(([k]) => k));
    const hasOtherMid = sortedMid.length > midCap;

    for (const { r, tuple } of filtered) {
      const s0 = tuple[0];
      const s1 = keepMid.has(tuple[1]) ? tuple[1] : 'Lainnya (Subkategori)';
      const s2 = tuple[2];
      const key = `${s0}\u0000${s1}\u0000${s2}`;
      let f = rawFlows.get(key);
      if (!f) {
        f = { s0, s1, s2, path: [s0, s1, s2], revenue: 0, units: 0, details: 0, orderSet: new Set() };
        rawFlows.set(key, f);
      }
      f.revenue += r[ix.line_total_scaled];
      f.units += r[ix.order_qty];
      f.details += 1;
      f.orderSet.add(r[ix.sales_order_id]);

      totalRevenue += r[ix.line_total_scaled];
      totalUnits += r[ix.order_qty];
      totalDetails += 1;
      orderSet.add(r[ix.sales_order_id]);
    }

    const totalMetric = state.measure === 'units' ? totalUnits : state.measure === 'details' ? totalDetails : totalRevenue;
    const flows = [...rawFlows.values()].map((f) => {
      const ordCount = f.orderSet.size;
      return {
        s0: f.s0, s1: f.s1, s2: f.s2, path: f.path,
        revenue: f.revenue, units: f.units, details: f.details,
        orders: ordCount, orderSet: f.orderSet,
        aov: ordCount ? f.revenue / ordCount : 0,
        share: totalMetric ? (measureOf(f) / totalMetric) * 100 : 0
      };
    }).sort((a, b) => measureOf(b) - measureOf(a));

    return { preset, flows, totalRevenue, totalUnits, totalDetails, totalOrders: orderSet.size, totalMetric, hasOtherMid };
  }

  function renderSankey() {
    const res = computeSankey();
    const { preset, flows, totalRevenue, totalUnits, totalDetails, totalOrders, totalMetric } = res;
    state.currentFlows = flows;

    $('sk-title').textContent = preset.title;
    $('sk-lg-1').textContent = preset.stages[0];
    $('sk-lg-2').textContent = preset.stages[1];
    $('sk-lg-3').textContent = preset.stages[2];
    $('sk-th-0').textContent = preset.stages[0];
    $('sk-th-1').textContent = preset.stages[1];
    $('sk-th-2').textContent = preset.stages[2];
    $('ek-period-chip').textContent = state.year ? `Tahun ${state.year}` : '2011–2014';

    const olapHref = `/olap/view.jsp?query=${preset.olapQuery}`;
    if ($('ek-olap-cta')) $('ek-olap-cta').href = olapHref;
    if ($('ek-top-olap')) $('ek-top-olap').href = olapHref;

    // Validate selectedNode / selectedLink still exist
    if (state.selectedNode) {
      const stillExists = flows.some((f) => f.path[state.selectedNode.stage] === state.selectedNode.name);
      if (!stillExists) state.selectedNode = null;
    }
    if (state.selectedLink) {
      const sl = state.selectedLink;
      const stillExists = flows.some((f) => f.path[sl.stage] === sl.source && f.path[sl.stage + 1] === sl.target);
      if (!stillExists) state.selectedLink = null;
    }

    // Active selection pill
    const selBox = $('sk-active-selection');
    selBox.replaceChildren();
    if (state.selectedNode || state.selectedLink) {
      selBox.hidden = false;
      const chip = el('span', 'sankey-active-chip');
      const label = state.selectedNode
        ? `Sorotan: ${state.selectedNode.name}`
        : `Pita: ${state.selectedLink.source} → ${state.selectedLink.target}`;
      chip.append(document.createTextNode(label));
      const xBtn = el('button', null, '×');
      xBtn.type = 'button';
      xBtn.title = 'Hapus sorotan aktif';
      xBtn.addEventListener('click', () => { state.selectedNode = null; state.selectedLink = null; state.page = 1; renderSankey(); });
      chip.append(xBtn);
      selBox.append(chip);
    } else {
      selBox.hidden = true;
    }

    // KPI strip (reflects selectedNode or selectedLink if active!)
    const activeFlows = state.selectedNode
      ? flows.filter((f) => f.path[state.selectedNode.stage] === state.selectedNode.name)
      : state.selectedLink
        ? flows.filter((f) => f.path[state.selectedLink.stage] === state.selectedLink.source && f.path[state.selectedLink.stage + 1] === state.selectedLink.target)
        : flows;
    const activeRev = activeFlows.reduce((s, f) => s + f.revenue, 0);
    const activeUnits = activeFlows.reduce((s, f) => s + f.units, 0);
    const activeOrderSet = new Set();
    activeFlows.forEach((f) => f.orderSet.forEach((o) => activeOrderSet.add(o)));

    $('sk-kpi-rev').textContent = money(activeRev);
    $('sk-kpi-ord').textContent = nf.format(activeOrderSet.size);
    $('sk-kpi-units').textContent = nf.format(activeUnits);
    $('sk-kpi-paths').textContent = `${nf.format(activeFlows.length)} jalur`;

    const svg = $('sk-svg');
    svg.replaceChildren();
    if (!flows.length) {
      svg.setAttribute('viewBox', '0 0 1320 340');
      svg.append(svgEl('text', { x: 660, y: 170, 'text-anchor': 'middle', fill: '#64748B', 'font-size': 16 }, 'Tidak ada data transaksi untuk kombinasi filter ini.'));
      renderSankeyTable(activeFlows);
      return;
    }

    // Build stage nodes & pairwise links (Stage 0 -> Stage 1, Stage 1 -> Stage 2)
    const stageMaps = [new Map(), new Map(), new Map()];
    const pair01 = new Map(), pair12 = new Map();

    for (const f of flows) {
      const m = measureOf(f);
      for (let st = 0; st < 3; st++) {
        const name = f.path[st];
        let node = stageMaps[st].get(name);
        if (!node) {
          node = { stage: st, name, value: 0, revenue: 0, units: 0, details: 0, orderSet: new Set() };
          stageMaps[st].set(name, node);
        }
        node.value += m;
        node.revenue += f.revenue;
        node.units += f.units;
        node.details += f.details;
        f.orderSet.forEach((o) => node.orderSet.add(o));
      }
      const addPair = (map, a, b, stage) => {
        const k = `${a}\u0000${b}`;
        let p = map.get(k);
        if (!p) { p = { sourceName: a, targetName: b, stage, value: 0, revenue: 0, units: 0, details: 0, orderSet: new Set(), paths: [] }; map.set(k, p); }
        p.value += m; p.revenue += f.revenue; p.units += f.units; p.details += f.details;
        f.orderSet.forEach((o) => p.orderSet.add(o));
        p.paths.push(f.path);
      };
      addPair(pair01, f.s0, f.s1, 0);
      addPair(pair12, f.s1, f.s2, 1);
    }

    // Verify mathematical flow conservation across all 3 stages
    const sums = stageMaps.map((m) => [...m.values()].reduce((s, n) => s + n.value, 0));
    const conserved = sums[0] === sums[1] && sums[1] === sums[2] && sums[0] === totalMetric;
    $('sk-kpi-check').textContent = conserved ? 'Terkonservasi' : 'Perlu Cek';
    const auditEq = $('sk-audit-eq');
    if (auditEq) {
      const totalDetailsAll = flows.reduce((s, f) => s + f.details, 0);
      const totalUnitsAll = flows.reduce((s, f) => s + f.units, 0);
      const diff = Math.abs(sums[0] - sums[1]) + Math.abs(sums[1] - sums[2]);
      auditEq.textContent = `Cek Konservasi: Σ Tahap 1 (${formatMeasure(sums[0])}) = Σ Tahap 2 (${formatMeasure(sums[1])}) = Σ Tahap 3 (${formatMeasure(sums[2])}) · Selisih ${diff === 0 ? '0,00' : formatMeasure(diff)} · ${nf.format(totalUnitsAll)} unit · ${nf.format(totalDetailsAll)} detail`;
    }
    const auditDist = $('sk-audit-distinct');
    if (auditDist) {
      auditDist.textContent = `Pesanan unik aktif: ${nf.format(activeOrderSet.size)} (himpunan union, jangan jumlahkan kolom pesanan antar-baris).`;
    }

    // Layout geometry
    const W = 1320;
    const maxNodes = Math.max(stageMaps[0].size, stageMaps[1].size, stageMaps[2].size);
    const H = Math.max(520, Math.min(920, 120 + maxNodes * 44));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const topPad = 48, botPad = 24;
    const innerH = H - topPad - botPad;
    const colW = 24;
    const xs = [210, 648, 1086];

    // Sort & position each column
    const stageSorted = stageMaps.map((m, st) => {
      const list = [...m.values()].sort((a, b) => b.value - a.value);
      const gap = list.length > 1 ? Math.min(18, Math.max(7, (innerH * 0.22) / (list.length - 1))) : 0;
      const avail = Math.max(80, innerH - gap * Math.max(0, list.length - 1));
      // Enforce readable minimum node height (10px) while keeping proportional scale
      const rawHeights = list.map((n) => Math.max(10, (n.value / (totalMetric || 1)) * avail));
      const rawSum = rawHeights.reduce((a, b) => a + b, 0);
      const scaleH = rawSum > avail ? avail / rawSum : 1;
      let y = topPad;
      list.forEach((n, i) => {
        n.x = xs[st];
        n.y = y;
        n.h = Math.max(6, rawHeights[i] * scaleH);
        n.outCursor = n.y;
        n.inCursor = n.y;
        y += n.h + gap;
      });
      return list;
    });

    // Determine highlighted nodes & links if a node or link is clicked
    const sel = state.selectedNode;
    const selLnk = state.selectedLink;
    const hasFocus = Boolean(sel || selLnk);
    const connectedByStage = [new Set(), new Set(), new Set()];
    if (hasFocus) {
      for (const f of activeFlows) {
        connectedByStage[0].add(f.s0);
        connectedByStage[1].add(f.s1);
        connectedByStage[2].add(f.s2);
      }
    }

    // Gradients for smooth enterprise ribbons
    const defs = svgEl('defs');
    const mkGrad = (id, c1, c2) => {
      const g = svgEl('linearGradient', { id, x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
      g.append(
        svgEl('stop', { offset: '0%', 'stop-color': c1, 'stop-opacity': '0.52' }),
        svgEl('stop', { offset: '100%', 'stop-color': c2, 'stop-opacity': '0.52' })
      );
      defs.append(g);
    };
    mkGrad('skGrad01', preset.colors[0], preset.colors[1]);
    mkGrad('skGrad12', preset.colors[1], preset.colors[2]);
    svg.append(defs);

    // Column Stage Headers
    preset.stages.forEach((label, st) => {
      svg.append(svgEl('text', {
        x: xs[st] + colW / 2, y: 24, 'text-anchor': 'middle',
        fill: '#102543', 'font-size': 13, 'font-weight': 800, 'letter-spacing': '0.03em'
      }, label.toUpperCase()));
    });

    // Draw Links (Strictly normalized per source & target height — ZERO ribbon spillover!)
    const drawLinks = (pairMap, srcMap, dstMap, gradId, stageIdx) => {
      const links = [...pairMap.values()].sort((a, b) => {
        const sa = srcMap.get(a.sourceName), sb = srcMap.get(b.sourceName);
        if (sa.y !== sb.y) return sa.y - sb.y;
        return dstMap.get(a.targetName).y - dstMap.get(b.targetName).y;
      });
      const outRawSum = new Map();
      const inRawSum = new Map();
      for (const lnk of links) {
        const src = srcMap.get(lnk.sourceName);
        const dst = dstMap.get(lnk.targetName);
        lnk._rawSrc = Math.max(1.2, (lnk.value / (src.value || 1)) * src.h);
        lnk._rawDst = Math.max(1.2, (lnk.value / (dst.value || 1)) * dst.h);
        outRawSum.set(lnk.sourceName, (outRawSum.get(lnk.sourceName) || 0) + lnk._rawSrc);
        inRawSum.set(lnk.targetName, (inRawSum.get(lnk.targetName) || 0) + lnk._rawDst);
      }
      for (const lnk of links) {
        const src = srcMap.get(lnk.sourceName);
        const dst = dstMap.get(lnk.targetName);
        const hSrc = lnk._rawSrc * (src.h / (outRawSum.get(lnk.sourceName) || 1));
        const hDst = lnk._rawDst * (dst.h / (inRawSum.get(lnk.targetName) || 1));
        const sy0 = src.outCursor; src.outCursor += hSrc;
        const ty0 = dst.inCursor; dst.inCursor += hDst;
        const x0 = src.x + colW;
        const x1 = dst.x;
        const mx = (x0 + x1) / 2;
        const d = `M${x0},${sy0} C${mx},${sy0} ${mx},${ty0} ${x1},${ty0} L${x1},${ty0 + hDst} C${mx},${ty0 + hDst} ${mx},${sy0 + hSrc} ${x0},${sy0 + hSrc} Z`;

        let isHit = true;
        if (sel) {
          isHit = lnk.paths.some((p) => p[sel.stage] === sel.name);
        } else if (selLnk) {
          isHit = lnk.paths.some((p) => p[selLnk.stage] === selLnk.source && p[selLnk.stage + 1] === selLnk.target);
        }
        const pathEl = svgEl('path', {
          d,
          fill: `url(#${gradId})`,
          class: `sankey-link${hasFocus ? (isHit ? ' hl' : ' dim') : ''}`
        });
        const avgOrderVal = lnk.orderSet.size ? lnk.revenue / lnk.orderSet.size : 0;
        const show = (evt) => {
          tip()?.showTooltip(evt, `${lnk.sourceName} → ${lnk.targetName}`, [
            ['Penjualan', money(lnk.revenue)],
            ['Kontribusi', pct(lnk.value, totalMetric)],
            ['Pesanan Unik', nf.format(lnk.orderSet.size)],
            ['Rata-rata/Nota (AOV)', money(avgOrderVal)],
            ['Unit Terjual', nf.format(lnk.units)],
            ['Baris Detail', nf.format(lnk.details)]
          ], 'Klik pita ini untuk mengunci dan membedah jalur aliran');
        };
        pathEl.addEventListener('pointerenter', show);
        pathEl.addEventListener('pointermove', show);
        pathEl.addEventListener('pointerleave', () => tip()?.hideTooltip());
        pathEl.addEventListener('click', () => {
          const same = selLnk && selLnk.stage === stageIdx && selLnk.source === lnk.sourceName && selLnk.target === lnk.targetName;
          state.selectedNode = null;
          state.selectedLink = same ? null : { stage: stageIdx, source: lnk.sourceName, target: lnk.targetName };
          state.page = 1;
          renderSankey();
        });
        svg.append(pathEl);
      }
    };
    drawLinks(pair01, stageMaps[0], stageMaps[1], 'skGrad01', 0);
    drawLinks(pair12, stageMaps[1], stageMaps[2], 'skGrad12', 1);

    // Draw Nodes & crisp non-overlapping labels
    stageSorted.forEach((list, st) => {
      const color = preset.colors[st];
      for (const n of list) {
        const isSelected = sel && sel.stage === st && sel.name === n.name;
        const isConnected = !hasFocus || connectedByStage[st].has(n.name);
        const gNode = svgEl('g', {
          class: `sankey-node${isSelected ? ' selected' : ''}${!isConnected ? ' dim' : ''}`,
          tabindex: '0',
          role: 'button',
          'aria-pressed': String(Boolean(isSelected)),
          'aria-label': `${preset.stages[st]}: ${n.name}, ${formatMeasure(n.value)}`
        });

        const shareStr = pct(n.value, totalMetric);
        const labelX = st === 0 ? n.x - 10 : st === 2 ? n.x + colW + 10 : n.x + colW + 8;
        const anchor = st === 0 ? 'end' : 'start';
        const shortName = n.name.length > 24 ? `${n.name.slice(0, 22)}…` : n.name;

        // Invisible generous hit-target spanning both the bar and its label so clicking anywhere selects cleanly
        const hitX = st === 0 ? n.x - 185 : n.x;
        const hitW = st === 0 ? 185 + colW : colW + 185;
        gNode.append(svgEl('rect', {
          x: hitX, y: n.y, width: hitW, height: Math.max(16, n.h), fill: 'transparent'
        }));

        gNode.append(svgEl('rect', {
          class: 'sankey-bar', x: n.x, y: n.y, width: colW, height: n.h, rx: 5, fill: color
        }));

        const haloStyle = 'paint-order:stroke;stroke:#FFFFFF;stroke-width:4px;stroke-linejoin:round;';
        const txt = svgEl('text', {
          x: labelX, y: n.y + n.h / 2 - (n.h >= 24 ? 5 : 0),
          'text-anchor': anchor, 'dominant-baseline': 'middle',
          fill: '#102543', 'font-size': 12, 'font-weight': 750, style: haloStyle
        }, shortName);
        gNode.append(txt);

        if (n.h >= 22) {
          gNode.append(svgEl('text', {
            x: labelX, y: n.y + n.h / 2 + 10,
            'text-anchor': anchor, 'dominant-baseline': 'middle',
            fill: '#475569', 'font-size': 10.5, 'font-weight': 650, style: haloStyle
          }, `${formatMeasure(n.value)} (${shareStr})`));
        }

        const show = (evt) => {
          tip()?.showTooltip(evt, `${preset.stages[st]}: ${n.name}`, [
            ['Penjualan', money(n.revenue)],
            ['Kontribusi Tahap', shareStr],
            ['Pesanan Unik', nf.format(n.orderSet.size)],
            ['Unit Terjual', nf.format(n.units)],
            ['Baris Detail', nf.format(n.details)]
          ], isSelected ? 'Klik lagi untuk melepas sorotan' : 'Klik node untuk sorot alur terhubung');
        };
        const toggleSelect = () => {
          state.selectedLink = null;
          state.selectedNode = isSelected ? null : { stage: st, name: n.name };
          state.page = 1;
          renderSankey();
        };
        gNode.addEventListener('pointerenter', show);
        gNode.addEventListener('pointermove', show);
        gNode.addEventListener('pointerleave', () => tip()?.hideTooltip());
        gNode.addEventListener('click', toggleSelect);
        gNode.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSelect(); }
        });
        svg.append(gNode);
      }
    });

    renderSankeyDetailPanel(activeFlows, activeRev, activeUnits, activeOrderSet.size, totalRevenue, preset);
    renderSankeyTable(activeFlows);
  }

  function renderSankeyDetailPanel(activeFlows, activeRev, activeUnits, activeOrders, totalRevenue, preset) {
    const titleEl = $('sk-detail-title');
    const badgeEl = $('sk-detail-badge');
    const sumEl = $('sk-detail-summary');
    const gridEl = $('sk-top-paths');
    if (!gridEl) return;
    gridEl.replaceChildren();
    const sorted = [...activeFlows].sort((a, b) => measureOf(b) - measureOf(a));
    const top1 = sorted[0];
    const aov = activeOrders ? activeRev / activeOrders : 0;
    const rpu = activeUnits ? activeRev / activeUnits : 0;

    if (state.selectedNode) {
      if (titleEl) titleEl.textContent = `Rincian Aliran: ${preset.stages[state.selectedNode.stage]} — ${state.selectedNode.name}`;
      if (badgeEl) badgeEl.textContent = `${pct(activeRev, totalRevenue)} dari total`;
    } else if (state.selectedLink) {
      if (titleEl) titleEl.textContent = `Rincian Pita: ${state.selectedLink.source} → ${state.selectedLink.target}`;
      if (badgeEl) badgeEl.textContent = `${pct(activeRev, totalRevenue)} dari total`;
    } else {
      if (titleEl) titleEl.textContent = `Ringkasan Alur Dominan (${preset.title})`;
      if (badgeEl) badgeEl.textContent = `${nf.format(sorted.length)} jalur aktif`;
    }

    if (sumEl && top1) {
      sumEl.textContent = `Jalur terbesar pada tampilan ini adalah ${top1.s0} → ${top1.s1} → ${top1.s2} dengan penjualan ${money(top1.revenue)} (${pct(top1.revenue, totalRevenue)} dari total). Rata-rata belanja per nota pada cakupan aktif adalah ${money(aov)} dan harga rata-rata per barang ${money(rpu)}. Klik kartu jalur di bawah untuk langsung menyorotnya pada diagram.`;
    }

    sorted.slice(0, 3).forEach((f, idx) => {
      const card = el('button', 'sankey-top-card');
      card.type = 'button';
      card.append(
        el('span', null, `Jalur Terkuat #${idx + 1} · ${pct(f.revenue, totalRevenue)}`),
        el('b', null, `${f.s0} → ${f.s1} → ${f.s2}`),
        el('small', null, `${money(f.revenue)} · ${nf.format(f.orders)} nota · ${nf.format(f.units)} unit · AOV ${money(f.aov)}`)
      );
      card.addEventListener('click', () => {
        state.selectedLink = null;
        state.selectedNode = { stage: 1, name: f.s1 };
        state.page = 1;
        renderSankey();
      });
      gridEl.append(card);
    });
  }

  function renderSankeyTable(baseFlows) {
    const q = (state.search || '').trim().toLowerCase();
    let rows = baseFlows.filter((f) => !q || f.path.join(' ').toLowerCase().includes(q));
    rows = [...rows].sort((a, b) => {
      const k = state.sortKey;
      const isNum = ['revenue', 'share', 'orders', 'aov', 'units', 'details'].includes(k);
      const cmp = isNum ? (a[k] - b[k]) : String(a[k]).localeCompare(String(b[k]), 'id');
      return state.sortDir === 'asc' ? cmp : -cmp;
    });

    const pages = Math.max(1, Math.ceil(rows.length / state.pageSize));
    state.page = Math.max(1, Math.min(state.page, pages));
    const start = (state.page - 1) * state.pageSize;
    const slice = rows.slice(start, start + state.pageSize);

    const tbody = $('sk-table-body');
    tbody.replaceChildren();
    if (!slice.length) {
      const tr = el('tr'); const td = el('td', null, 'Tidak ada baris aliran yang cocok.'); td.colSpan = 9; tr.append(td); tbody.append(tr);
    } else {
      const frag = document.createDocumentFragment();
      for (const f of slice) {
        const tr = el('tr', 'order-clickable');
        tr.title = `Klik untuk menyorot ${f.s1} pada diagram Sankey`;
        tr.append(
          el('td', null, f.s0),
          el('td', null, f.s1),
          el('td', null, f.s2),
          el('td', 'numeric', money(f.revenue)),
          el('td', 'numeric', `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(f.share)}%`),
          el('td', 'numeric', nf.format(f.orders)),
          el('td', 'numeric', money(f.aov)),
          el('td', 'numeric', nf.format(f.units)),
          el('td', 'numeric', nf.format(f.details))
        );
        tr.addEventListener('click', () => {
          state.selectedLink = null;
          state.selectedNode = { stage: 1, name: f.s1 };
          state.page = 1;
          renderSankey();
          $('sk-svg')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        frag.append(tr);
      }
      tbody.append(frag);
    }

    $('sk-table-count').textContent = `${nf.format(rows.length)} jalur aliran cocok`;
    $('sk-page-info').textContent = `Halaman ${state.page} dari ${pages} · ${nf.format(rows.length)} total jalur`;
    $('sk-prev').disabled = state.page <= 1;
    $('sk-next').disabled = state.page >= pages;
  }

  function exportSankeyCsv() {
    const preset = PRESETS[state.preset] || PRESETS.cat_sub_terr;
    const base = state.selectedNode
      ? state.currentFlows.filter((f) => f.path[state.selectedNode.stage] === state.selectedNode.name)
      : state.currentFlows;
    if (!base.length) return;
    const esc = (v) => {
      let s = String(v ?? '');
      if (/^[\s\u0000-\u001f]*[=+@-]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const lines = [[...preset.stages, 'nilai_penjualan', 'kontribusi_persen', 'pesanan_unik', 'unit_terjual', 'baris_detail'].map(esc).join(',')];
    for (const f of base) {
      lines.push([f.s0, f.s1, f.s2, money(f.revenue), `${f.share.toFixed(2)}%`, f.orders, f.units, f.details].map(esc).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kelompok-02-sankey-${state.preset}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // =========================================================================
  // HIERARCHY DRILL-DOWN ENGINE (7 PB DIMENSIONS)
  // =========================================================================
  function pbMeta(id) { return (K02.pb ? K02.pb.list : []).find((x) => x.id === id); }

  function aggregateHierarchy() {
    const i = state.indexes;
    const h = state.h;
    const levelIndex = state.path.length;
    const level = h.levels[levelIndex];
    const total = { orders: new Set(), value: 0, units: 0, details: 0 };
    const members = new Map();
    for (const r of state.data.facts) {
      const row = state.data.dimensions[h.dim][String(r[i[h.dim]])];
      if (!row) continue;
      if (h.skipUnknown && row.customer_id === -1) continue;
      let match = true;
      for (let k = 0; k < state.path.length; k++) {
        const lv = h.levels[k];
        const rowKey = lv.key ? lv.key(row) : lv.of(row);
        if (rowKey !== state.path[k]) { match = false; break; }
      }
      if (!match) continue;
      const name = level.of(row);
      const key = level.key ? level.key(row) : name;
      const m = members.get(key) || { key, name, orders: new Set(), value: 0, units: 0, details: 0 };
      m.orders.add(r[i.sales_order_id]); m.value += r[i.line_total_scaled]; m.units += r[i.order_qty]; m.details++;
      members.set(key, m);
      total.orders.add(r[i.sales_order_id]); total.value += r[i.line_total_scaled]; total.units += r[i.order_qty]; total.details++;
    }
    const metric = (m) => (state.hMeasure === 'pesanan' ? m.orders.size : state.hMeasure === 'unit' ? m.units : m.value);
    const list = [...members.values()].sort((a, b) => metric(b) - metric(a) || String(a.key).localeCompare(String(b.key), 'id'));
    return { level, total, list, metric };
  }

  function hMetricText(m) {
    if (state.hMeasure === 'pesanan') return `${nf.format(m.orders.size)} pesanan`;
    if (state.hMeasure === 'unit') return `${nf.format(m.units)} unit`;
    return `${money(m.value)} satuan sumber`;
  }

  function renderHierarchy() {
    if (!state.data) return;
    const { level, total, list, metric } = aggregateHierarchy();
    const meta = pbMeta(state.h.pb);
    const max = list.length ? metric(list[0]) : 0;

    const crumb = $('explore-crumb');
    crumb.replaceChildren();
    const home = el('a', 'crumb-step', state.h.label); home.href = '#';
    home.addEventListener('click', (e) => { e.preventDefault(); state.path = []; renderHierarchy(); });
    crumb.append(home);
    state.path.forEach((step, k) => {
      crumb.append(el('span', 'crumb-sep', '›'));
      const a = el('a', 'crumb-step', String(step)); a.href = '#';
      a.addEventListener('click', (e) => { e.preventDefault(); state.path = state.path.slice(0, k + 1); renderHierarchy(); });
      crumb.append(a);
    });
    crumb.append(el('span', 'crumb-sep', '›'), el('span', 'crumb-current', level.name));

    $('explore-pb').textContent = meta ? `${meta.id} · alias ${meta.legacy.join(', ')}` : '';
    const jp = $('explore-jpivot');
    jp.href = meta ? `/olap/view.jsp?query=${meta.jpivot}` : '/olap/view.jsp?query=mondrian';
    jp.textContent = meta ? `Buka ${meta.id} di JPivot` : 'Buka OLAP';
    $('explore-analysis').href = meta ? `/analysis#${meta.anchor}` : '/analysis';

    $('explore-total').textContent = hMetricText(total);
    $('explore-total-orders').textContent = `${nf.format(total.orders.size)} pesanan unik · ${nf.format(total.details)} detail`;
    $('explore-level').textContent = level.name;
    $('explore-count').textContent = `${list.length} anggota`;

    const box = $('explore-bars');
    box.replaceChildren();
    for (const m of list.slice(0, 60)) {
      const item = el('div', 'explore-item');
      const btn = el('button', 'explore-member'); btn.type = 'button';
      btn.append(el('span', 'explore-name', m.name), el('span', 'explore-value', hMetricText(m)));
      if (state.path.length + 1 < state.h.levels.length) {
        btn.addEventListener('click', () => { state.path = [...state.path, m.key]; renderHierarchy(); });
      } else btn.disabled = true;
      const bar = el('span', 'explore-bar');
      bar.style.width = `${max ? Math.max(1, (100 * metric(m)) / max) : 0}%`;
      item.append(btn, bar, el('small', 'explore-share', `${pct(metric(m), metric(total))} dari total · ${nf.format(m.orders.size)} pesanan`));
      box.append(item);
    }
    $('explore-note').textContent = `Dihitung dari ${nf.format(state.data.facts.length)} baris fakta aktif. Untuk query MDX cube asli gunakan tombol Buka JPivot di atas.`;
  }

  function wireControls(data) {
    // Populate category dropdown
    const cats = [...new Set(Object.values(data.dimensions.dim_product).map((p) => p.category_name).filter((v) => v && v !== 'Unknown'))].sort();
    const catSel = $('sk-category');
    cats.forEach((c) => catSel.add(new Option(c, c)));

    // Studio switcher
    document.querySelectorAll('[data-studio]').forEach((btn) => {
      btn.addEventListener('click', () => switchStudio(btn.dataset.studio));
    });

    // Sankey filters
    document.querySelectorAll('#sk-year-pills .year-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.year = btn.dataset.year || '';
        state.page = 1;
        document.querySelectorAll('#sk-year-pills .year-pill').forEach((b) => {
          const act = b.dataset.year === state.year;
          b.classList.toggle('active', act); b.setAttribute('aria-pressed', String(act));
        });
        renderSankey();
      });
    });
    $('sk-preset').addEventListener('change', (e) => { state.preset = e.target.value; state.selectedNode = null; state.selectedLink = null; state.page = 1; renderSankey(); });
    $('sk-detail-mode')?.addEventListener('change', (e) => { state.detailMode = e.target.value; state.selectedNode = null; state.selectedLink = null; state.page = 1; renderSankey(); });
    $('sk-category').addEventListener('change', (e) => { state.category = e.target.value; state.selectedNode = null; state.selectedLink = null; state.page = 1; renderSankey(); });
    $('sk-measure').addEventListener('change', (e) => { state.measure = e.target.value; renderSankey(); });
    $('sk-search').addEventListener('input', (e) => { state.search = e.target.value; state.page = 1; renderSankey(); });
    $('sk-prev').addEventListener('click', () => { if (state.page > 1) { state.page--; renderSankey(); } });
    $('sk-next').addEventListener('click', () => { state.page++; renderSankey(); });

    // Sortable columns on Sankey table
    document.querySelectorAll('#sk-table thead th[data-key]').forEach((th) => {
      th.classList.add('sortable');
      if (th.dataset.key === 'revenue') th.setAttribute('data-sort', 'desc');
      th.addEventListener('click', () => {
        const k = th.dataset.key;
        if (state.sortKey === k) state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
        else { state.sortKey = k; state.sortDir = th.dataset.type === 'number' ? 'desc' : 'asc'; }
        document.querySelectorAll('#sk-table thead th[data-key]').forEach((h) => h.removeAttribute('data-sort'));
        th.setAttribute('data-sort', state.sortDir);
        state.page = 1;
        renderSankey();
      });
    });

    const resetSankey = () => {
      state.year = ''; state.category = ''; state.measure = 'revenue'; state.preset = 'cat_sub_terr'; state.detailMode = 'compact';
      state.selectedNode = null; state.selectedLink = null; state.search = ''; state.page = 1;
      $('sk-preset').value = 'cat_sub_terr';
      if ($('sk-detail-mode')) $('sk-detail-mode').value = 'compact';
      $('sk-category').value = '';
      $('sk-measure').value = 'revenue';
      $('sk-search').value = '';
      document.querySelectorAll('#sk-year-pills .year-pill').forEach((b) => {
        const act = b.dataset.year === '';
        b.classList.toggle('active', act); b.setAttribute('aria-pressed', String(act));
      });
      renderSankey();
    };
    $('sk-reset').addEventListener('click', resetSankey);
    $('ek-sidebar-reset')?.addEventListener('click', () => { resetSankey(); state.path = []; renderHierarchy(); });
    $('sk-export').addEventListener('click', exportSankeyCsv);
    $('ek-top-export')?.addEventListener('click', exportSankeyCsv);
    $('ek-sidebar-export')?.addEventListener('click', exportSankeyCsv);

    // Hierarchy controls
    const hs = $('explore-hierarchy');
    hs.replaceChildren();
    for (const h of HIERARCHIES) {
      const opt = el('option', null, `${h.label} (${h.pb})`);
      opt.value = h.id; hs.append(opt);
    }
    hs.addEventListener('change', () => {
      state.h = HIERARCHIES.find((h) => h.id === hs.value) || HIERARCHIES[0];
      state.path = []; renderHierarchy();
    });
    $('explore-measure').addEventListener('change', (e) => { state.hMeasure = e.target.value; renderHierarchy(); });
    $('explore-reset').addEventListener('click', () => { state.path = []; renderHierarchy(); });
  }

  K02.pb.loadData().then((data) => {
    state.data = data;
    const C = data.fact_columns;
    state.indexes = {
      sales_order_id: C.indexOf('sales_order_id'), line_total_scaled: C.indexOf('line_total_scaled'),
      order_qty: C.indexOf('order_qty'),
      dim_tanggal: C.indexOf('tanggal_key'), dim_product: C.indexOf('product_key'),
      dim_customer: C.indexOf('customer_key'), dim_territory: C.indexOf('territory_key'),
      dim_promotion: C.indexOf('promotion_key'), dim_currency: C.indexOf('currency_key'),
      dim_ship_method: C.indexOf('ship_method_key')
    };
    updateSourceUI(K02.pb.sourceMode);
    if ($('ek-skeleton')) $('ek-skeleton').hidden = true;
    root.hidden = false;
    wireControls(data);
    renderSankey();
    renderHierarchy();
    document.dispatchEvent(new CustomEvent('kel02:explore-ready'));
  }).catch((err) => {
    if ($('ek-skeleton')) $('ek-skeleton').hidden = true;
    root.hidden = false;
    root.textContent = `Eksplorasi tidak dapat dimuat: ${err.message}`;
  });
})();
