/* Kelompok 02 — halaman mengikuti navigasi, tanpa brand alternatif. */
'use strict';
(() => {
 const titles = {
   overview: ['Ringkasan Penjualan Online','Rekapitulasi 60.398 baris detail dan 27.659 pesanan unik AdventureWorks (Mei 2011 – Juni 2014). Klik wilayah, kategori, atau tahun untuk cross-filter langsung.'],
   product: ['Produk & Pelanggan','Kontribusi kategori, peringkat produk lintas SCD2, dan daftar pelanggan aktif anonim (PB-02 & PB-03).'],
   market: ['Wilayah & Promosi','Perbandingan grup regional, wilayah penjualan, serta rekonsiliasi diskon aktual vs estimasi program (PB-04 & PB-05).'],
   operations: ['Pengiriman & Kualitas Kurs','Frekuensi metode pengiriman dan kelengkapan referensi CurrencyRateID (PB-06 & PB-07).'],
   sankey: ['Aliran Penjualan (Sankey)','Visualisasi aliran nilai penjualan lintas dimensi dengan konservasi aliran 100%.'],
   whatif: ['Simulasi What-if','Uji skenario perubahan volume dan harga terhadap baseline historis tanpa mengubah tabel fakta.'],
   orders: ['Daftar Pesanan Unik','Penelusuran 27.659 pesanan unik non-PII. Klik baris pesanan untuk membuka laci rincian produk.'],
   olap: ['OLAP Multidimensional','Integrasi Mondrian + JPivot native dan 9 query MDX resmi Kelompok 02.'],
   audit: ['Arsitektur & Rekonsiliasi DW','Star Schema interaktif, alur ETL Pentaho, audit Key -1, dan tabel rekonsiliasi SQL = MDX = Dashboard.']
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
