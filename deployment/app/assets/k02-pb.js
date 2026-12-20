/* Kelompok 02 - registry pertanyaan bisnis (PB) dan agregasi jawaban dari snapshot.
   Satu sumber untuk ID PB, anchor, alias Q lama dan urutan tampil.
   Angka dihitung dari fakta+dimensi snapshot aktif; tidak ada angka hardcode. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const SCALE = 10000;

  // Urutan bisnis PB-01..PB-07. `legacy` adalah ID teknis lama (alias).
  // `jpivot` adalah query ID terlindungi; `api` adalah parameter q= untuk backend live.
  const PB = [
    {id: 'PB-01', anchor: 'pb-01', legacy: ['Q1'], short: 'Tren bulanan', jpivot: 'kel02-01_query', api: 'tren'},
    {id: 'PB-02', anchor: 'pb-02', legacy: ['Q2'], short: 'Kontribusi produk', jpivot: 'kel02-02_query', api: 'produk_top'},
    {id: 'PB-03', anchor: 'pb-03', legacy: ['Q4'], short: 'Nilai pelanggan', jpivot: 'kel02-03_query', api: 'pelanggan_top'},
    {id: 'PB-04', anchor: 'pb-04', legacy: ['Q3'], short: 'Kontribusi wilayah', jpivot: 'kel02-04_query', api: 'wilayah'},
    {id: 'PB-05', anchor: 'pb-05', legacy: ['Q5'], short: 'Kontribusi promosi', jpivot: 'kel02-05_query', api: 'promosi'},
    {id: 'PB-06', anchor: 'pb-06', legacy: ['Q7', 'Q7b'], short: 'Mata uang dan kurs', jpivot: 'kel02-06_query', api: 'kurs'},
    {id: 'PB-07', anchor: 'pb-07', legacy: ['Q6'], short: 'Metode pengiriman', jpivot: 'kel02-07_query', api: 'kirim'}
  ];
  const byLegacy = new Map();
  PB.forEach((item) => item.legacy.forEach((q) => byLegacy.set(q, item)));

  const intl = new Intl.NumberFormat('id-ID');
  const dec2 = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const dec1 = new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1});
  const value = (scaled) => dec2.format(scaled / SCALE);
  const pct = (part, whole) => (whole ? `${dec1.format((100 * part) / whole)}%` : '0%');

  // Muat snapshot sekaligus (dipakai jawaban-bisnis.js).
  let dataPromise = null;
  function loadData() {
    if (dataPromise) return dataPromise;
    const url = (K02.dataUrl) || '/assets/data/snapshot-anonymized.json';
    dataPromise = fetch(url, {credentials: 'same-origin'})
      .then((res) => { if (!res.ok) throw new Error(`snapshot ${res.status}`); return res.json(); })
      .catch((err) => { dataPromise = null; throw err; });
    return dataPromise;
  }

  // Agregasi per PB dari snapshot. Setiap tingkat berdiri sendiri; distinct
  // orders tidak pernah dijumlahkan lintas kelompok.
  function compute(data) {
    const C = data.fact_columns;
    const ix = (n) => C.indexOf(n);
    const iO = ix('sales_order_id'), iT = ix('tanggal_key'), iP = ix('product_key'),
      iC = ix('customer_key'), iTe = ix('territory_key'), iPr = ix('promotion_key'),
      iCu = ix('currency_key'), iS = ix('ship_method_key'), iQ = ix('order_qty'), iL = ix('line_total_scaled');
    const D = data.dimensions;
    const facts = data.facts;
    const out = {};

    // PB-01: tren bulanan kronologis + puncak + catatan tahun parsial.
    const months = new Map();
    const years = new Map();
    for (const r of facts) {
      const t = D.dim_tanggal[String(r[iT])];
      const mk = `${t.tahun}-${String(t.bulan).padStart(2, '0')}`;
      const m = months.get(mk) || {key: mk, tahun: t.tahun, bulan: t.bulan, label: `${t.nama_bulan} ${t.tahun}`, value: 0, units: 0, orders: new Set()};
      m.value += r[iL]; m.units += r[iQ]; m.orders.add(r[iO]); months.set(mk, m);
      const y = years.get(t.tahun) || {tahun: t.tahun, value: 0, units: 0, orders: new Set(), months: new Set()};
      y.value += r[iL]; y.units += r[iQ]; y.orders.add(r[iO]); y.months.add(t.bulan); years.set(t.tahun, y);
    }
    const monthList = [...months.values()].sort((a, b) => a.key.localeCompare(b.key));
    const peak = monthList.reduce((a, b) => (b.value > a.value ? b : a));
    const firstDate = D.dim_tanggal[String(Math.min(...facts.map(r => r[iT])))];
    const lastDate = D.dim_tanggal[String(Math.max(...facts.map(r => r[iT])))];
    out['PB-01'] = {
      months: monthList,
      orders: new Set(facts.map((r) => r[iO])).size,
      years: [...years.values()].sort((a, b) => a.tahun - b.tahun).map((y) => ({
        tahun: y.tahun, value: y.value, units: y.units, orders: y.orders.size,
        months: y.months.size, partial: y.months.size < 12,
        partialNote: y.months.size < 12 ? `${y.months.size} bulan tercakup (data ${firstDate.tanggal} s/d ${lastDate.tanggal}), tahun parsial` : '12 bulan'
      })),
      peak: {label: peak.label, value: peak.value, orders: peak.orders.size}
    };

    // PB-02: kategori, subkategori, produk (dikelompokkan per natural ID lintas SCD2).
    const cats = new Map(), subs = new Map(), prods = new Map();
    let total = 0;
    for (const r of facts) {
      const p = D.dim_product[String(r[iP])];
      total += r[iL];
      const bump = (map, key, extra) => {
        const o = map.get(key) || Object.assign({value: 0, units: 0, orders: new Set()}, extra);
        o.value += r[iL]; o.units += r[iQ]; o.orders.add(r[iO]); map.set(key, o);
      };
      bump(cats, p.category_name, {});
      bump(subs, `${p.category_name}\u0000${p.subcategory_name}`, {category: p.category_name, sub: p.subcategory_name});
      bump(prods, p.product_id, {name: p.product_name, category: p.category_name, sub: p.subcategory_name, versions: new Set()});
      prods.get(p.product_id).versions.add(p.product_key);
    }
    const rank = (map) => [...map.values()].sort((a, b) => b.value - a.value || String(a.name || a.sub || '').localeCompare(String(b.name || b.sub || '')));
    out['PB-02'] = {
      total,
      categories: rank(cats).map((o) => ({name: [...cats.entries()].find(([, v]) => v === o)[0], value: o.value, units: o.units, orders: o.orders.size, share: o.value / total})),
      subcategories: rank(subs).map((o) => ({category: o.category, sub: o.sub, value: o.value, units: o.units, orders: o.orders.size})),
      products: rank(prods).map((o) => ({name: o.name, category: o.category, sub: o.sub, value: o.value, units: o.units, versions: o.versions.size}))
    };

    // PB-03: pelanggan anonim teratas (tanpa nama pribadi).
    const cust = new Map();
    let activeCustomers = new Set();
    for (const r of facts) {
      const c = D.dim_customer[String(r[iC])];
      if (c.customer_id === -1) continue;
      activeCustomers.add(c.customer_id);
      const o = cust.get(c.customer_id) || {id: c.customer_id, value: 0, orders: new Set()};
      o.value += r[iL]; o.orders.add(r[iO]); cust.set(c.customer_id, o);
    }
    const custList = [...cust.values()].sort((a, b) => b.value - a.value || a.id - b.id);
    out['PB-03'] = {
      activeCustomers: activeCustomers.size,
      totalValue: custList.reduce((a, o) => a + o.value, 0),
      top: custList.slice(0, 10).map((o, i) => ({rank: i + 1, id: o.id, value: o.value, orders: o.orders.size, aov: o.value / o.orders.size}))
    };

    // PB-04: grup dan wilayah terpisah.
    const groups = new Map(), territories = new Map();
    for (const r of facts) {
      const t = D.dim_territory[String(r[iTe])];
      const g = groups.get(t.territory_group) || {value: 0, orders: new Set()};
      g.value += r[iL]; g.orders.add(r[iO]); groups.set(t.territory_group, g);
      const o = territories.get(t.territory_name) || {name: t.territory_name, group: t.territory_group, value: 0, orders: new Set()};
      o.value += r[iL]; o.orders.add(r[iO]); territories.set(t.territory_name, o);
    }
    out['PB-04'] = {
      groups: [...groups.entries()].sort((a, b) => b[1].value - a[1].value).map(([name, o]) => ({name, value: o.value, orders: o.orders.size})),
      territories: [...territories.values()].sort((a, b) => b.value - a.value).map((o) => ({name: o.name, group: o.group, value: o.value, orders: o.orders.size}))
    };

    // PB-05: promosi per penawaran. Diskon tarif transaksi dan estimasi
    // program dihitung terpisah; keduanya bukan angka yang sama.
    const promo = new Map();
    let rateRows = 0, rateDetails = 0, rateValue = 0, txDiscount = 0, estimatedDiscount = 0;
    for (const r of facts) {
      const p = D.dim_promotion[String(r[iPr])];
      const key = p.description;
      const o = promo.get(key) || {description: p.description, type: p.type, category: p.category, discountPct: p.discount_pct, value: 0, details: 0, units: 0, orders: new Set(), txDiscount: 0, estimated: 0};
      const lineTxDiscount = r[iQ] * (r[ix('unit_price_scaled')] / SCALE) * (r[ix('unit_price_discount_scaled')] / SCALE) * SCALE;
      const lineEstimate = r[iL] * p.discount_pct;
      o.value += r[iL]; o.details++; o.units += r[iQ]; o.orders.add(r[iO]);
      o.txDiscount += lineTxDiscount; o.estimated += lineEstimate;
      txDiscount += lineTxDiscount; estimatedDiscount += lineEstimate;
      promo.set(key, o);
      if (r[ix('unit_price_discount_scaled')] > 0) { rateRows++; rateDetails++; rateValue += r[iL]; }
    }
    out['PB-05'] = {
      offers: [...promo.values()].sort((a, b) => b.value - a.value),
      positiveRateDetails: rateDetails,
      positiveRateValue: rateValue,
      transactionDiscountRows: rateRows,
      transactionDiscount: txDiscount,
      estimatedDiscount
    };

    // PB-06: status referensi kurs dan kode tujuan.
    const status = new Map(), codes = new Map();
    for (const r of facts) {
      const c = D.dim_currency[String(r[iCu])];
      const s = status.get(c.rate_status) || {value: 0, details: 0, orders: new Set()};
      s.value += r[iL]; s.details++; s.orders.add(r[iO]); status.set(c.rate_status, s);
      const k = `${c.rate_status}\u0000${c.to_currency_code}`;
      const q = codes.get(k) || {status: c.rate_status, code: c.to_currency_code, value: 0, orders: new Set()};
      q.value += r[iL]; q.orders.add(r[iO]); codes.set(k, q);
    }
    out['PB-06'] = {
      status: [...status.entries()].map(([name, o]) => ({name, value: o.value, details: o.details, orders: o.orders.size})),
      codes: [...codes.values()].sort((a, b) => b.value - a.value)
    };

    // PB-07: metode pengiriman (pemakaian saja).
    const ship = new Map();
    for (const r of facts) {
      const s = D.dim_ship_method[String(r[iS])];
      const o = ship.get(s.ship_method_name) || {name: s.ship_method_name, value: 0, details: 0, orders: new Set()};
      o.value += r[iL]; o.details++; o.orders.add(r[iO]); ship.set(s.ship_method_name, o);
    }
    const shipList = [...ship.values()].sort((a, b) => b.orders.size - a.orders.size);
    out['PB-07'] = {
      totalOrders: new Set(facts.map((r) => r[iO])).size,
      methods: shipList.map((o) => ({name: o.name, value: o.value, details: o.details, orders: o.orders.size}))
    };

    return out;
  }

  K02.pb = {list: PB, byLegacy, value, pct, intl, loadData, compute};
})();
