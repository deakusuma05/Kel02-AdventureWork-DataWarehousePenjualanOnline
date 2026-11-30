# Kelompok 02 — Keterlacakan Tujuh Pertanyaan Bisnis

Peta ini menghubungkan **desain cube Pekan 10**, dashboard snapshot anonim, schema Mondrian di `olap/schema.xml`, query MDX Q1–Q7 dan SQL pembanding. Angka berikut merupakan agregat snapshot yang diaudit. Belum semua pasangan MDX–SQL dibuktikan lewat eksekusi Workbench.

| Kode | Pertanyaan | Jawaban seluruh data snapshot (tanpa filter) | Lokasi dashboard | MDX / SQL |
|---|---|---|---|---|
| Q1 | Bagaimana tren penjualan? | Total nilai sumber 29.358.677,2207; 27.659 pesanan; 38 bulan aktif, puncak Mei 2014 sebesar 1.951.195,90. Tahun 2013 total 10.732.127,33; tahun 2014 parsial. | Ringkasan — grafik tren dan kartu Q1 | `olap/mdx/Q1.mdx` / `olap/sql/pembanding/Q1.sql` |
| Q2 | Produk/kategori mana yang paling berkontribusi? | Mountain-200 Black, 46 = 1.373.469,55; kategori Bikes = 28.318.144,65 (sekitar 96,5% nilai). | Produk & Pelanggan — Top 10 dan kategori | `olap/mdx/Q2.mdx` / `olap/sql/pembanding/Q2.sql` |
| Q3 | Wilayah mana yang menyumbang penjualan terbesar? | Australia = 9.061.000,58 (sekitar 30,9% dari total nominal sumber). | Wilayah & Promosi | `olap/mdx/Q3.mdx` / `olap/sql/pembanding/Q3.sql` |
| Q4 | Siapa pelanggan dengan kontribusi terbesar? | 18.484 pelanggan aktif; pelanggan anonim teratas memiliki 5 pesanan dengan nilai sumber 13.295,38. | Produk & Pelanggan — peringkat pelanggan, pencarian anonim | `olap/mdx/Q4.mdx` / `olap/sql/pembanding/Q4.sql` |
| Q5 | Bagaimana aktivitas promosi? | Nilai penjualan detail dengan rate promosi >0 = 2.051.070,14. Estimasi diskon promosi = 48.530,24. **Bukan diskon aktual**. | Wilayah & Promosi — tabel per program | `olap/mdx/Q5.mdx` / `olap/sql/pembanding/Q5.sql` |
| Q6 | Metode pengiriman apa yang digunakan? | Seluruh 27.659 pesanan online memakai XRQ - TRUCK GROUND dalam snapshot. Tidak mengklaim kualitas/kecepatan ekspedisi. | Pengiriman & Kurs | `olap/mdx/Q6.mdx` / `olap/sql/pembanding/Q6.sql` |
| Q7 | Bagaimana kelengkapan referensi kurs? | 14.860 pesanan (53,73%) tidak mempunyai referensi CurrencyRateID; 12.799 (46,27%) memilikinya. NULL tidak otomatis berarti USD. | Pengiriman & Kurs — proporsi dan tabel currency | `olap/mdx/Q7.mdx` / `olap/sql/pembanding/Q7.sql` |

## Aturan pembandingan

- Tampilkan satu angka MDX dan satu angka SQL **untuk dimensi, rentang waktu, dan filter yang sama**. Simpan screenshot di `bukti/olap/Q1/MDX.png`, `SQL.png`, hingga `Q7`.
- Pengelompokan pesanan menggunakan **COUNT(DISTINCT sales_order_id)**, bukan COUNT(*) fakta.
- Penjualan adalah **nilai LineTotal pada satuan sumber**, belum dikonversi ke satu mata uang. Hindari simbol `$` untuk total agregat bila status kurs belum final.
- Penjualan pada kategori produk atau promosi bisa melibatkan lebih dari satu baris di satu pesanan. Jangan menjumlahkan distinct orders antar kategori untuk mendapatkan total.
- DimensionUsage `Tanggal` di XML menunjuk `tanggal_key` pada tabel proyeksi uji; dokumen ETL fisik asli tersimpan terpisah.
- Tabel OLAP `olap_fact_online_sales_p13` dan `olap_dim_currency_p13` tidak ditimpa oleh dashboard. Semua dashboard publik merupakan snapshot, sedangkan panel MDX server memerlukan XMLA aktif.
