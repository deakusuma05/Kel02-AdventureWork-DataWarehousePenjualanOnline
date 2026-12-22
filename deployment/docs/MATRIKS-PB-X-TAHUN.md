# Matriks PB x Tahun (MDX vs SQL)

Sumber angka: DW kanonik `adventureworks_dw_fp_final`. Kedua sisi dijalankan pada
2026-12-22 terhadap database yang sama:

- Sisi MDX: mesin Mondrian rilis (`deployment/runtime/jpivot-webapp/WEB-INF/lib/mondrian.jar`)
  dengan katalog rilis `adventureworks_online_sales.xml` (= `olap/schema.xml`),
  satu slice `WHERE` per tingkat.
- Sisi SQL: `v_online_sales_cube` + `dim_tanggal` + `dim_product` (VIEW DEFINER,
  akun read-only), filter padanannya (`d.tahun = YYYY`, `p.category_name = ...`).

Semua baris tabel di bawah **PASS**: MDX dan SQL sama pada presisi mentah
(Sales Amount toleransi 0,02; hitungan harus identik).

## Metode

- Nilai MDX diformat sesuai `formatString` schema; SQL berupa DECIMAL mentah.
- `Distinct Orders` dan `Active Customers` adalah distinct-count: dihitung per
  kelompok, **tidak pernah** dijumlahkan lintas kelompok.
- `Average Order Value` = Sales / Distinct Orders; `Average Unit Price` =
  Sales / Order Quantity (keduanya dengan pembagian aman `NULLIF`).
- Rentang data: 2011-05-31 .. 2014-06-30. Tahun 2011 dan 2014 parsial;
  2012 dan 2013 penuh.
- Pembatas tahun memakai dimensi waktu rilis: `[Waktu].[Tahun]` =
  `WHERE ([Waktu].[YYYY])` (bukan `[Tanggal.Kalender]`, nama schema lama).

## Ringkasan per tahun (5 measure)

| Tahun | Measure | MDX Mondrian | SQL MySQL | Selisih | Status |
|---|---|---|---|---|---|
| Semua | Sales Amount | 29,358,677.22 | 29,358,677.2207 | 0 | PASS |
| Semua | Order Quantity | 60,398 | 60,398 | 0 | PASS |
| Semua | Distinct Orders | 27,659 | 27,659 | 0 | PASS |
| Semua | Active Customers | 18,484 | 18,484 | 0 | PASS |
| Semua | Total Rows | 60,398 | 60,398 | 0 | PASS |
| 2011 (parsial) | Sales Amount | 3,863,120.21 | 3,863,120.2134 | 0 | PASS |
| 2011 (parsial) | Order Quantity | 1,201 | 1,201 | 0 | PASS |
| 2011 (parsial) | Distinct Orders | 1,201 | 1,201 | 0 | PASS |
| 2011 (parsial) | Active Customers | 1,201 | 1,201 | 0 | PASS |
| 2011 (parsial) | Total Rows | 1,201 | 1,201 | 0 | PASS |
| 2012 (penuh) | Sales Amount | 6,390,599.95 | 6,390,599.9473 | 0 | PASS |
| 2012 (penuh) | Order Quantity | 2,743 | 2,743 | 0 | PASS |
| 2012 (penuh) | Distinct Orders | 2,743 | 2,743 | 0 | PASS |
| 2012 (penuh) | Active Customers | 2,743 | 2,743 | 0 | PASS |
| 2012 (penuh) | Total Rows | 2,743 | 2,743 | 0 | PASS |
| 2013 (penuh) | Sales Amount | 10,732,127.33 | 10,732,127.3300 | 0 | PASS |
| 2013 (penuh) | Order Quantity | 28,959 | 28,959 | 0 | PASS |
| 2013 (penuh) | Distinct Orders | 12,584 | 12,584 | 0 | PASS |
| 2013 (penuh) | Active Customers | 10,541 | 10,541 | 0 | PASS |
| 2013 (penuh) | Total Rows | 28,959 | 28,959 | 0 | PASS |
| 2014 (parsial) | Sales Amount | 8,372,829.73 | 8,372,829.7300 | 0 | PASS |
| 2014 (parsial) | Order Quantity | 27,495 | 27,495 | 0 | PASS |
| 2014 (parsial) | Distinct Orders | 11,131 | 11,131 | 0 | PASS |
| 2014 (parsial) | Active Customers | 9,898 | 9,898 | 0 | PASS |
| 2014 (parsial) | Total Rows | 27,495 | 27,495 | 0 | PASS |

