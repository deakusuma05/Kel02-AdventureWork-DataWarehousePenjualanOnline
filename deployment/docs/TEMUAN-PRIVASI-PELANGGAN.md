# Temuan Keamanan - Nama Pelanggan di JPivot

Tanggal: 2026-12-20. Status: **DIPERBAIKI dan diverifikasi ulang di runtime JPivot lokal**.

## Temuan
Query `kel02-03_query` (PB-03, pelanggan teratas) menampilkan **nama pelanggan asli** di
pivot JPivot, misalnya "Nichole Nara". Penyebabnya:

- `olap/schema.xml` (dan salinan terpasang `WEB-INF/queries/adventureworks_online_sales.xml`)
  menetapkan level Pelanggan dengan `nameColumn="customer_name"` dari tabel `dim_customer`.
- Tabel itu berisi nama pribadi asli. Dashboard statis aman karena memakai snapshot
  anonim, tetapi JPivot membaca DW live.

## Perbaikan
- Level Pelanggan sekarang memakai `nameColumn="customer_pseudonym"` dari
  `dim_customer_public`.
- `dim_customer_public` hanya mengekspos `customer_key`, `customer_id`, `customer_type`
  dan pseudonim deterministik `Pelanggan NNNNN` (tidak ada nama, akun, kota, provinsi).
- Akun baca-saja `kel02_local_olap_ro` hanya diberi SELECT atas view publik itu.
- `tests/pb-contract.sh` kini gagal bila `nameColumn="customer_name"` muncul lagi.

## Yang harus dilakukan pemilik saat instalasi
`dim_customer_public` adalah objek database. Skrip instalasi harus membuatnya (atau
memakai view setara) sebelum Tomcat dimulai, dengan hak yang sama seperti sumber lain.
Tanpa view itu, JPivot gagal memuat dimensi pelanggan (lebih baik gagal daripada bocor).

## Bukti
- Sebelum: `kel02-03_query` menampilkan "Nichole Nara" dan nama asli lain (log uji Playwright lokal).
- Sesudah (Tomcat lokal di-restart dengan schema baru): `kel02-03_query` menampilkan
  `Pelanggan 01302 13,295.38 5`, `Pelanggan 01133 13,294.27 5`, ... tanpa nama asli.
  Nilai dan jumlah pesanan tidak berubah, hanya labelnya.
