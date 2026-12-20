/* Kelompok 02 — halaman mengikuti navigasi, tanpa brand alternatif. */
'use strict';
(() => {
 const titles = {
    overview: ['Ringkasan penjualan online','Tren penjualan, pesanan, unit, dan kinerja AdventureWorks Online Sales (2011–2014).'],
   product: ['Produk dan pelanggan','Produk terlaris, kontribusi kategori, dan peringkat pelanggan anonim.'],
   market: ['Wilayah dan promosi','Distribusi grup regional, wilayah penjualan, serta rekonsiliasi program promosi.'],
    operations: ['Pengiriman dan kualitas kurs','Frekuensi metode pengiriman dan kelengkapan referensi CurrencyRateID.'],
    sankey: ['Aliran penjualan','Visualisasi aliran nilai penjualan lintas dimensi tanpa duplikasi join.'],
    whatif: ['Simulasi penjualan','Uji perubahan volume dan harga terhadap baseline historis secara hipotetis.'],
    orders: ['Daftar pesanan live','Telusuri pesanan unik dari API MySQL live tanpa menampilkan identitas pribadi pelanggan.'],
   olap: ['Eksplorasi OLAP','Integrasi native Mondrian + JPivot dan daftar query MDX resmi Kelompok 02.'],
   audit: ['Kualitas dan rekonsiliasi data','Validasi grain, referensi dimensi, privasi, dan konsistensi agregasi DW.']
 };
 function show(view){
  const parts=titles[view];if(!parts)return;
  const a=document.getElementById('kel02-hero-first');const b=document.getElementById('kel02-hero-accent');
  if(a)a.textContent=parts[0];if(b)b.textContent=parts[2]||'';
  const p=document.getElementById('page-subtitle');if(p)p.textContent=parts[1];
 }
 document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>show(btn.dataset.view)));
 show('overview');
})();