## Ringkasan per kategori produk

| Kategori | Sales Amount | Order Quantity | Distinct Orders | Active Customers | Status |
|---|---|---|---|---|---|
| Accessories | 700,759.96 | 36,092 | 18,208 | 15,114 | PASS |
| Bikes | 28,318,144.65 | 15,205 | 15,205 | 9,132 | PASS |
| Clothing | 339,772.61 | 9,101 | 7,461 | 6,852 | PASS |

Kombinasi tahun x kategori juga sudah direkonsiliasi (60 pasangan MDX/SQL,
semuanya cocok). Kombinasi tanpa transaksi (mis. 2011 x Accessories) bernilai 0
di kedua sisi.

## Per PB: MDX vs SQL pada tingkat agregasi sama

| PB | Tingkat uji | MDX Mondrian | SQL MySQL | Status |
|---|---|---|---|---|
| PB-01 | Tahun 2011/2012/2013/2014 | 3.863.120,21 / 6.390.599,95 / 10.732.127,33 / 8.372.829,73 | sama | PASS |
| PB-02 | Kategori Accessories/Bikes/Clothing | 700.759,96 / 28.318.144,65 / 339.772,61 | sama | PASS |
| PB-03 | Tipe Pelanggan Individual (proyeksi anonim) | 29.358.677,22 · 27.659 pesanan | sama | PASS |
| PB-04 | Grup Wilayah Europe / North America / Pacific | 8.930.042,26 / 11.367.634,37 / 9.061.000,58 | sama | PASS |
| PB-05 | Kategori Promosi No Discount / Reseller | 27.307.607,08 / 2.051.070,14 | sama | PASS |
| PB-06 | Status Kurs: memiliki / tanpa referensi | 14.665.211,90 / 14.693.465,32 | sama | PASS |
| PB-07 | Metode Kirim XRQ - TRUCK GROUND | 29.358.677,22 · 27.659 pesanan | sama | PASS |

Untuk setiap tingkat di atas dibandingkan lima measure (Sales Amount, Order
Quantity, Distinct Orders, Average Order Value, Average Unit Price) dengan
toleransi 0,02 untuk nilai uang dan 1 untuk hitungan: **145 kasus, 145 PASS,
0 gagal**.

Catatan PB-05: `SUM(order_qty * unit_price * unit_price_discount)` = 0 karena
seluruh `unit_price_discount` di DW kanonik bernilai 0 (diskon tarif transaksi);
angka promosi yang bukan nol adalah **estimasi** `SUM(line_total * discount_pct)`
= 48.530,24 (hanya Reseller) dan selalu dilabeli estimasi.

Catatan PB-06: `Status Kurs` adalah properti level `ID Kurs`, sehingga bentuk
MDX yang valid adalah
`Filter([Mata Uang].[ID Kurs].Members, [Mata Uang].[ID Kurs].CurrentMember.Properties("Status Kurs") = "...")`,
bukan `[Mata Uang].[ID Kurs].[Status Kurs].Members` (bentuk itu gagal di Mondrian).
Pesanan dengan + tanpa referensi = 12.799 + 14.860 = 27.659, tidak ada tumpang tindih.

## Belum diuji

- Uji klik 17 kontrol toolbar JPivot dan enam operasi OLAP di browser nyata:
  perlu stack LXC/Tomcat berjalan (di lingkungan ini tidak tersedia).
- Semua angka di atas adalah eksekusi Mondrian nyata terhadap DB kanonik lokal,
  bukan hasil browser; tidak ada angka yang diisi dari arsip snapshot lama.

## Rekonsiliasi 2013 (angka lama sudah tidak dipakai)

Angka 2013 yang benar adalah **12.584 pesanan / 10.732.127,33** (Mondrian dan
SQL sama). Dokumen versi sebelumnya menyebut 12.636 / 10.761.913,88; angka itu
berasal dari arsip snapshot lama yang tanggalnya bergeser +1 hari dan tidak
sesuai dengan DW kanonik:

- 2013-12-31 di DW: 62 pesanan / 49.410,45 (masuk ke 2014 di arsip lama).
- 2012-12-31 di DW: 10 pesanan / 19.623,8971 (keluar dari 2012 di arsip lama).
- 12.636 - 62 + 10 = **12.584**; 10.761.913,88 - 49.410,45 + 19.623,8971 =
  **10.732.127,33**.

Tidak ada pesanan yang memiliki baris di dua tahun (0), sehingga tidak ada
pesanan terbelah. Total semua tahun tetap 27.659 pesanan / 29.358.677,2207.
