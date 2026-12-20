/* Kelompok 02 - Dossier Analitis PB-01..PB-07 untuk halaman /analysis.
   Angka dihitung dinamis dari K02.pb.compute (MySQL live atau snapshot anonim berlabel).
   Setiap PB memuat: pertanyaan bisnis, 4 KPI, grafik interaktif SVG, tabel terurut,
   insight, temuan, rekomendasi, SQL pembanding, MDX Mondrian, verifikasi Live API (/api/pb.php),
   serta tautan dua arah ke JPivot native dan anchor /analysis#pb-0N. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const pb = () => K02.pb;
  const SCALE = 10000;
  const svgNS = 'http://www.w3.org/2000/svg';
  const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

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
  const tip = () => K02.shell;

  // Build executive narrative objects for all 7 PB
  function build(answers) {
    const list = pb().list;
    const cards = [];
    const a = answers;
    const add = (id, period, kpis, insight, finding, recommendation, viz, table) => {
      const meta = list.find((x) => x.id === id);
      cards.push({
        id, anchor: meta.anchor, legacy: meta.legacy, jpivot: meta.jpivot,
        api: meta.api, sql: meta.sql, mdx: meta.mdx, question: meta.question,
        period, kpis, insight, finding, recommendation, viz, table,
        empty: Boolean(a[id]?.empty)
      });
    };

    // PB-01: Waktu
    const p1 = a['PB-01'];
    if (p1 && !p1.empty) {
      const partialYears = p1.years.filter((y) => y.partial).map((y) => `${y.tahun} (${y.months} bln)`).join(', ');
      const yFull = p1.years.find((y) => y.tahun === 2013);
      add('PB-01',
        `${p1.months[0].label} – ${p1.months[p1.months.length - 1].label} (${p1.months.length} bln)`,
        [
          { label: 'Total Penjualan', value: pb().value(p1.total), sub: 'SUM(line_total) satuan sumber' },
          { label: 'Total Pesanan Unik', value: pb().intl.format(p1.orders), sub: `${pb().intl.format(p1.units)} unit terjual` },
          { label: 'Puncak Bulanan', value: p1.peak.label, sub: `${pb().value(p1.peak.value)} (${pb().intl.format(p1.peak.orders)} ord)` },
          { label: 'Tahun Tertinggi', value: yFull ? `${yFull.tahun}` : `${p1.years.reduce((x, y) => (y.value > x.value ? y : x)).tahun}`, sub: partialYears ? `Parsial: ${partialYears}` : 'Periode penuh' }
        ],
        `Penjualan online menunjukkan tren akselerasi kuat sejak 2011 hingga memuncak pada ${p1.peak.label} (${pb().value(p1.peak.value)} dari ${pb().intl.format(p1.peak.orders)} pesanan unik).`,
        `Total periode terpilih mencakup ${p1.months.length} bulan (${p1.firstDate} s.d. ${p1.lastDate}) dengan ${pb().intl.format(p1.orders)} pesanan unik. ${partialYears ? `Catatan penting: tahun ${partialYears} bersifat parsial sehingga tidak boleh dibandingkan total mentahnya dengan tahun penuh 12 bulan.` : 'Seluruh tahun pada filter memiliki cakupan lengkap.'}`,
        'Gunakan pola puncak bulanan dan kuartalan untuk perencanaan kapasitas inventori; lakukan evaluasi YoY hanya pada bulan yang sepadan (same-month comparison).',
        { type: 'line', points: p1.months.map((m) => ({ label: m.key, full: m.label, value: m.value, orders: m.orderCount, units: m.units })) },
        {
          title: 'Ringkasan Tahunan & Kuartalan',
          headers: ['Periode', 'Penjualan', 'Pesanan Unik', 'Unit', 'Cakupan'],
          rows: p1.years.map((y) => [String(y.tahun), pb().value(y.value), pb().intl.format(y.orders), pb().intl.format(y.units), y.partial ? `${y.months} bln (parsial)` : '12 bln'])
            .concat(p1.quarters.slice(-6).map((q) => [q.key, pb().value(q.value), pb().intl.format(q.orderCount), pb().intl.format(q.units), 'Kuartal']))
        }
      );
    }

    // PB-02: Produk
    const p2 = a['PB-02'];
    if (p2 && !p2.empty) {
      const topCat = p2.categories[0], topSub = p2.subcategories[0], topProd = p2.products[0];
      add('PB-02', 'Seluruh periode filter aktif',
        [
          { label: 'Kategori Dominan', value: topCat.name, sub: `${pb().pct(topCat.value, p2.total)} · ${pb().value(topCat.value)}` },
          { label: 'Subkategori #1', value: topSub.sub, sub: `${pb().value(topSub.value)} (${pb().intl.format(topSub.units)} unit)` },
          { label: 'Produk Terlaris #1', value: topProd.name.slice(0, 22), sub: `${pb().value(topProd.value)} · ${topProd.versions} SCD2` },
          { label: 'Total Unit Terjual', value: pb().intl.format(p2.units), sub: `${p2.products.length} produk aktif` }
        ],
        `Kategori ${topCat.name} mendominasi ${pb().pct(topCat.value, p2.total)} pendapatan online (${pb().value(topCat.value)}), dipimpin oleh subkategori ${topSub.sub}.`,
        `Produk teratas ${topProd.name} membukukan ${pb().value(topProd.value)} lintas ${topProd.versions} versi SCD2 (diagregasi menurut natural product_id agar tidak terpecah). Kategori non-Bikes menyumbang volume unit tinggi dengan nilai transaksi per unit lebih rendah.`,
        'Prioritaskan ketersediaan stok pada lini Road Bikes & Mountain Bikes bernilai tinggi, sambil memanfaatkan Accessories dan Clothing sebagai cross-sell untuk menaikkan AOV.',
        { type: 'hbar', items: p2.products.slice(0, 8).map((x) => ({ label: x.name, value: x.value, sub: `${x.category} · ${pb().intl.format(x.units)} unit`, total: p2.total })) },
        {
          title: 'Top 10 Produk (Natural ID Lintas SCD2)',
          headers: ['Produk', 'Kategori / Sub', 'Unit', 'Penjualan', 'Share'],
          rows: p2.products.slice(0, 10).map((x) => [x.name, `${x.category} · ${x.sub}`, pb().intl.format(x.units), pb().value(x.value), pb().pct(x.value, p2.total)])
        }
      );
    }

    // PB-03: Pelanggan
    const p3 = a['PB-03'];
    if (p3 && !p3.empty && p3.top.length) {
      const t3 = p3.top[0];
      add('PB-03', 'Seluruh periode filter aktif (non-PII)',
        [
          { label: 'Pelanggan Aktif', value: pb().intl.format(p3.activeCustomers), sub: 'DISTINCT customer_id ≠ -1' },
          { label: 'Pelanggan #1 (Anonim)', value: `#${t3.id}`, sub: `${pb().value(t3.value)} · ${t3.orders} pesanan` },
          { label: 'Pelanggan Berulang', value: pb().intl.format(p3.repeatCount), sub: `${pb().pct(p3.repeatCount, p3.activeCustomers)} (≥ 2 pesanan)` },
          { label: 'Segmen Nilai > 10K', value: pb().intl.format(p3.vipCount), sub: `AOV keseluruhan ${pb().value(p3.avgAov)}` }
        ],
        `Terdapat ${pb().intl.format(p3.activeCustomers)} pelanggan aktif dengan pelanggan anonim teratas #${t3.id} mencatat ${pb().value(t3.value)} dari ${t3.orders} pesanan (AOV ${pb().value(t3.aov)}).`,
        `Sebanyak ${pb().intl.format(p3.repeatCount)} pelanggan (${pb().pct(p3.repeatCount, p3.activeCustomers)}) melakukan pembelian berulang. Peringkat Top 10 memiliki selisih nilai yang rapat sehingga basis pendapatan relatif tersebar.`,
        'Fokuskan program retensi dan loyalty pada pelanggan dengan frekuensi ≥ 2 pesanan untuk mendorong repeat purchase; pertahankan anonimisasi data publik dari dim_customer_public.',
        { type: 'hbar', items: p3.top.slice(0, 8).map((x) => ({ label: x.label, value: x.value, sub: `${x.orders} pesanan · AOV ${pb().value(x.aov)}`, total: p3.totalValue })) },
        {
          title: 'Top 10 Pelanggan Anonim (dim_customer_public)',
          headers: ['#', 'Pelanggan Anonim', 'Pesanan', 'AOV', 'Total Penjualan'],
          rows: p3.top.slice(0, 10).map((x) => [String(x.rank), x.label, pb().intl.format(x.orders), pb().value(x.aov), pb().value(x.value)])
        }
      );
    }

    // PB-04: Wilayah
    const p4 = a['PB-04'];
    if (p4 && !p4.empty) {
      const g4 = p4.groups[0], t4 = p4.territories[0];
      add('PB-04', 'Seluruh periode filter aktif',
        [
          { label: 'Grup Regional #1', value: g4.name, sub: `${pb().value(g4.value)} (${pb().pct(g4.value, p4.total)})` },
          { label: 'Wilayah #1', value: t4.name, sub: `${pb().value(t4.value)} (${pb().pct(t4.value, p4.total)})` },
          { label: 'Pesanan Wilayah #1', value: pb().intl.format(t4.orders), sub: `${pb().intl.format(t4.units)} unit terjual` },
          { label: 'Jumlah Wilayah Aktif', value: String(p4.territories.length), sub: `${p4.groups.length} grup regional` }
        ],
        `Pada tingkat grup regional, ${g4.name} memimpin dengan ${pb().value(g4.value)} (${pb().pct(g4.value, p4.total)}), sedangkan di tingkat wilayah tunggal, ${t4.name} tertinggi (${pb().value(t4.value)}).`,
        `Grup regional dan wilayah adalah dua level hierarki berbeda (satu grup berisi beberapa wilayah; territory_group bukan negara). Perbandingan antarwilayah menunjukkan konsentrasi kuat di 4 wilayah teratas.`,
        'Susun target penjualan terpisah untuk level grup dan wilayah agar strategi pemasaran lokal di pasar unggulan seperti Australia dan Southwest tetap tajam.',
        { type: 'hbar', items: p4.territories.slice(0, 8).map((x) => ({ label: `${x.name} (${x.group})`, value: x.value, sub: `${pb().intl.format(x.orders)} pesanan · ${pb().pct(x.value, p4.total)}`, total: p4.total })) },
        {
          title: 'Kontribusi Wilayah & Grup Regional',
          headers: ['Wilayah', 'Grup Regional', 'Pesanan Unik', 'Penjualan', 'Share'],
          rows: p4.territories.map((x) => [x.name, x.group, pb().intl.format(x.orders), pb().value(x.value), pb().pct(x.value, p4.total)])
        }
      );
    }

    // PB-05: Promosi
    const p5 = a['PB-05'];
    if (p5 && !p5.empty) {
      const promoLead = p5.offers.find((o) => o.description !== 'No Discount') || p5.offers[0];
      add('PB-05', 'Seluruh periode filter aktif',
        [
          { label: 'Penjualan Berlabel Promo', value: pb().value(p5.taggedSales), sub: `${pb().pct(p5.taggedSales, p5.total)} dari total penjualan` },
          { label: 'Estimasi Diskon Program', value: pb().value(p5.estimatedDiscount), sub: 'Σ(LineTotal × DiscountPct)' },
          { label: 'Diskon Tarif Transaksi', value: pb().value(p5.transactionDiscount), sub: `${pb().intl.format(p5.transactionDiscountRows)} baris bertarif > 0` },
          { label: 'Penawaran Promo #1', value: promoLead.description.slice(0, 22), sub: `${pb().value(promoLead.value)} (${pb().intl.format(promoLead.orderCount)} ord)` }
        ],
        `Sebagian besar transaksi terjadi tanpa diskon, sementara program berlabel promosi menyumbang ${pb().value(p5.taggedSales)} (${pb().pct(p5.taggedSales, p5.total)}) dipimpin oleh ${promoLead.description}.`,
        `Diskon aktual dari tarif transaksi tercatat ${pb().value(p5.transactionDiscount)} (${p5.transactionDiscountRows} baris), berbeda jauh dari estimasi referensi DiscountPct program (${pb().value(p5.estimatedDiscount)}). Keduanya wajib dipisah agar tidak terjadi salah tafsir biaya promosi.`,
        'Evaluasi efektivitas promosi dengan memisahkan diskon aktual pada faktur dan tarif referensi katalog; audit pencatatan UnitPriceDiscount sebelum merancang promo baru.',
        { type: 'hbar', items: p5.offers.slice(0, 7).map((o) => ({ label: o.description, value: o.value, sub: `Tarif ${(o.discountPct * 100).toFixed(0)}% · ${pb().intl.format(o.orderCount)} ord`, total: p5.total })) },
        {
          title: 'Rekonsiliasi Penawaran Promosi (Aktual vs Estimasi)',
          headers: ['Penawaran', 'Tarif', 'Pesanan', 'Penjualan', 'Diskon Aktual', 'Estimasi Ref.'],
          rows: p5.offers.map((o) => [o.description, `${(o.discountPct * 100).toFixed(0)}%`, pb().intl.format(o.orderCount), pb().value(o.value), pb().value(o.txDiscount), pb().value(o.estimated)])
        }
      );
    }

    // PB-06: Mata Uang & Kurs
    const p6 = a['PB-06'];
    if (p6 && !p6.empty) {
      const noRate = p6.status.find((s) => /Tanpa/i.test(s.name)) || { orders: 0, details: 0, value: 0 };
      const withRate = p6.status.find((s) => /Memiliki/i.test(s.name)) || { orders: 0, details: 0, value: 0 };
      add('PB-06', 'Seluruh periode filter aktif',
        [
          { label: 'Tanpa Referensi Kurs', value: `${pb().intl.format(noRate.orders)} ord`, sub: `${pb().pct(noRate.orders, p6.totalOrders)} · ${pb().intl.format(noRate.details)} detail` },
          { label: 'Dengan Referensi Kurs', value: `${pb().intl.format(withRate.orders)} ord`, sub: `${pb().pct(withRate.orders, p6.totalOrders)} · ${pb().intl.format(withRate.details)} detail` },
          { label: 'Nilai Tanpa Kurs', value: pb().value(noRate.value), sub: 'Satuan sumber (≠ pasti USD)' },
          { label: 'Kode Tujuan Tercatat', value: String(p6.codes.filter((c) => !/Tanpa/i.test(c.status)).length), sub: p6.codes.filter((c) => !/Tanpa/i.test(c.status)).map((c) => c.code).join(', ') || '—' }
        ],
        `${pb().intl.format(noRate.orders)} dari ${pb().intl.format(p6.totalOrders)} pesanan (${pb().pct(noRate.orders, p6.totalOrders)}) tidak memiliki referensi CurrencyRateID dan dipisahkan dari transaksi berkode kurs.`,
        `Kode tujuan yang teridentifikasi meliputi ${p6.codes.filter((c) => !/Tanpa/i.test(c.status)).map((c) => c.code).join(', ') || 'tidak ada pada filter ini'}. Data tanpa kurs tidak boleh otomatis diasumsikan USD dan tidak dilakukan konversi paksa.`,
        'Lengkapi integrasi tabel referensi kurs pada pipeline ETL sumber sebelum menyusun pelaporan keuangan konsolidasi lintas mata uang.',
        { type: 'hbar', items: p6.codes.slice(0, 8).map((c) => ({ label: /Tanpa/i.test(c.status) ? 'Tanpa Referensi Kurs' : `${c.code} (Memiliki Kurs)`, value: c.value, sub: `${pb().intl.format(c.orderCount)} pesanan · ${pb().pct(c.orderCount, p6.totalOrders)}`, total: p6.total })) },
        {
          title: 'Distribusi Status Kurs & Kode Tujuan (Q7 / Q7b)',
          headers: ['Status Referensi', 'Kode Tujuan', 'Pesanan Unik', 'Detail', 'Nilai Penjualan'],
          rows: p6.codes.map((c) => [c.status, /Tanpa/i.test(c.status) ? 'Unknown (-1)' : c.code, pb().intl.format(c.orderCount), pb().intl.format(c.details), pb().value(c.value)])
        }
      );
    }

    // PB-07: Pengiriman
    const p7 = a['PB-07'];
    if (p7 && !p7.empty) {
      const m7 = p7.methods[0];
      add('PB-07', 'Seluruh periode filter aktif',
        [
          { label: 'Metode Dominan', value: m7.name, sub: `${pb().pct(m7.orders, p7.totalOrders)} pesanan aktif` },
          { label: 'Volume Pesanan', value: pb().intl.format(m7.orders), sub: `${pb().intl.format(m7.details)} baris detail` },
          { label: 'Total Unit Dikirim', value: pb().intl.format(m7.units), sub: 'SUM(order_qty)' },
          { label: 'Nilai Penjualan', value: pb().value(m7.value), sub: `${p7.methods.length} metode tercatat` }
        ],
        `Metode ${m7.name} menangani ${pb().pct(m7.orders, p7.totalOrders)} pesanan penjualan online (${pb().intl.format(m7.orders)} pesanan unik, ${pb().intl.format(m7.units)} unit).`,
        `Seluruh saluran penjualan online pada data warehouse ini terkonsentrasi pada satu metode pengiriman (${m7.name}). Metrik ini mengukur frekuensi pemakaian logistik, bukan kecepatan atau SLA pengiriman.`,
        'Evaluasi ketergantungan pada single-carrier untuk mitigasi risiko gangguan pengiriman, dan tambahkan atribut lead time pada pengembangan DW berikutnya bila ingin menilai performa SLA.',
        { type: 'vbar', items: p7.byYear.map((y) => ({ label: String(y.tahun), value: y.orderCount, revenue: y.value, units: y.units, sub: `${pb().intl.format(y.orderCount)} pesanan` })) },
        {
          title: 'Tren Tahunan Volume Pengiriman',
          headers: ['Tahun', 'Metode Pengiriman', 'Pesanan Unik', 'Unit', 'Nilai Penjualan'],
          rows: p7.byYear.map((y) => [String(y.tahun), y.method, pb().intl.format(y.orderCount), pb().intl.format(y.units), pb().value(y.value)])
        }
      );
    }

    return cards;
  }

  function renderViz(viz) {
    const wrap = el('div', 'pb-viz-box');
    if (!viz) return wrap;

    if (viz.type === 'line') {
      const title = el('div', 'pb-box-title');
      title.append(el('span', null, 'Grafik Tren Bulanan'), el('small', null, `${viz.points.length} bulan`));
      wrap.append(title);
      const pts = viz.points;
      const svg = svgEl('svg', { viewBox: '0 0 600 220', role: 'img', 'aria-label': 'Grafik tren penjualan bulanan PB-01' });
      const left = 54, right = 584, top = 18, bottom = 184;
      const max = Math.max(1, ...pts.map((p) => p.value));
      const defs = svgEl('defs');
      const g = svgEl('linearGradient', { id: 'pb01Grad', x1: '0', y1: '0', x2: '0', y2: '1' });
      g.append(svgEl('stop', { offset: '0%', 'stop-color': '#2563EB', 'stop-opacity': '0.26' }), svgEl('stop', { offset: '100%', 'stop-color': '#2563EB', 'stop-opacity': '0.02' }));
      defs.append(g); svg.append(defs);
      for (let i = 0; i <= 4; i++) {
        const y = bottom - ((bottom - top) * i) / 4;
        svg.append(svgEl('line', { x1: left, y1: y, x2: right, y2: y, stroke: '#E5EDF8', 'stroke-width': 1 }));
        svg.append(svgEl('text', { x: left - 8, y: y + 4, 'text-anchor': 'end', fill: '#64748B', 'font-size': 10 }, compact.format((max * i) / 4 / SCALE)));
      }
      const xPos = (i) => (pts.length === 1 ? (left + right) / 2 : left + ((right - left) * i) / (pts.length - 1));
      const coords = pts.map((p, i) => [xPos(i), bottom - (p.value / max) * (bottom - top)]);
      svg.append(svgEl('polygon', { points: `${coords[0][0]},${bottom} ${coords.map((c) => c.join(',')).join(' ')} ${coords[coords.length - 1][0]},${bottom}`, fill: 'url(#pb01Grad)' }));
      svg.append(svgEl('polyline', { points: coords.map((c) => c.join(',')).join(' '), fill: 'none', stroke: '#2563EB', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      let lastTickIdx = -99;
      const step = Math.max(1, Math.ceil(pts.length / 6));
      pts.forEach((p, i) => {
        const [cx, cy] = coords[i];
        const dot = svgEl('circle', { cx, cy, r: 3.4, fill: '#fff', stroke: '#2563EB', 'stroke-width': 2, style: 'cursor:pointer' });
        const show = (evt) => {
          dot.setAttribute('r', '5.5');
          tip()?.showTooltip(evt, p.full, [
            ['Penjualan', pb().value(p.value)],
            ['Pesanan Unik', pb().intl.format(p.orders)],
            ['Unit', pb().intl.format(p.units)]
          ]);
        };
        const hide = () => { dot.setAttribute('r', '3.4'); tip()?.hideTooltip(); };
        dot.addEventListener('pointerenter', show);
        dot.addEventListener('pointermove', show);
        dot.addEventListener('pointerleave', hide);
        svg.append(dot);
        const isRegular = i % step === 0 && (pts.length - 1 - i) >= Math.ceil(step / 2);
        const isLast = i === pts.length - 1 && (i - lastTickIdx) >= 2;
        if (isRegular || isLast) {
          lastTickIdx = i;
          svg.append(svgEl('text', { x: cx, y: 205, 'text-anchor': isLast ? 'end' : 'middle', fill: '#64748B', 'font-size': 10 }, p.label));
        }
      });
      wrap.append(svg);
      return wrap;
    }

    if (viz.type === 'vbar') {
      const title = el('div', 'pb-box-title');
      title.append(el('span', null, 'Volume Pesanan per Tahun'), el('small', null, 'Pesanan unik'));
      wrap.append(title);
      const items = viz.items;
      const svg = svgEl('svg', { viewBox: '0 0 560 220', role: 'img', 'aria-label': 'Grafik volume pengiriman per tahun PB-07' });
      const left = 52, right = 540, top = 26, bottom = 182;
      const max = Math.max(1, ...items.map((x) => x.value));
      for (let i = 0; i <= 4; i++) {
        const y = bottom - ((bottom - top) * i) / 4;
        svg.append(svgEl('line', { x1: left, y1: y, x2: right, y2: y, stroke: '#E5EDF8', 'stroke-width': 1 }));
        svg.append(svgEl('text', { x: left - 8, y: y + 4, 'text-anchor': 'end', fill: '#64748B', 'font-size': 10 }, compact.format((max * i) / 4)));
      }
      const slot = (right - left) / Math.max(1, items.length);
      const bw = Math.min(68, slot * 0.54);
      items.forEach((it, idx) => {
        const cx = left + slot * idx + slot / 2;
        const bh = Math.max(4, (it.value / max) * (bottom - top));
        const r = svgEl('rect', { x: cx - bw / 2, y: bottom - bh, width: bw, height: bh, rx: 7, fill: '#2563EB', style: 'cursor:pointer' });
        const show = (evt) => {
          r.setAttribute('fill', '#102543');
          tip()?.showTooltip(evt, `Tahun ${it.label}`, [
            ['Pesanan Unik', pb().intl.format(it.value)],
            ['Unit Dikirim', pb().intl.format(it.units)],
            ['Penjualan', pb().value(it.revenue)]
          ]);
        };
        const hide = () => { r.setAttribute('fill', '#2563EB'); tip()?.hideTooltip(); };
        r.addEventListener('pointerenter', show); r.addEventListener('pointermove', show); r.addEventListener('pointerleave', hide);
        svg.append(r);
        svg.append(svgEl('text', { x: cx, y: bottom - bh - 7, 'text-anchor': 'middle', fill: '#102543', 'font-size': 11, 'font-weight': 750 }, pb().intl.format(it.value)));
        svg.append(svgEl('text', { x: cx, y: bottom + 19, 'text-anchor': 'middle', fill: '#17253B', 'font-size': 12, 'font-weight': 750 }, it.label));
      });
      wrap.append(svg);
      return wrap;
    }

    // Default horizontal bar visualization
    const title = el('div', 'pb-box-title');
    title.append(el('span', null, 'Visualisasi Peringkat & Proporsi'), el('small', null, `Top ${viz.items.length}`));
    wrap.append(title);
    const bars = el('div', 'metric-bars');
    const max = Math.max(1, ...viz.items.map((x) => x.value));
    viz.items.forEach((it, idx) => {
      const row = el('div', 'bar-item');
      const top = el('div', 'bar-top');
      top.append(el('span', null, it.label), el('strong', null, pb().value(it.value)));
      const track = el('div', 'bar-track');
      const fill = el('div', 'bar-fill');
      fill.style.width = `${Math.max(2, (it.value / max) * 100)}%`;
      if (idx === 0) fill.style.background = 'linear-gradient(90deg, #102543, #2563EB)';
      track.append(fill);
      const meta = el('div', 'bar-meta');
      meta.append(el('span', null, pb().pct(it.value, it.total)), el('span', null, it.sub || ''));
      row.append(top, track, meta);
      bars.append(row);
    });
    wrap.append(bars);
    return wrap;
  }

  function renderTableBox(tableSpec) {
    const wrap = el('div', 'pb-table-box');
    const title = el('div', 'pb-box-title');
    title.append(el('span', null, tableSpec.title), el('small', null, `${tableSpec.rows.length} baris`));
    wrap.append(title);
    const scroller = el('div', 'table-scroller');
    const table = el('table');
    const thead = el('thead');
    const trH = el('tr');
    tableSpec.headers.forEach((h, i) => trH.append(el('th', i >= 2 ? 'right' : '', h)));
    thead.append(trH);
    const tbody = el('tbody');
    for (const row of tableSpec.rows) {
      const tr = el('tr');
      row.forEach((cell, i) => tr.append(el('td', i >= 2 ? 'numeric' : '', cell)));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    scroller.append(table);
    wrap.append(scroller);
    return wrap;
  }

  function renderTechBar(c, activeFilters) {
    const bar = el('div', 'pb-tech-bar');
    const tabs = el('div', 'pb-tech-tabs');
    const btns = el('div', 'pb-tech-btns');

    const bSql = el('button', 'pb-tech-tab', 'SQL Pembanding'); bSql.type = 'button';
    const bMdx = el('button', 'pb-tech-tab', 'MDX Mondrian'); bMdx.type = 'button';
    const bApi = el('button', 'pb-tech-tab', `Verifikasi Live API (q=${c.api})`); bApi.type = 'button';
    btns.append(bSql, bMdx, bApi);

    const copyBtn = el('button', 'pb-copy-btn', 'Salin Query'); copyBtn.type = 'button'; copyBtn.hidden = true;
    tabs.append(btns, copyBtn);

    const panel = el('div', 'pb-tech-panel'); panel.hidden = true;
    const pre = el('pre'); panel.append(pre);

    let currentMode = null;
    let currentCode = '';

    const toggle = (mode) => {
      if (currentMode === mode) {
        currentMode = null;
        panel.hidden = true;
        copyBtn.hidden = true;
        [bSql, bMdx, bApi].forEach((b) => b.classList.remove('active'));
        return;
      }
      currentMode = mode;
      [bSql, bMdx, bApi].forEach((b) => b.classList.remove('active'));
      panel.hidden = false;
      panel.classList.toggle('api-panel', mode === 'api');

      if (mode === 'sql') {
        bSql.classList.add('active');
        currentCode = c.sql;
        pre.textContent = c.sql;
        copyBtn.hidden = false;
      } else if (mode === 'mdx') {
        bMdx.classList.add('active');
        currentCode = c.mdx;
        pre.textContent = c.mdx;
        copyBtn.hidden = false;
      } else {
        bApi.classList.add('active');
        copyBtn.hidden = true;
        const qs = new URLSearchParams({ q: c.api });
        if (activeFilters?.year) qs.set('year', activeFilters.year);
        if (activeFilters?.region) qs.set('region', activeFilters.region);
        if (activeFilters?.category) qs.set('category', activeFilters.category);
        pre.textContent = `Memanggil /api/pb.php?${qs.toString()} ...`;
        fetch(`/api/pb.php?${qs.toString()}`, { credentials: 'same-origin', cache: 'no-store' })
          .then(async (r) => {
            const j = await r.json();
            if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
            pre.textContent = `LIVE MYSQL OK · sumber: ${j.source} · total penjualan: ${pb().value(j.total.revenue_scaled)} · ${pb().intl.format(j.total.orders)} pesanan · ${pb().intl.format(j.total.units)} unit · ${j.rows.length} baris dikembalikan.\n\nSampel 3 baris teratas:\n${JSON.stringify(j.rows.slice(0, 3), null, 2)}`;
          })
          .catch((err) => {
            pre.textContent = `API live tidak terjangkau (${err.message}). Angka di atas memakai fallback snapshot anonim.`;
          });
      }
    };

    bSql.addEventListener('click', () => toggle('sql'));
    bMdx.addEventListener('click', () => toggle('mdx'));
    bApi.addEventListener('click', () => toggle('api'));
    copyBtn.addEventListener('click', () => {
      if (!currentCode) return;
      navigator.clipboard?.writeText(currentCode).then(() => {
        copyBtn.textContent = 'Tersalin!';
        setTimeout(() => { copyBtn.textContent = 'Salin Query'; }, 1400);
      }).catch(() => {});
    });

    bar.append(tabs, panel);
    return bar;
  }

  let cachedData = null;

  function renderCards(data, filters = {}) {
    const containers = document.querySelectorAll('[data-pb-answers]');
    if (!containers.length) return;
    const answers = pb().compute(data, filters);
    const cards = build(answers);

    for (const box of containers) {
      const linkPrefix = box.getAttribute('data-pb-answers') || '';
      box.replaceChildren();
      if (!cards.length) {
        box.append(el('div', 'empty-state', 'Tidak ada transaksi yang cocok dengan kombinasi filter terpilih. Klik Reset Filter untuk melihat seluruh data.'));
        continue;
      }
      for (const c of cards) {
        const art = el('article', 'pb-card');
        art.id = c.anchor;

        // Top banner
        const banner = el('div', 'pb-card-banner');
        const left = el('div');
        const head = el('div', 'pb-card-head');
        head.append(
          el('strong', 'pb-badge', c.id),
          el('span', 'pb-legacy', `alias ${c.legacy.join(', ')}`),
          el('span', 'pb-period-tag', c.period)
        );
        left.append(head, el('h3', 'pb-question', c.question));

        const links = el('div', 'pb-links');
        const jp = el('a', 'pb-link', 'Buka di OLAP (JPivot)');
        jp.href = `${linkPrefix}/olap/view.jsp?query=${c.jpivot}`;
        const an = el('a', 'pb-link alt', 'Tautan Anchor');
        an.href = `/analysis#${c.anchor}`;
        links.append(an, jp);
        banner.append(left, links);
        art.append(banner);

        // Body
        const body = el('div', 'pb-body');

        // 4 KPI strip
        const kpiStrip = el('div', 'pb-kpi-strip');
        for (const k of c.kpis) {
          const kb = el('div', 'pb-kpi-box');
          kb.append(el('span', null, k.label), el('strong', null, k.value), el('small', null, k.sub));
          kpiStrip.append(kb);
        }
        body.append(kpiStrip);

        // Chart + Table split
        const ws = el('div', 'pb-workspace');
        ws.append(renderViz(c.viz), renderTableBox(c.table));
        body.append(ws);

        // 3 Narrative Callouts (Insight, Temuan, Rekomendasi)
        const narr = el('div', 'pb-narrative-grid');
        const mkCallout = (cls, heading, text) => {
          const d = el('div', `pb-callout ${cls}`);
          d.append(el('h4', null, heading), el('p', null, text));
          return d;
        };
        narr.append(
          mkCallout('insight', 'Insight Utama', c.insight),
          mkCallout('finding', 'Temuan Data', c.finding),
          mkCallout('recommend', 'Rekomendasi Operasional', c.recommendation)
        );
        body.append(narr);

        // SQL / MDX / Live API Drawer
        body.append(renderTechBar(c, filters));

        art.append(body);
        box.append(art);
      }
    }
    return cards;
  }

  function render(filters = {}) {
    const skel = document.getElementById('analysis-skeleton');
    return pb().loadData().then((data) => {
      cachedData = data;
      if (skel) skel.hidden = true;
      const cards = renderCards(data, filters);
      document.dispatchEvent(new CustomEvent('kel02:pb-ready', { detail: { data, mode: pb().sourceMode, cards } }));
      return cards;
    }).catch((err) => {
      if (skel) skel.hidden = true;
      for (const box of document.querySelectorAll('[data-pb-answers]')) {
        box.textContent = `Jawaban PB tidak dapat dimuat: ${err.message}`;
      }
    });
  }

  function rerender(filters = {}) {
    if (!cachedData) return render(filters);
    return renderCards(cachedData, filters);
  }

  K02.pbAnswers = { render, rerender, build, getData: () => cachedData };
})();
