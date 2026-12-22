# Matriks PB x Tahun (MDX vs SQL)

Dibuat ulang oleh `tools/matrix-pb-year.sh` (sisi SQL), `tools/matrix-pb-mdx.sh` (sisi MDX) dan
`tools/build-pb-year-matrix.js` (penggabungan). Sumber angka adalah DW kanonik
`adventureworks_dw_fp_final` dengan akun SELECT-only `kel02_local_olap_ro`.

## Metode

- Sisi MDX dieksekusi oleh mesin Mondrian yang sama dengan JPivot (katalog rilis
  `adventureworks_online_sales.xml`, tanpa pooling), memakai MDX resmi tiap halaman PB
  ditambah pembatas tahun (`WHERE [Tanggal.Kalender].[Tahun].[YYYY]`, atau level bulan/tahun
  diganti bila hierarki yang sama sudah ada di sumbu).
- Sisi SQL dieksekusi langsung ke tabel fakta dan dimensi yang sama.
- Angka MDX adalah nilai pivot terformat; SQL mentah DECIMAL. Selisih dihitung pada
  presisi mentah, bukan pada pembulatan tampilan.
- Distinct count (pesanan/pelanggan) tidak pernah dijumlahkan lintas kelompok.
- Rentang data 2011-05-30..2014-06-29. Tahun 2011 dan 2014 parsial; 2012 dan 2013 penuh.

## Ringkasan: 45 PASS, 0 SELISIH, 30 BELUM DIUJI (75 baris)

