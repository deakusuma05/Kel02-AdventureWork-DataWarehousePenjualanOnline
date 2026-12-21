# Hasil Pengujian Live OLAP Mondrian/JPivot, Keamanan & Rekonsiliasi — Kelompok 02

Dokumen ini melengkapi catatan uji coba lokal non-penulis README ([`catatan-uji-coba-anggota.md`](./catatan-uji-coba-anggota.md)) dengan hasil verifikasi otomatis **end-to-end** terhadap implementasi produksi pada branch `release/kel02-production` (`deployment/` + `vercel-site/`).

## 1. Informasi Lingkungan Pengujian

| Item | Nilai |
|---|---|
| Tanggal Pengujian | 21 Desember 2026 |
| Branch Sumber Kode | `release/kel02-production` |
| Origin LXC (Cloudflare Tunnel → Caddy → Tomcat 9 + PHP-FPM) | `https://kel02-dwo.islab.web.id` |
| Produksi Vercel (Static UI + Resilient OLAP Proxy) | `https://kel02-online-sales-dashboard.vercel.app` |
| Database DW Canonical | `adventureworks_dw_haura_bersih` (MySQL 8, akun read-only `kel02_local_olap_ro`) |
| Metode Pengujian | Playwright Chromium live, SQL rekonsiliasi langsung, dan `deployment/tests/run-all.sh` (320+ assertion) |

---

## 2. Verifikasi Database Data Warehouse & Keamanan SQL

| Kriteria Audit (Kubela Pekan 11–14) | Hasil Aktual | Status |
|---|---|---|
| Dimensi tanggal standar (`dim_tanggal`, 2010–2015) | `2.192` baris | **PASS** |
| Jumlah detail fakta (`v_online_sales_cube`) | `60.398` baris (grain: 1 item detail pesanan) | **PASS** |
| Pesanan unik (`COUNT(DISTINCT sales_order_id)`) | `27.659` pesanan | **PASS** |
| Pelanggan aktif (`COUNT(DISTINCT customer_business_id)`) | `18.484` pelanggan | **PASS** |
| Total penjualan (`SUM(line_total)`) | `29.358.677,22` (satuan sumber netral) | **PASS** |
| Produk multi-versi SCD Type 2 di `dim_product` | `293` produk memiliki >1 versi baris | **PASS** |
| Audit unknown member (`key = -1`) | Tanggal `0`, Produk `0`, Pelanggan `0`, Kurs `33.400` baris (`14.860` pesanan = `53,7%`) | **PASS** |
| Uji penolakan `DELETE` pada akun baca-saja (`kel02_local_olap_ro`) | `ERROR 1142 (42000): DELETE command denied` | **PASS** |
| Rekonsiliasi SQL ↔ MDX per tahun (2011–2014) | 2011: `3.881.710,66` · 2012: `6.391.633,40` · 2013: `10.761.913,88` · 2014: `8.323.419,28` (selisih `0,00`) | **PASS** |

---

## 3. Hasil Pengujian 9 Query Resmi Mondrian/JPivot (Live)

Seluruh 9 query resmi diuji melalui `/olap/view.jsp?query=<nama>` pada Origin LXC dan Produksi Vercel (`HTTP 200`, 0 kebocoran PII):

| Query | Cakupan | LXC Origin | Vercel Live | Nilai Terverifikasi |
|---|---|---|---|---|
| `mondrian` | Ringkasan Utama (Waktu × Produk) | **PASS** | **PASS** | `29.358.677,22` / `60.398` unit / `27.659` order / `18.484` pelanggan |
| `kel02-00_query` | Q0 Baseline Ringkasan Eksekutif | **PASS** | **PASS** | `29.358.677,22` |
| `kel02-01_query` | PB-01 Tren Waktu Bulanan | **PASS** | **PASS** | Deret bulanan lengkap (`Mei 28.408,86`, `Jul 502.613,42`, dst.) |
| `kel02-02_query` | PB-02 Produk & Katalog | **PASS** | **PASS** | `Mountain-200 Black, 46` (`1.373.469,55` / `620` unit) |
| `kel02-03_query` | PB-03 Pelanggan (Anonim `dim_customer_public`) | **PASS** | **PASS** | `Pelanggan 01302` (`13.295,38` / `5` order) — **0 PII** |
| `kel02-04_query` | PB-04 Wilayah Penjualan | **PASS** | **PASS** | `Australia 9.061.000,58`, `UK 3.391.712,21`, `Germany 2.894.312,34` |
| `kel02-05_query` | PB-05 Promosi & Diskon | **PASS** | **PASS** | `No Discount 27.307.607,08`, `Volume Discount 11 to 14` |
| `kel02-06_query` | PB-06 Kualitas Referensi Kurs | **PASS** | **PASS** | `12.799` ber-kurs vs `14.860` tanpa referensi kurs |
| `kel02-07_query` | PB-07 Metode Pengiriman | **PASS** | **PASS** | `XRQ - TRUCK GROUND` (`27.659` / `29.358.677,22`) |

