/* Kelompok 02 - registry pertanyaan bisnis (PB) dan agregasi jawaban.
   Satu sumber untuk ID PB, anchor, alias Q lama, SQL pembanding, MDX, dan agregasi filterable.
   Memuat MySQL PDO live (/api/dashboard.php) lebih dahulu dengan fallback snapshot anonim berlabel. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const SCALE = 10000;

  const PB = [
    {
      id: 'PB-01', anchor: 'pb-01', legacy: ['Q1'], short: 'Tren Waktu',
      jpivot: 'kel02-01_query', api: 'tren',
      question: 'Bagaimana perkembangan nilai transaksi online setiap bulan?',
      sql: `-- PB-01: Perkembangan nilai transaksi online per bulan (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT d.tahun, d.kuartal, d.bulan, d.nama_bulan,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       SUM(f.order_qty) AS units,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM v_online_sales_cube f
JOIN dim_tanggal d ON d.tanggal_key = f.tanggal_key
GROUP BY d.tahun, d.kuartal, d.bulan, d.nama_bulan
ORDER BY d.tahun, d.bulan;`,
      mdx: `SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity], [Measures].[Distinct Orders]} ON COLUMNS,
  NON EMPTY [Tanggal.Kalender].[Bulan].Members ON ROWS
FROM [OnlineSalesCube]`
    },
    {
      id: 'PB-02', anchor: 'pb-02', legacy: ['Q2'], short: 'Analisis Produk',
      jpivot: 'kel02-02_query', api: 'produk_top',
      question: 'Produk dan kategori mana yang memberikan kontribusi nilai terbesar?',
      sql: `-- PB-02: Kontribusi nilai per kategori, subkategori dan produk (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT p.category_name, p.subcategory_name, p.product_id,
       MIN(p.product_name) AS product_name,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       SUM(f.order_qty) AS units,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM v_online_sales_cube f
JOIN dim_product p ON p.product_key = f.product_key
GROUP BY p.category_name, p.subcategory_name, p.product_id
ORDER BY SUM(f.line_total) DESC, p.product_id;`,
      mdx: `SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity]} ON COLUMNS,
  NON EMPTY TopCount([Produk.Katalog].[Produk].Members, 10, [Measures].[Sales Amount]) ON ROWS
FROM [OnlineSalesCube]`
    },
    {
      id: 'PB-03', anchor: 'pb-03', legacy: ['Q4'], short: 'Analisis Pelanggan',
      jpivot: 'kel02-03_query', api: 'pelanggan_top',
      question: 'Pelanggan mana yang memiliki nilai transaksi terbesar?',
      sql: `-- PB-03: Pelanggan anonim dengan nilai transaksi terbesar (READ-ONLY, non-PII)
USE adventureworks_dw_haura_bersih;
SELECT cp.customer_pseudonym,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       ROUND(SUM(f.line_total) / NULLIF(COUNT(DISTINCT f.sales_order_id), 0), 4) AS average_order_value
FROM v_online_sales_cube f
JOIN dim_customer c ON c.customer_key = f.customer_key
JOIN dim_customer_public cp ON cp.customer_key = c.customer_key
WHERE c.customer_id <> -1
GROUP BY c.customer_key, cp.customer_pseudonym
ORDER BY SUM(f.line_total) DESC
LIMIT 10;`,
      mdx: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS,
  NON EMPTY TopCount([Pelanggan.Profil].[Pelanggan].Members, 10, [Measures].[Sales Amount]) ON ROWS
FROM [OnlineSalesCube]`
    },
    {
      id: 'PB-04', anchor: 'pb-04', legacy: ['Q3'], short: 'Analisis Wilayah',
      jpivot: 'kel02-04_query', api: 'wilayah',
      question: 'Wilayah penjualan mana yang memberikan kontribusi tertinggi?',
      sql: `-- PB-04: Kontribusi per wilayah penjualan & grup regional (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT t.territory_group, t.country_code, t.territory_id, t.territory_name,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM v_online_sales_cube f
JOIN dim_territory t ON t.territory_key = f.territory_key
GROUP BY t.territory_group, t.country_code, t.territory_id, t.territory_name
ORDER BY SUM(f.line_total) DESC, t.territory_id;`,
      mdx: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS,
  NON EMPTY [Wilayah.Geografi].[Wilayah].Members ON ROWS
FROM [OnlineSalesCube]`
    },
    {
      id: 'PB-05', anchor: 'pb-05', legacy: ['Q5'], short: 'Analisis Promosi',
      jpivot: 'kel02-05_query', api: 'promosi',
      question: 'Bagaimana kontribusi transaksi berdasarkan jenis promosi?',
      sql: `-- PB-05: Kontribusi promosi — diskon aktual & estimasi dipisah (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT p.category, p.type, p.special_offer_id, p.description,
       COUNT(*) AS details,
       ROUND(SUM(f.line_total), 4) AS sales_amount,
       SUM(f.order_qty) AS units,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
       ROUND(SUM(f.order_qty * f.unit_price * f.unit_price_discount), 4) AS discount_from_transaction_rate,
       ROUND(SUM(f.estimated_promo_discount_value), 4) AS estimated_promo_discount
FROM v_online_sales_cube f
JOIN dim_promotion p ON p.promotion_key = f.promotion_key
GROUP BY p.category, p.type, p.special_offer_id, p.description
ORDER BY SUM(f.line_total) DESC, p.special_offer_id;`,
      mdx: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders], [Measures].[Estimated Promo Discount]} ON COLUMNS,
  NON EMPTY [Promosi.Penawaran].[Penawaran].Members ON ROWS
FROM [OnlineSalesCube]`
    },
    {
      id: 'PB-06', anchor: 'pb-06', legacy: ['Q7', 'Q7b'], short: 'Mata Uang & Kurs',
      jpivot: 'kel02-06_query', api: 'kurs',
      question: 'Bagaimana distribusi transaksi menurut mata uang dan kelengkapan referensi kurs?',
      sql: `-- PB-06: Distribusi mata uang tujuan & kelengkapan referensi kurs (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT c.rate_status, c.to_currency_code,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
       COUNT(*) AS details,
       ROUND(SUM(f.line_total), 4) AS sales_amount
FROM v_online_sales_cube f
JOIN v_dim_currency_cube c ON c.currency_key = f.currency_key
GROUP BY c.rate_status, c.to_currency_code
ORDER BY c.rate_status, SUM(f.line_total) DESC;`,
      mdx: `SELECT {[Measures].[Distinct Orders], [Measures].[Sales Amount]} ON COLUMNS,
  NON EMPTY [Kurs.Referensi].[Status Kurs].Members ON ROWS
FROM [OnlineSalesCube]`
    },
    {
      id: 'PB-07', anchor: 'pb-07', legacy: ['Q6'], short: 'Metode Pengiriman',
      jpivot: 'kel02-07_query', api: 'kirim',
      question: 'Metode pengiriman apa yang paling banyak digunakan?',
      sql: `-- PB-07: Frekuensi penggunaan metode pengiriman (READ-ONLY)
USE adventureworks_dw_haura_bersih;
SELECT s.ship_method_id, s.ship_method_name,
       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
       COUNT(*) AS details,
       SUM(f.order_qty) AS units,
       ROUND(SUM(f.line_total), 4) AS sales_amount
FROM v_online_sales_cube f
JOIN dim_ship_method s ON s.ship_method_key = f.ship_method_key
GROUP BY s.ship_method_id, s.ship_method_name
ORDER BY COUNT(DISTINCT f.sales_order_id) DESC, s.ship_method_id;`,
      mdx: `SELECT {[Measures].[Distinct Orders], [Measures].[Sales Amount]} ON COLUMNS,
  NON EMPTY [Pengiriman.Layanan].[Metode].Members ON ROWS
FROM [OnlineSalesCube]`
    }
  ];
  const byLegacy = new Map();
  PB.forEach((item) => item.legacy.forEach((q) => byLegacy.set(q, item)));

  const intl = new Intl.NumberFormat('id-ID');
  const dec2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dec1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
  const value = (scaled) => dec2.format((Number(scaled) || 0) / SCALE);
  const pct = (part, whole) => (whole ? `${dec1.format((100 * part) / whole)}%` : '0%');

  let dataPromise = null;
  let sourceMode = 'snapshot';

  function loadData() {
    if (dataPromise) return dataPromise;
    if (K02.shell && typeof K02.shell.loadWarehouseData === 'function') {
      dataPromise = K02.shell.loadWarehouseData().then(({ data, mode }) => {
        sourceMode = mode;
        K02.pb.sourceMode = mode;
        return data;
      }).catch((err) => {
        dataPromise = null;
        throw err;
      });
      return dataPromise;
    }
    const url = K02.dataUrl || '/assets/data/snapshot-anonymized.json';
    dataPromise = fetch(url, { credentials: 'same-origin' })
      .then((res) => { if (!res.ok) throw new Error(`snapshot ${res.status}`); return res.json(); })
      .catch((err) => { dataPromise = null; throw err; });
    return dataPromise;
  }

  function filterFacts(data, filters = {}) {
    const C = data.fact_columns;
    const iT = C.indexOf('tanggal_key'), iP = C.indexOf('product_key'), iTe = C.indexOf('territory_key');
    const D = data.dimensions;
    const year = filters.year ? String(filters.year) : '';
    const region = filters.region || '';
    const category = filters.category || '';
    if (!year && !region && !category) return data.facts;
    return data.facts.filter((r) => {
      if (year && String(D.dim_tanggal[String(r[iT])]?.tahun) !== year) return false;
      if (region && D.dim_territory[String(r[iTe])]?.territory_name !== region) return false;
      if (category && D.dim_product[String(r[iP])]?.category_name !== category) return false;
      return true;
    });
  }

  function compute(data, filters = {}) {
    const C = data.fact_columns;
    const ix = (n) => C.indexOf(n);
    const iO = ix('sales_order_id'), iT = ix('tanggal_key'), iP = ix('product_key'),
      iC = ix('customer_key'), iTe = ix('territory_key'), iPr = ix('promotion_key'),
      iCu = ix('currency_key'), iS = ix('ship_method_key'), iQ = ix('order_qty'),
      iL = ix('line_total_scaled'), iUP = ix('unit_price_scaled'), iUD = ix('unit_price_discount_scaled');
    const D = data.dimensions;
    const facts = filterFacts(data, filters);
    const out = { _meta: { factCount: facts.length, filters } };
    if (!facts.length) {
      for (const item of PB) out[item.id] = { empty: true };
      return out;
    }

    // PB-01: waktu (bulanan, kuartalan, tahunan)
    const months = new Map(), quarters = new Map(), years = new Map();
    let minT = Infinity, maxT = -Infinity;
    const totalOrdersAll = new Set();
    let totalUnitsAll = 0, totalRevAll = 0;
    for (const r of facts) {
      const tk = r[iT];
      if (tk < minT) minT = tk;
      if (tk > maxT) maxT = tk;
      const t = D.dim_tanggal[String(tk)];
      const mk = `${t.tahun}-${String(t.bulan).padStart(2, '0')}`;
      const m = months.get(mk) || { key: mk, tahun: t.tahun, kuartal: t.kuartal, bulan: t.bulan, label: `${t.nama_bulan} ${t.tahun}`, value: 0, units: 0, orders: new Set() };
      m.value += r[iL]; m.units += r[iQ]; m.orders.add(r[iO]); months.set(mk, m);

      const qk = `${t.tahun}-Q${t.kuartal}`;
      const q = quarters.get(qk) || { key: qk, tahun: t.tahun, kuartal: t.kuartal, value: 0, units: 0, orders: new Set() };
      q.value += r[iL]; q.units += r[iQ]; q.orders.add(r[iO]); quarters.set(qk, q);

      const y = years.get(t.tahun) || { tahun: t.tahun, value: 0, units: 0, orders: new Set(), months: new Set() };
      y.value += r[iL]; y.units += r[iQ]; y.orders.add(r[iO]); y.months.add(t.bulan); years.set(t.tahun, y);

      totalOrdersAll.add(r[iO]); totalUnitsAll += r[iQ]; totalRevAll += r[iL];
    }
    const monthList = [...months.values()].sort((a, b) => a.key.localeCompare(b.key))
      .map((m) => ({ ...m, orderCount: m.orders.size }));
    const peak = monthList.reduce((a, b) => (b.value > a.value ? b : a));
    const firstDate = D.dim_tanggal[String(minT)];
    const lastDate = D.dim_tanggal[String(maxT)];
    out['PB-01'] = {
      total: totalRevAll,
      units: totalUnitsAll,
      orders: totalOrdersAll.size,
      months: monthList,
      quarters: [...quarters.values()].sort((a, b) => a.key.localeCompare(b.key)).map((q) => ({ ...q, orderCount: q.orders.size })),
      years: [...years.values()].sort((a, b) => a.tahun - b.tahun).map((y) => ({
        tahun: y.tahun, value: y.value, units: y.units, orders: y.orders.size,
        months: y.months.size, partial: y.months.size < 12,
        partialNote: y.months.size < 12 ? `${y.months.size} bulan (${firstDate.tanggal} s/d ${lastDate.tanggal}), parsial` : '12 bulan penuh'
      })),
      peak: { label: peak.label, key: peak.key, value: peak.value, orders: peak.orderCount, units: peak.units },
      firstDate: firstDate.tanggal, lastDate: lastDate.tanggal
    };

    // PB-02: kategori, subkategori, produk
    const cats = new Map(), subs = new Map(), prods = new Map();
    let total = 0;
    for (const r of facts) {
      const p = D.dim_product[String(r[iP])];
      total += r[iL];
      const bump = (map, key, extra) => {
        const o = map.get(key) || Object.assign({ value: 0, units: 0, orders: new Set() }, extra);
        o.value += r[iL]; o.units += r[iQ]; o.orders.add(r[iO]); map.set(key, o);
      };
      bump(cats, p.category_name, { name: p.category_name });
      bump(subs, `${p.category_name}\u0000${p.subcategory_name}`, { category: p.category_name, sub: p.subcategory_name });
      bump(prods, p.product_id, { id: p.product_id, name: p.product_name, category: p.category_name, sub: p.subcategory_name, versions: new Set() });
      prods.get(p.product_id).versions.add(p.product_key);
    }
    const rank = (map) => [...map.values()].sort((a, b) => b.value - a.value || String(a.name || a.sub || '').localeCompare(String(b.name || b.sub || '')));
    out['PB-02'] = {
      total,
      units: totalUnitsAll,
      categories: rank(cats).map((o) => ({ name: o.name, value: o.value, units: o.units, orders: o.orders.size, share: o.value / total })),
      subcategories: rank(subs).map((o) => ({ category: o.category, sub: o.sub, value: o.value, units: o.units, orders: o.orders.size, share: o.value / total })),
      products: rank(prods).map((o) => ({ id: o.id, name: o.name, category: o.category, sub: o.sub, value: o.value, units: o.units, orders: o.orders.size, versions: o.versions.size, share: o.value / total }))
    };

    // PB-03: pelanggan anonim teratas + distribusi frekuensi
    const cust = new Map();
    const activeCustomers = new Set();
    for (const r of facts) {
      const c = D.dim_customer[String(r[iC])];
      if (!c || c.customer_id === -1) continue;
      activeCustomers.add(c.customer_id);
      const o = cust.get(c.customer_id) || { id: c.customer_id, label: c.customer_name || `Pelanggan #${c.customer_id}`, value: 0, units: 0, orders: new Set() };
      o.value += r[iL]; o.units += r[iQ]; o.orders.add(r[iO]); cust.set(c.customer_id, o);
    }
    const custList = [...cust.values()].sort((a, b) => b.value - a.value || a.id - b.id);
    const repeatCount = custList.filter((o) => o.orders.size >= 2).length;
    const vipCount = custList.filter((o) => o.value > 10000 * SCALE).length;
    out['PB-03'] = {
      activeCustomers: activeCustomers.size,
      repeatCount,
      vipCount,
      totalValue: custList.reduce((a, o) => a + o.value, 0),
      avgAov: totalOrdersAll.size ? totalRevAll / totalOrdersAll.size : 0,
      top: custList.slice(0, 15).map((o, i) => ({ rank: i + 1, id: o.id, label: `${o.label} (#${o.id})`, value: o.value, units: o.units, orders: o.orders.size, aov: o.value / o.orders.size }))
    };

    // PB-04: grup & wilayah
    const groups = new Map(), territories = new Map();
    for (const r of facts) {
      const t = D.dim_territory[String(r[iTe])];
      const g = groups.get(t.territory_group) || { value: 0, units: 0, orders: new Set() };
      g.value += r[iL]; g.units += r[iQ]; g.orders.add(r[iO]); groups.set(t.territory_group, g);
      const o = territories.get(t.territory_name) || { name: t.territory_name, group: t.territory_group, country: t.country_code || '', value: 0, units: 0, orders: new Set() };
      o.value += r[iL]; o.units += r[iQ]; o.orders.add(r[iO]); territories.set(t.territory_name, o);
    }
    out['PB-04'] = {
      total: totalRevAll,
      groups: [...groups.entries()].sort((a, b) => b[1].value - a[1].value).map(([name, o]) => ({ name, value: o.value, units: o.units, orders: o.orders.size, share: o.value / totalRevAll })),
      territories: [...territories.values()].sort((a, b) => b.value - a.value).map((o) => ({ name: o.name, group: o.group, country: o.country, value: o.value, units: o.units, orders: o.orders.size, share: o.value / totalRevAll }))
    };

    // PB-05: promosi
    const promo = new Map();
    let rateRows = 0, rateValue = 0, txDiscount = 0, estimatedDiscount = 0, taggedSales = 0;
    for (const r of facts) {
      const p = D.dim_promotion[String(r[iPr])];
      const key = p.description;
      const o = promo.get(key) || { description: p.description, type: p.type, category: p.category, discountPct: Number(p.discount_pct) || 0, value: 0, details: 0, units: 0, orders: new Set(), txDiscount: 0, estimated: 0 };
      const lineTxDiscount = r[iQ] * (r[iUP] / SCALE) * (r[iUD] / SCALE) * SCALE;
      const lineEstimate = r[iL] * (Number(p.discount_pct) || 0);
      o.value += r[iL]; o.details++; o.units += r[iQ]; o.orders.add(r[iO]);
      o.txDiscount += lineTxDiscount; o.estimated += lineEstimate;
      txDiscount += lineTxDiscount; estimatedDiscount += lineEstimate;
      if ((Number(p.discount_pct) || 0) > 0) taggedSales += r[iL];
      promo.set(key, o);
      if (r[iUD] > 0) { rateRows++; rateValue += r[iL]; }
    }
    out['PB-05'] = {
      total: totalRevAll,
      taggedSales,
      offers: [...promo.values()].sort((a, b) => b.value - a.value).map((o) => ({ ...o, orderCount: o.orders.size })),
      positiveRateDetails: rateRows,
      positiveRateValue: rateValue,
      transactionDiscountRows: rateRows,
      transactionDiscount: txDiscount,
      estimatedDiscount
    };

    // PB-06: mata uang & status referensi kurs
    const status = new Map(), codes = new Map();
    for (const r of facts) {
      const c = D.dim_currency[String(r[iCu])];
      const s = status.get(c.rate_status) || { value: 0, details: 0, orders: new Set() };
      s.value += r[iL]; s.details++; s.orders.add(r[iO]); status.set(c.rate_status, s);
      const k = `${c.rate_status}\u0000${c.to_currency_code}`;
      const q = codes.get(k) || { status: c.rate_status, code: c.to_currency_code, value: 0, details: 0, orders: new Set() };
      q.value += r[iL]; q.details++; q.orders.add(r[iO]); codes.set(k, q);
    }
    out['PB-06'] = {
      totalOrders: totalOrdersAll.size,
      total: totalRevAll,
      status: [...status.entries()].map(([name, o]) => ({ name, value: o.value, details: o.details, orders: o.orders.size })),
      codes: [...codes.values()].sort((a, b) => b.value - a.value).map((o) => ({ ...o, orderCount: o.orders.size }))
    };

    // PB-07: metode pengiriman + tren tahunan pengiriman
    const ship = new Map(), shipByYear = new Map();
    for (const r of facts) {
      const s = D.dim_ship_method[String(r[iS])];
      const d = D.dim_tanggal[String(r[iT])];
      const o = ship.get(s.ship_method_name) || { name: s.ship_method_name, value: 0, units: 0, details: 0, orders: new Set() };
      o.value += r[iL]; o.units += r[iQ]; o.details++; o.orders.add(r[iO]); ship.set(s.ship_method_name, o);
      const yk = `${d.tahun}|${s.ship_method_name}`;
      const sy = shipByYear.get(yk) || { tahun: d.tahun, method: s.ship_method_name, value: 0, units: 0, details: 0, orders: new Set() };
      sy.value += r[iL]; sy.units += r[iQ]; sy.details++; sy.orders.add(r[iO]); shipByYear.set(yk, sy);
    }
    const shipList = [...ship.values()].sort((a, b) => b.orders.size - a.orders.size);
    out['PB-07'] = {
      totalOrders: totalOrdersAll.size,
      total: totalRevAll,
      methods: shipList.map((o) => ({ name: o.name, value: o.value, units: o.units, details: o.details, orders: o.orders.size })),
      byYear: [...shipByYear.values()].sort((a, b) => a.tahun - b.tahun).map((o) => ({ ...o, orderCount: o.orders.size }))
    };

    return out;
  }

  K02.pb = { list: PB, byLegacy, value, pct, intl, loadData, compute, get sourceMode() { return sourceMode; }, set sourceMode(v) { sourceMode = v; } };
})();