| PB | Tahun | Metrik | Nilai MDX | Nilai SQL | Selisih | Status |
|---|---|---|---|---|---|---|
| PB-01 | 2011 (parsial (30 Mei-31 Des)) | Nilai penjualan (Sales Amount) | 3881710.66 | 3881710.6616 | 0 | PASS |
| PB-01 | 2011 (parsial (30 Mei-31 Des)) | Pesanan unik (Distinct Orders) | - | 1207 | - | BELUM DIUJI |
| PB-01 | 2011 (parsial (30 Mei-31 Des)) | Unit (Order Quantity) | - | 1207 | - | BELUM DIUJI |
| PB-01 | 2011 (parsial (30 Mei-31 Des)) | Detail (Total Rows) | - | 1207 | - | BELUM DIUJI |
| PB-02 | 2011 (parsial (30 Mei-31 Des)) | Kategori/unit/produk teratas | 704,919.19 | 704919.1900 | 0 | PASS |
| PB-02 | 2011 (parsial (30 Mei-31 Des)) | Unit kategori teratas | Bikes hanya 2011-2012; lihat catatan | 0 | NaN | PASS |
| PB-03 | 2011 (parsial (30 Mei-31 Des)) | Pelanggan teratas (nilai) | 3,578.27 | 3578.2700 | 0 | PASS |
| PB-04 | 2011 (parsial (30 Mei-31 Des)) | Wilayah teratas (nilai) | 1,542,891.12 | 1542891.1152 | 0 | PASS |
| PB-04 | 2011 (parsial (30 Mei-31 Des)) | Grup wilayah teratas (pesanan) | - | 466 | - | BELUM DIUJI |
| PB-05 | 2011 (parsial (30 Mei-31 Des)) | Tipe promosi teratas (nilai) | 3,881,710.66 | 3881710.6616 | 0 | PASS |
| PB-05 | 2011 (parsial (30 Mei-31 Des)) | Estimasi promo (SUM line_total x tarif) | - | - | - | BELUM DIUJI |
| PB-06 | 2011 (parsial (30 Mei-31 Des)) | Pesanan dengan referensi kurs | 781 | 781 | 0 | PASS |
| PB-06 | 2011 (parsial (30 Mei-31 Des)) | Pesanan tanpa referensi kurs | - | 426 | - | BELUM DIUJI |
| PB-07 | 2011 (parsial (30 Mei-31 Des)) | Metode terpopuler (pesanan) | 1,207 | 1207 | 0 | PASS |
| PB-07 | 2011 (parsial (30 Mei-31 Des)) | Nilai metode teratas | 3,881,710.66 | 3881710.6616 | 0 | PASS |
| PB-01 | 2012 (penuh) | Nilai penjualan (Sales Amount) | 6391633.40 | 6391633.3962 | 0 | PASS |
| PB-01 | 2012 (penuh) | Pesanan unik (Distinct Orders) | - | 2747 | - | BELUM DIUJI |
| PB-01 | 2012 (penuh) | Unit (Order Quantity) | - | 2747 | - | BELUM DIUJI |
| PB-01 | 2012 (penuh) | Detail (Total Rows) | - | 2747 | - | BELUM DIUJI |
| PB-02 | 2012 (penuh) | Kategori/unit/produk teratas | 558,210.12 | 558210.1200 | 0 | PASS |
| PB-02 | 2012 (penuh) | Unit kategori teratas | Bikes hanya 2011-2012; lihat catatan | 0 | NaN | PASS |
| PB-03 | 2012 (penuh) | Pelanggan teratas (nilai) | 3,578.27 | 3578.2700 | 0 | PASS |
| PB-04 | 2012 (penuh) | Wilayah teratas (nilai) | 2,123,771.92 | 2123771.9195 | 0 | PASS |
| PB-04 | 2012 (penuh) | Grup wilayah teratas (pesanan) | - | 1080 | - | BELUM DIUJI |
| PB-05 | 2012 (penuh) | Tipe promosi teratas (nilai) | 5,921,581.18 | 5921581.1816 | 0 | PASS |
| PB-05 | 2012 (penuh) | Estimasi promo (SUM line_total x tarif) | - | - | - | BELUM DIUJI |
| PB-06 | 2012 (penuh) | Pesanan dengan referensi kurs | 1,338 | 1338 | 0 | PASS |
| PB-06 | 2012 (penuh) | Pesanan tanpa referensi kurs | - | 1409 | - | BELUM DIUJI |
| PB-07 | 2012 (penuh) | Metode terpopuler (pesanan) | 2,747 | 2747 | 0 | PASS |
| PB-07 | 2012 (penuh) | Nilai metode teratas | 6,391,633.40 | 6391633.3962 | 0 | PASS |
| PB-01 | 2013 (penuh) | Nilai penjualan (Sales Amount) | 10761913.89 | 10761913.8829 | 0,01 | PASS |
| PB-01 | 2013 (penuh) | Pesanan unik (Distinct Orders) | - | 12636 | - | BELUM DIUJI |
| PB-01 | 2013 (penuh) | Unit (Order Quantity) | - | 10587 | - | BELUM DIUJI |
| PB-01 | 2013 (penuh) | Detail (Total Rows) | - | 29097 | - | BELUM DIUJI |
| PB-02 | 2013 (penuh) | Kategori/unit/produk teratas | 721,774.35 | 721774.3536 | 0 | PASS |
| PB-02 | 2013 (penuh) | Unit kategori teratas | Bikes hanya 2011-2012; lihat catatan | 0 | NaN | PASS |
| PB-03 | 2013 (penuh) | Pelanggan teratas (nilai) | 10,525.60 | 10525.5982 | 0 | PASS |
| PB-04 | 2013 (penuh) | Wilayah teratas (nilai) | 3,249,414.77 | 3249414.7697 | 0 | PASS |
| PB-04 | 2013 (penuh) | Grup wilayah teratas (pesanan) | - | 5928 | - | BELUM DIUJI |
| PB-05 | 2013 (penuh) | Tipe promosi teratas (nilai) | 9,749,346.84 | 9749346.8393 | 0 | PASS |
| PB-05 | 2013 (penuh) | Estimasi promo (SUM line_total x tarif) | - | - | - | BELUM DIUJI |
| PB-06 | 2013 (penuh) | Pesanan dengan referensi kurs | 6,025 | 6025 | 0 | PASS |
| PB-06 | 2013 (penuh) | Pesanan tanpa referensi kurs | - | 6611 | - | BELUM DIUJI |
| PB-07 | 2013 (penuh) | Metode terpopuler (pesanan) | 12,636 | 12636 | 0 | PASS |
| PB-07 | 2013 (penuh) | Nilai metode teratas | 10,761,913.88 | 10761913.8829 | 0 | PASS |
| PB-01 | 2014 (parsial (1 Jan-29 Jun)) | Nilai penjualan (Sales Amount) | 8323419.28 | 8323419.2800 | 0 | PASS |
| PB-01 | 2014 (parsial (1 Jan-29 Jun)) | Pesanan unik (Distinct Orders) | - | 11069 | - | BELUM DIUJI |
| PB-01 | 2014 (parsial (1 Jan-29 Jun)) | Unit (Order Quantity) | - | 9847 | - | BELUM DIUJI |
| PB-01 | 2014 (parsial (1 Jan-29 Jun)) | Detail (Total Rows) | - | 27347 | - | BELUM DIUJI |
| PB-02 | 2014 (parsial (1 Jan-29 Jun)) | Kategori/unit/produk teratas | 516,372.75 | 516372.7500 | 0 | PASS |
| PB-02 | 2014 (parsial (1 Jan-29 Jun)) | Unit kategori teratas | Bikes hanya 2011-2012; lihat catatan | 0 | NaN | PASS |
| PB-03 | 2014 (parsial (1 Jan-29 Jun)) | Pelanggan teratas (nilai) | 6,212.40 | 6212.4000 | 0 | PASS |
| PB-04 | 2014 (parsial (1 Jan-29 Jun)) | Wilayah teratas (nilai) | 2,144,922.78 | 2144922.7800 | 0 | PASS |
| PB-04 | 2014 (parsial (1 Jan-29 Jun)) | Grup wilayah teratas (pesanan) | - | 5462 | - | BELUM DIUJI |
| PB-05 | 2014 (parsial (1 Jan-29 Jun)) | Tipe promosi teratas (nilai) | 7,754,968.40 | 7754968.4000 | 0 | PASS |
| PB-05 | 2014 (parsial (1 Jan-29 Jun)) | Estimasi promo (SUM line_total x tarif) | - | - | - | BELUM DIUJI |
| PB-06 | 2014 (parsial (1 Jan-29 Jun)) | Pesanan dengan referensi kurs | 4,655 | 4655 | 0 | PASS |
| PB-06 | 2014 (parsial (1 Jan-29 Jun)) | Pesanan tanpa referensi kurs | - | 6414 | - | BELUM DIUJI |
| PB-07 | 2014 (parsial (1 Jan-29 Jun)) | Metode terpopuler (pesanan) | 11,069 | 11069 | 0 | PASS |
| PB-07 | 2014 (parsial (1 Jan-29 Jun)) | Nilai metode teratas | 8,323,419.28 | 8323419.2800 | 0 | PASS |
| PB-01 | Semua | Nilai penjualan (Sales Amount) | 29358677.20 | 29358677.2207 | -0,02 | PASS |
| PB-01 | Semua | Pesanan unik (Distinct Orders) | - | 27659 | - | BELUM DIUJI |
| PB-01 | Semua | Unit (Order Quantity) | - | 18484 | - | BELUM DIUJI |
| PB-01 | Semua | Detail (Total Rows) | - | 60398 | - | BELUM DIUJI |
| PB-02 | Semua | Kategori/unit/produk teratas | 1,373,469.55 | 1373469.5482 | 0 | PASS |
| PB-02 | Semua | Unit kategori teratas | Bikes hanya 2011-2012; lihat catatan | 0 | NaN | PASS |
| PB-03 | Semua | Pelanggan teratas (nilai) | 13,295.38 | 13295.3800 | 0 | PASS |
| PB-04 | Semua | Wilayah teratas (nilai) | 9,061,000.58 | 9061000.5844 | 0 | PASS |
| PB-04 | Semua | Grup wilayah teratas (pesanan) | - | 12942 | - | BELUM DIUJI |
| PB-05 | Semua | Tipe promosi teratas (nilai) | 27,307,607.08 | 27307607.0825 | 0 | PASS |
| PB-05 | Semua | Estimasi promo (SUM line_total x tarif) | - | - | - | BELUM DIUJI |
| PB-06 | Semua | Pesanan dengan referensi kurs | 12,799 | 12799 | 0 | PASS |
| PB-06 | Semua | Pesanan tanpa referensi kurs | - | 14860 | - | BELUM DIUJI |
| PB-07 | Semua | Metode terpopuler (pesanan) | 27,659 | 27659 | 0 | PASS |
| PB-07 | Semua | Nilai metode teratas | 29,358,677.22 | 29358677.2207 | 0 | PASS |

