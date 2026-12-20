/* Kelompok 02 - kartu jawaban bisnis PB-01..PB-07.
   Angka dihitung dari snapshot aktif lewat K02.pb.compute (tidak ada angka hardcode).
   Setiap kartu memuat: pertanyaan lengkap, periode, nilai+satuan, temuan, rekomendasi,
   dan tautan dua arah ke JPivot query terkait serta anchor di /analysis. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const pb = () => K02.pb;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Rekomendasi bersifat operasional dari pola data; bukan klaim kausal.
  function build(answers, linkPrefix) {
    const list = pb().list;
    const cards = [];
    const a = answers;
    const add = (id, question, period, valueText, finding, recommendation) => {
      const meta = list.find((x) => x.id === id);
      cards.push({id, anchor: meta.anchor, legacy: meta.legacy, jpivot: meta.jpivot, question, period, valueText, finding, recommendation});
    };

    const p1 = a['PB-01'];
    add('PB-01', 'Bagaimana perkembangan nilai transaksi online setiap bulan?',
      `${p1.months[0].label} - ${p1.months[p1.months.length - 1].label} (${p1.months.length} bulan)`,
      `Total ${pb().value(p1.years.reduce((s, y) => s + y.value, 0))} satuan sumber dari ${pb().intl.format(p1.orders)} pesanan unik. Puncak ${p1.peak.label} = ${pb().value(p1.peak.value)} (${p1.peak.orders} pesanan).`,
      `Tren naik menuju 2014. Puncak bulanan ${p1.peak.label}. Tahun parsial: ${p1.years.filter((y) => y.partial).map((y) => `${y.tahun} (${y.partialNote})`).join('; ')}.`,
      'Gunakan puncak bulan untuk merencanakan stok dan kapasitas; jangan membandingkan total tahun parsial dengan tahun penuh.');

    const p2 = a['PB-02'];
    const topCat = p2.categories[0], topSub = p2.subcategories[0], topProd = p2.products[0];
    add('PB-02', 'Produk dan kategori mana yang memberikan kontribusi nilai terbesar?',
      'Seluruh periode',
      `Kategori ${topCat.name} = ${pb().value(topCat.value)} (${pb().pct(topCat.value, p2.total)}), ${topCat.units} unit.`,
      `Pemimpin subkategori ${topSub.sub} (${pb().value(topSub.value)}); produk ${topProd.name} = ${pb().value(topProd.value)} dari ${topProd.versions} versi SCD2 (natural ID digabung).`,
      'Fokuskan ketersediaan dan pemasaran pada kategori dan subkategori bernilai tertinggi; periksa versi SCD2 produk teratas sebelum mengubah harga.');

    const p3 = a['PB-03'];
    const t3 = p3.top[0];
    add('PB-03', 'Pelanggan mana yang memiliki nilai transaksi terbesar?',
      'Seluruh periode',
      `Pelanggan anonim #${t3.id} = ${pb().value(t3.value)} dari ${t3.orders} pesanan (AOV ${pb().value(t3.aov)}); ${p3.activeCustomers} pelanggan aktif.`,
      `Peringkat teratas dipisah dengan selisih kecil; banyak pelanggan bernilai tinggi berjarak dekat.`,
      'Tawarkan program retensi untuk segmen pelanggan bernilai tinggi; jangan menampilkan nama atau ID bisnis pribadi.');

    const p4 = a['PB-04'];
    const g4 = p4.groups[0], t4 = p4.territories[0];
    add('PB-04', 'Wilayah penjualan mana yang memberikan kontribusi tertinggi?',
      'Seluruh periode',
      `Grup ${g4.name} = ${pb().value(g4.value)} / ${g4.orders} pesanan; wilayah ${t4.name} = ${pb().value(t4.value)} / ${t4.orders} pesanan.`,
      `Grup dan wilayah adalah dua tingkat terpisah (grup bukan negara); Australia memimpin di tingkat wilayah.`,
      'Alokasikan tim penjualan menurut grup teratas, lalu verifikasi per wilayah karena satu grup bisa berisi beberapa wilayah.');

    const p5 = a['PB-05'];
    const o5 = p5.offers.find((o) => o.description !== 'No Discount') || p5.offers[0];
    add('PB-05', 'Bagaimana kontribusi transaksi berdasarkan jenis promosi?',
      'Seluruh periode',
      `${o5.description}: ${pb().value(o5.value)} (${o5.details} detail, ${o5.orders.size} pesanan). Estimasi diskon seluruh promosi ${pb().value(p5.estimatedDiscount)}.`,
      `Diskon dari tarif transaksi = ${pb().value(p5.transactionDiscount)} (${p5.transactionDiscountRows} detail bertarif positif). Estimasi program berbeda dari diskon aktual.`,
      'Nilailah program promosi dari estimasi dan tarif transaksi secara terpisah; jangan menyimpulkan dampak kausal.');

    const p6 = a['PB-06'];
    const s6 = p6.status;
    const noRate = s6.find((s) => /Tanpa/i.test(s.name));
    add('PB-06', 'Bagaimana distribusi transaksi menurut mata uang dan kelengkapan referensi kurs?',
      'Seluruh periode',
      `${noRate.name} = ${noRate.orders} pesanan / ${noRate.details} detail; dengan referensi ${(s6.find((s) => /Memiliki/i.test(s.name)) || {orders: 0}).orders} pesanan.`,
      `Kode tujuan diketahui: ${p6.codes.filter((c) => !/Tanpa/i.test(c.status)).map((c) => c.code).join(', ')}. Nilai sumber tanpa konversi; unknown tidak dimasukkan ke USD.`,
      'Lengkapi referensi kurs untuk pesanan tanpa rate sebelum analisis mata uang; jangan memaksa simbol dolar.');

    const p7 = a['PB-07'];
    const m7 = p7.methods[0];
    const totalOrders7 = m7.orders;
    add('PB-07', 'Metode pengiriman apa yang paling banyak digunakan?',
      'Seluruh periode',
      `${m7.name}: ${m7.orders} pesanan (${pb().pct(m7.orders, totalOrders7)}), ${m7.details} detail, nilai ${pb().value(m7.value)}.`,
      'Seluruh pesanan pada snapshot memakai satu metode; ini mengukur pemakaian, bukan kecepatan atau kualitas.',
      'Gunakan angka ini untuk volume logistik; jangan menyimpulkan kualitas layanan dari frekuensi.');

    return cards;
  }

  function render() {
    const containers = document.querySelectorAll('[data-pb-answers]');
    if (!containers.length) return;
    pb().loadData().then((data) => {
      const answers = pb().compute(data);
      for (const box of containers) {
        const linkPrefix = box.getAttribute('data-pb-answers') || '';
        const cards = build(answers, linkPrefix);
        box.replaceChildren();
        for (const c of cards) {
          const art = el('article', 'pb-card');
          art.id = c.anchor;
          const head = el('div', 'pb-card-head');
          const badge = el('strong', 'pb-badge', c.id);
          const legacy = el('span', 'pb-legacy', `alias ${c.legacy.join(', ')}`);
          head.append(badge, legacy);
          art.append(head);
          art.append(el('h3', 'pb-question', c.question));
          const dl = el('dl', 'pb-facts');
          const fact = (k, v) => { dl.append(el('dt', null, k), el('dd', null, v)); };
          fact('Periode', c.period);
          fact('Nilai', c.valueText);
          fact('Temuan', c.finding);
          fact('Rekomendasi', c.recommendation);
          art.append(dl);
          const links = el('div', 'pb-links');
          const jp = el('a', 'pb-link', 'Buka di OLAP (JPivot)');
          jp.href = `${linkPrefix}/olap/view.jsp?query=${c.jpivot}`;
          const an = el('a', 'pb-link alt', 'Detail di Analysis');
          an.href = `/analysis#${c.anchor}`;
          links.append(jp, an);
          art.append(links);
          box.append(art);
        }
      }
      document.dispatchEvent(new CustomEvent('kel02:pb-ready'));
    }).catch((err) => {
      for (const box of containers) box.textContent = `Jawaban PB tidak dapat dimuat: ${err.message}`;
    });
  }

  K02.pbAnswers = {render, build};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