---

## 4. Hasil Pengujian 17 Kontrol Toolbar Native JPivot + Inspektor MDX/SQL

| # | Kontrol Native JPivot | LXC Origin | Vercel Live | Verifikasi Fungsional |
|---|---|---|---|---|
| 01 | **Cube Navigator** (Slice Tahun `2013`) | **PASS** | **PASS** | Filter ke `2013` menghasilkan tepat `10.761.913,88` / `12.636` pesanan |
| 02 | **MDX Editor** (Dice `Bikes × Wilayah`) | **PASS** | **PASS** | Eksekusi MDX live menghasilkan `Australia 8.852.050,00` / `4.472` pesanan |
| 03 | **Sort Configuration** | **PASS** | **PASS** | Panel `#sortform01` terbuka & tertutup normal |
| 04 | **Level Style** | **PASS** | **PASS** | Toggle level style berhasil lewat POST sesi |
| 05 | **Hide Spans** | **PASS** | **PASS** | Toggle hide spans berhasil |
| 06 | **Show Properties** | **PASS** | **PASS** | Toggle properties berhasil |
| 07 | **Non Empty** | **PASS** | **PASS** | Toggle suppress baris/kolom kosong berhasil |
| 08 | **Swap Axes** | **PASS** | **PASS** | Orientasi baris ↔ kolom bertukar nyata dan kembali |
| 09 | **Drill Member** (+ Expand nyata) | **PASS** | **PASS** | Klik tombol `+` menambah baris tabel nyata |
| 10 | **Drill Position** | **PASS** | **PASS** | Mode drill position aktif tanpa error |
| 11 | **Drill Replace** | **PASS** | **PASS** | Mode drill replace aktif tanpa error |
| 12 | **Drill Through** (Detail & Cek Anti-PII) | **PASS** | **PASS** | Tabel detail muncul dan **0 PII bocor** (`AW000...` / nama asli tidak tampil) |
| 13 | **Show Chart** (JFreeChart PNG) | **PASS** | **PASS** | Grafik PNG `500×300` ter-render via `DisplayChart` |
| 14 | **Chart Configuration** | **PASS** | **PASS** | Panel `#chartform01` terbuka & tertutup normal |
| 15 | **Print Configuration** | **PASS** | **PASS** | Panel `#printform01` terbuka & tertutup normal |
| 16 | **Export PDF Aman** (`/olap/print.jsp`) | **PASS** | **PASS** | `HTTP 200` tampilan cetak aman (tanpa Apache FOP 0.94 CVE-2017-5661) |
| 17 | **Export Excel** (`/olap/export.jsp`) | **PASS** | **PASS** | `HTTP 200`, `application/vnd.ms-excel`, ukuran `~24.5 KB` |
| — | **Panel Inspektor Bawah** (`olap-inspector.js`) | **PASS** | **PASS** | Tab MDX OLAP, SQL Pembanding, Rekonsiliasi, & 6 Contoh Uji MDX aktif |

---

## 5. Hasil Uji Keamanan & Privasi (9 Skenario Negatif)

| Skenario Pengujian | LXC Origin | Vercel Live | Status |
|---|---|---|---|
| Path traversal (`?query=../../WEB-INF/web`) | `HTTP 400` | `HTTP 400` | **PASS** |
| SQL injection (`?query=mondrian' OR 1=1--`) | `HTTP 400` | `HTTP 400` | **PASS** |
| Akses langsung `/olap/WEB-INF/web.xml` | Terkunci `FORM login` | `HTTP 404` | **PASS** |
| Akses admin `/olap/testpage.jsp` tanpa login | Terkunci `FORM login` | Terkunci `FORM login` | **PASS** |
| Akses `/olap/mdxquery` (servlet MDX bebas) | Terkunci `FORM login` | `HTTP 404` | **PASS** |
| Akses `/olap/xmla` (servlet XMLA) | Terkunci `FORM login` | `HTTP 404` | **PASS** |
| Akses `/manager/html` (Tomcat Manager) | `HTTP 404` | `HTTP 404` | **PASS** |
| `/olap/export.jsp` tanpa sesi aktif | `HTTP 400` | `HTTP 400` | **PASS** |
| `/olap/print.jsp` tanpa sesi aktif | `HTTP 400` | `HTTP 400` | **PASS** |
