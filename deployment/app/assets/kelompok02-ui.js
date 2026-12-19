/* Kelompok 02 — halaman mengikuti navigasi, tanpa brand alternatif. */
'use strict';
(() => {
 const titles = {
    overview: ['Ringkasan penjualan online','Tren penjualan, pesanan, unit, dan kualitas data snapshot anonim.'],
   product: ['Produk dan pelanggan','Produk terlaris, kontribusi kategori, dan pelanggan anonim.'],
   market: ['Wilayah dan promosi','Distribusi wilayah serta estimasi nilai program promosi.'],
    operations: ['Pengiriman dan kualitas kurs','Metode pengiriman dan kelengkapan referensi CurrencyRateID.'],
    sankey: ['Aliran penjualan','Lihat hubungan nilai penjualan dari wilayah ke kategori produk dan metode pengiriman.'],
    whatif: ['Simulasi penjualan','Uji perubahan volume dan harga terhadap baseline historis. Hasilnya hipotetis dan tidak mengubah data.'],
    orders: ['Daftar pesanan live','Telusuri pesanan unik dari API MySQL live tanpa menampilkan nama, ID bisnis, atau nomor akun pelanggan.'],
   olap: ['Eksplorasi OLAP','Drill-down snapshot dan pemeriksaan koneksi Mondrian XMLA.'],
   audit: ['Kualitas dan rekonsiliasi data','Validasi grain, referensi dimensi, dan hasil agregasi.']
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
