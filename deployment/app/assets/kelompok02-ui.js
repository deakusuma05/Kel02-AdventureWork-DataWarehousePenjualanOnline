/* Kelompok 02 — halaman mengikuti navigasi, tanpa brand alternatif. */
'use strict';
(() => {
 const titles = {
   overview: ['Ringkasan Penjualan Online','Ringkasan penjualan online AdventureWorks (Mei 2011–Juni 2014).'],
   product: ['Produk & Pelanggan','Kontribusi kategori, peringkat produk lintas SCD2, dan pelanggan aktif anonim (PB-02 & PB-03).'],
   market: ['Wilayah & Promosi','Perbandingan wilayah penjualan dan program promosi (PB-04 & PB-05).'],
   operations: ['Pengiriman & Referensi Kurs','Distribusi metode pengiriman dan kelengkapan kode kurs (PB-06 & PB-07).'],
   sankey: ['Aliran Penjualan (Sankey)','Alur penjualan dari kategori produk ke wilayah pembeli.'],
   whatif: ['Simulasi What-if','Simulasi perubahan volume dan harga terhadap data historis.'],
   orders: ['Daftar Pesanan Unik','Pencarian 27.659 pesanan unik (identitas pelanggan disamarkan).'],
   olap: ['OLAP Multidimensional','Tabel pivot Mondrian/JPivot dan 9 query MDX resmi Kelompok 02.'],
   audit: ['Arsitektur & Rekonsiliasi DW','Star Schema, alur ETL, audit Key -1, dan rekonsiliasi angka SQL = MDX = Dashboard.']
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
