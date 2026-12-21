# Kelompok 02 - Matriks Pertanyaan Bisnis (PB) Final

Dokumen ini menyelaraskan **penomoran bisnis PB-01 sampai PB-07** (utama) dengan **ID teknis Q lama** (alias yang dipertahankan demi kompatibilitas tautan dan arsip).

Registry mesin: `app/assets/data/pb-registry.json` (satu sumber untuk ID PB, judul, anchor, parameter API, query JPivot, measure, level, SQL pembanding dan status).

Sumber resmi: `README.md`, `docs/piagam-proyek.md`, `laporan/pekan-10.md`, `laporan/PETA-PERTANYAAN-BISNIS-Q1-Q7.md`.

## Tabel utama

| PB | Pertanyaan bisnis | Anchor | Alias Q lama | API `q=` | Query JPivot | Measure utama |
|---|---|---|---|---|---|---|
| PB-01 | Bagaimana perkembangan nilai transaksi online setiap bulan? | `#pb-01` | Q1 | `tren` | `kel02-01_query` | Sales Amount, Order Quantity, Distinct Orders |
| PB-02 | Produk dan kategori mana yang memberikan kontribusi nilai terbesar? | `#pb-02` | Q2 | `produk_top` | `kel02-02_query` | Sales Amount, Order Quantity |
| PB-03 | Pelanggan mana yang memiliki nilai transaksi terbesar? | `#pb-03` | Q4 | `pelanggan_top` | `kel02-03_query` | Sales Amount, Distinct Orders |
| PB-04 | Wilayah penjualan mana yang memberikan kontribusi tertinggi? | `#pb-04` | Q3 | `wilayah` | `kel02-04_query` | Sales Amount, Distinct Orders |
| PB-05 | Bagaimana kontribusi transaksi berdasarkan jenis promosi? | `#pb-05` | Q5 | `promosi` | `kel02-05_query` | Sales Amount, Distinct Orders, Estimated Promo Discount |
| PB-06 | Bagaimana distribusi transaksi menurut mata uang dan kelengkapan referensi kurs? | `#pb-06` | Q7, Q7b | `kurs` | `kel02-06_query` | Distinct Orders, Sales Amount, Orders Without CurrencyRate |
| PB-07 | Metode pengiriman apa yang paling banyak digunakan? | `#pb-07` | Q6 | `kirim` | `kel02-07_query` | Distinct Orders, Sales Amount |

Q0 adalah baseline KPI, bukan pertanyaan bisnis. Q7b adalah rincian PB-06 (Kode Tujuan).

## Bukti audit alias terhadap isi query

Alias diperiksa dari isi query arsip (`olap/mdx/Q*.mdx` dan `olap/sql/pembanding/Q*.sql` pada commit `2e2fb51`), bukan dari nomor file:

| Alias | Isi query (MDX / SQL) | PB |
|---|---|---|
| Q0 | `FROM [OnlineSalesCube]` semua measure (baseline) | KPI (bukan PB) |
| Q1 | `Tanggal.Kalender.Bulan` / SQL grup bulan | PB-01 |
| Q2 | `TopCount(Produk.Katalog.Produk,10)` / `dim_product` | PB-02 |
| Q3 | `Wilayah.Geografi.Wilayah` / `dim_territory` | PB-04 |
| Q4 | `TopCount(Pelanggan.Profil.Pelanggan,10)` / `dim_customer` | PB-03 |
| Q5 | `Promosi.Penawaran.Penawaran` / `dim_promotion` | PB-05 |
| Q6 | `Pengiriman.Layanan.Metode` / `dim_ship_method` | PB-07 |
| Q7 | `Kurs.Referensi.Status Kurs` / `dim_currency` | PB-06 |
| Q7b | `Kurs.Referensi.Kode Tujuan` / `dim_currency` | PB-06 (rincian) |

Q3 = wilayah dan Q4 = pelanggan pada arsip, sedangkan file JPivot `kel02-03_query.jsp` = pelanggan dan `kel02-04_query.jsp` = wilayah. Inilah sebabnya pemetaan harus dari isi, bukan nomor.

## Alias ditentukan dari ISI query

Alias tidak boleh diambil dari urutan nomor file. Bukti isi:

| Sumber | Nomor | Isi query | Dipetakan ke |
|---|---|---|---|
| `WEB-INF/queries/kel02-01_query.jsp` | 01 | `Tanggal.Kalender.Bulan` (tren bulanan) | PB-01 |
| `WEB-INF/queries/kel02-02_query.jsp` | 02 | `TopCount(Produk.Katalog.Produk,10)` | PB-02 |
| `WEB-INF/queries/kel02-03_query.jsp` | 03 | `TopCount(Pelanggan.Profil.Pelanggan,10)` | PB-03 |
| `WEB-INF/queries/kel02-04_query.jsp` | 04 | `Wilayah.Geografi.Wilayah` | PB-04 |
| `WEB-INF/queries/kel02-05_query.jsp` | 05 | `Promosi.Penawaran.Penawaran` | PB-05 |
| `WEB-INF/queries/kel02-06_query.jsp` | 06 | `Kurs.Referensi.Status Kurs` | PB-06 |
| `WEB-INF/queries/kel02-07_query.jsp` | 07 | `Pengiriman.Layanan.Metode` | PB-07 |

Perhatikan: file `03` (pelanggan) bukan Q3 di PETA lama. PETA lama menetapkan Q3 = wilayah dan Q4 = pelanggan, sedangkan file JPivot menomori sebaliknya. Karena itu PB dipetakan dari isi query, bukan dari nomor file.

`olap/query.mdx` memakai skema penomoran ketiga (Q1 pendapatan per tahun, Q2 pesanan per tahun, Q3 kategori produk, Q4 kategori promosi, Q5 grup wilayah). File itu adalah arsip akademik dengan nomor teknis berbeda; ia **tidak** menggantikan tujuh PB di atas. Isi per nomornya dipetakan ke PB sebagai berikut:

- `query.mdx` Q1/Q2 (tahun) -> periode untuk PB-01
- `query.mdx` Q3 (kategori produk) -> PB-02
- `query.mdx` Q4 (kategori promosi) -> PB-05
- `query.mdx` Q5 (grup wilayah) -> PB-04

## Aturan pembandingan

- Satu angka MDX dan satu angka SQL hanya dibandingkan untuk dimensi, rentang waktu dan filter yang sama.
- Distinct orders tidak boleh dijumlahkan lintas kelompok.
- Nilai penjualan adalah `SUM(line_total)` pada satuan sumber; belum dikonversi ke satu mata uang.
- Nilai status MDX, JPivot, Dashboard, Analysis dan SQL dicatat per tahun 2011-2014 dan total (minimal 35 kombinasi PB x tahun).
