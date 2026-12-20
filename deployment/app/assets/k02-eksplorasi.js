/* Kelompok 02 - halaman /eksplorasi: menelusuri hierarki snapshot aktif.
   Semua angka dihitung dari fakta snapshot (bukan MDX, bukan angka contoh).
   Setiap hierarki menautkan ke PB terkait dan query JPivot resminya. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const root = document.getElementById('explore-root');
  if (!root) return;

  const nf = new Intl.NumberFormat('id-ID');
  const mf = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const money = (v) => mf.format(v / 10000);
  const pct = (a, b) => (b ? new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1}).format((100 * a) / b) + '%' : '0%');

  // Hierarki: dimensi -> level berurutan. `pb` menghubungkan ke pertanyaan bisnis.
  const HIERARCHIES = [
    {id: 'waktu', label: 'Waktu', pb: 'PB-01', dim: 'dim_tanggal', levels: [
      {name: 'Tahun', of: (t) => String(t.tahun)},
      {name: 'Bulan', of: (t) => `${t.nama_bulan} ${t.tahun}`}
    ]},
    {id: 'produk', label: 'Produk', pb: 'PB-02', dim: 'dim_product', levels: [
      {name: 'Kategori', of: (p) => p.category_name},
      {name: 'Subkategori', of: (p) => p.subcategory_name},
      {name: 'Produk', of: (p) => p.product_name, key: (p) => p.product_id}
    ]},
    {id: 'pelanggan', label: 'Pelanggan', pb: 'PB-03', dim: 'dim_customer', skipUnknown: true, levels: [
      {name: 'Tipe pelanggan', of: (c) => c.customer_type},
      {name: 'Pelanggan', of: (c) => c.customer_name}
    ]},
    {id: 'wilayah', label: 'Wilayah', pb: 'PB-04', dim: 'dim_territory', levels: [
      {name: 'Grup', of: (t) => t.territory_group},
      {name: 'Wilayah', of: (t) => t.territory_name}
    ]},
    {id: 'promosi', label: 'Promosi', pb: 'PB-05', dim: 'dim_promotion', levels: [
      {name: 'Kategori promosi', of: (p) => p.category},
      {name: 'Penawaran', of: (p) => p.description}
    ]},
    {id: 'kurs', label: 'Mata uang / kurs', pb: 'PB-06', dim: 'dim_currency', levels: [
      {name: 'Status kurs', of: (c) => c.rate_status},
      {name: 'Kode tujuan', of: (c) => c.to_currency_code}
    ]},
    {id: 'kirim', label: 'Metode pengiriman', pb: 'PB-07', dim: 'dim_ship_method', levels: [
      {name: 'Metode', of: (s) => s.ship_method_name}
    ]}
  ];

  const state = {h: HIERARCHIES[0], measure: 'nilai', path: [], data: null, indexes: {}};

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  function pbMeta(id) { return (K02.pb ? K02.pb.list : []).find((x) => x.id === id); }

  // Agregasi anggota pada satu level, dibatasi oleh path drill yang aktif.
  function aggregate() {
    const C = state.data.fact_columns;
    const i = state.indexes;
    const h = state.h;
    const levelIndex = state.path.length;
    const level = h.levels[levelIndex];
    const total = {key: null, orders: new Set(), value: 0, units: 0, details: 0};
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
      const m = members.get(key) || {key, name, orders: new Set(), value: 0, units: 0, details: 0};
      m.orders.add(r[i.sales_order_id]); m.value += r[i.line_total_scaled]; m.units += r[i.order_qty]; m.details++;
      members.set(key, m);
      total.orders.add(r[i.sales_order_id]); total.value += r[i.line_total_scaled]; total.units += r[i.order_qty]; total.details++;
    }
    const metric = (m) => (state.measure === 'pesanan' ? m.orders.size : state.measure === 'unit' ? m.units : m.value);
    const list = [...members.values()].sort((a, b) => metric(b) - metric(a) || String(a.key).localeCompare(String(b.key), 'id'));
    return {level, total, list, metric};
  }

  // Nama tampilan untuk kunci path (produk memakai natural ID, bukan nama).
  function stepLabel(k, step) {
    const lv = state.h.levels[k];
    if (!lv || !lv.key) return step;
    const found = (state.memberNames || new Map()).get(step);
    return found || step;
  }

  function metricText(m) {
    if (state.measure === 'pesanan') return nf.format(m.orders.size) + ' pesanan';
    if (state.measure === 'unit') return nf.format(m.units) + ' unit';
    return money(m.value) + ' satuan sumber';
  }

  function render() {
    const {level, total, list, metric} = aggregate();
    const meta = pbMeta(state.h.pb);
    const max = list.length ? metric(list[0]) : 0;
    state.memberNames = new Map(list.map((m) => [m.key, m.name]));

    const crumb = document.getElementById('explore-crumb');
    crumb.replaceChildren();
    const home = el('a', 'crumb-step', state.h.label);
    home.href = '#';
    home.addEventListener('click', (e) => { e.preventDefault(); state.path = []; render(); });
    crumb.append(home);
    state.path.forEach((step, k) => {
      crumb.append(el('span', 'crumb-sep', '›'));
      const label = state.h.levels[k] ? stepLabel(k, step) : step;
      const a = el('a', 'crumb-step', label);
      a.href = '#';
      a.addEventListener('click', (e) => { e.preventDefault(); state.path = state.path.slice(0, k + 1); render(); });
      crumb.append(a);
    });
    crumb.append(el('span', 'crumb-sep', '›'), el('span', 'crumb-current', level.name));

    const badge = document.getElementById('explore-pb');
    badge.textContent = meta ? `${meta.id} · alias ${meta.legacy.join(', ')}` : '';
    const jp = document.getElementById('explore-jpivot');
    jp.href = meta ? `/olap/view.jsp?query=${meta.jpivot}` : '/olap/';
    jp.textContent = meta ? `Buka ${meta.id} di JPivot` : 'Buka OLAP';
    document.getElementById('explore-analysis').href = meta ? `/analysis#${meta.anchor}` : '/analysis';

    document.getElementById('explore-total').textContent = metricText(total);
    document.getElementById('explore-total-orders').textContent =
      `${nf.format(total.orders.size)} pesanan unik · ${nf.format(total.details)} detail`;
    document.getElementById('explore-level').textContent = level.name;
    document.getElementById('explore-count').textContent = `${list.length} anggota`;

    const box = document.getElementById('explore-bars');
    box.replaceChildren();
    for (const m of list) {
      const item = el('div', 'explore-item');
      const btn = el('button', 'explore-member');
      btn.type = 'button';
      btn.title = state.path.length + 1 < state.h.levels.length ? 'Turun ke level berikutnya' : 'Level terdalam';
      const name = el('span', 'explore-name', m.name);
      const val = el('span', 'explore-value', metricText(m));
      const bar = el('span', 'explore-bar');
      bar.style.width = `${max ? Math.max(1, (100 * metric(m)) / max) : 0}%`;
      btn.append(name, val);
      if (state.path.length + 1 < state.h.levels.length) {
        btn.addEventListener('click', () => { state.path = [...state.path, m.key]; render(); });
      } else {
        btn.disabled = true;
      }
      item.append(btn, bar, el('small', 'explore-share', `${pct(metric(m), metric(total))} dari ${metricText(total)} · ${nf.format(m.orders.size)} pesanan`));
      box.append(item);
    }
    document.getElementById('explore-note').textContent =
      `Dihitung dari ${nf.format(state.data.facts.length)} baris fakta snapshot. Ini agregasi JavaScript, bukan hasil MDX; angka MDX diverifikasi terpisah di JPivot.`;
  }

  function wire() {
    const hs = document.getElementById('explore-hierarchy');
    hs.replaceChildren();
    for (const h of HIERARCHIES) {
      const opt = el('option', null, `${h.label} (${h.pb})`);
      opt.value = h.id;
      hs.append(opt);
    }
    hs.addEventListener('change', () => {
      state.h = HIERARCHIES.find((h) => h.id === hs.value) || HIERARCHIES[0];
      state.path = [];
      render();
    });
    const ms = document.getElementById('explore-measure');
    ms.addEventListener('change', () => { state.measure = ms.value; render(); });
    document.getElementById('explore-reset').addEventListener('click', () => {
      state.path = [];
      render();
    });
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
    wire();
    render();
    document.dispatchEvent(new CustomEvent('kel02:explore-ready'));
  }).catch((err) => {
    root.textContent = `Eksplorasi tidak dapat dimuat: ${err.message}`;
  });
})();