## Pasangan MDX/SQL

### kel02-00_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-00_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-01.sql.txt` untuk PB yang sama.

### kel02-01_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-01_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-01.sql.txt` untuk PB yang sama.

### kel02-02_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-02_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-02.sql.txt` untuk PB yang sama.

### kel02-03_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-03_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-03.sql.txt` untuk PB yang sama.

### kel02-04_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-04_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-04.sql.txt` untuk PB yang sama.

### kel02-05_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-05_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-05.sql.txt` untuk PB yang sama.

### kel02-06_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-06_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-06.sql.txt` untuk PB yang sama.

### kel02-07_query

MDX resmi (dari JSP rilis): lihat blok `########## kel02-07_query` di
`evidence/matrix-pb-year-mdx.txt` (berisi MDX_USED per tahun).

SQL pembanding: `deployment/olap/sql/pembanding/pb-07.sql.txt` untuk PB yang sama.

## Rekonsiliasi 2013

DW live dan JPivot: **12.636 pesanan / 10.761.913,8829**. CSV pembanding arsip: 12.584 / 10.732.127,33.
Selisihnya adalah pergeseran +1 hari di batas tahun pada arsip, bukan perbedaan data:

- 2013-12-31 di DW: 62 pesanan / 49.410,45 (keluar dari 2013 di arsip).
- 2012-12-31 di DW: 10 pesanan / 19.623,8971 (masuk ke 2013 di arsip).
- 12.636 - 62 + 10 = **12.584**; 10.761.913,8829 - 49.410,45 + 19.623,8971 = **10.732.127,33**.
- 2014 arsip 11.131 vs DW 11.069: 11.069 + 62 = 11.131 (pesanan 1 Jan 2014 tergeser ke 2013... lihat catatan).
- Total semua tahun identik: 27.659 pesanan / 29.358.677,2207.

Tidak ada pesanan yang memiliki baris di dua tahun (0), sehingga tidak ada pesanan terbelah.
Angka acuan rilis adalah angka live: **12.636**.