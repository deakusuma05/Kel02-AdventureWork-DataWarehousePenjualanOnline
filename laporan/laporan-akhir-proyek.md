# LAPORAN AKHIR PROYEK
## DATA WAREHOUSE PENJUALAN ONLINE ADVENTUREWORKS
### DOKUMENTASI PERANCANGAN, IMPLEMENTASI, OLAP, DASHBOARD, DAN ANALISIS

| Identitas | Keterangan |
|---|---|
| **Kelompok** | 02 |
| **Anggota 1** | Dea Kusuma Ningrum — 23082010048 — Project Manager & Business Analyst |
| **Anggota 2** | Fivediniar Edra Primaulidina — 23082010046 — Data Engineer & ETL Developer |
| **Anggota 3** | Siti Annisa Safitri — 23082010045 — Data Warehouse & Dimensional Modeler |
| **Anggota 4** | Haura Taqiya Azza Nabila — 23082010165 — OLAP & Dashboard Developer |
| **Anggota 5** | Alifa Zuriyatul Haq — 23082010050 — Data Quality, Testing & Documentation |
| **Program Studi** | Sistem Informasi |
| **Fakultas / Universitas** | Fakultas Ilmu Komputer, Universitas Pembangunan Nasional "Veteran" Jawa Timur |
| **Mata Kuliah** | Data Warehouse (Semester Ganjil 2026/2027) |
| **Tahun** | 2026 |

---

## KATA PENGANTAR

Puji syukur ke hadirat Tuhan Yang Maha Esa atas rahmat dan karunia-Nya sehingga **Laporan Akhir Proyek Data Warehouse Penjualan Online AdventureWorks** ini dapat diselesaikan tepat waktu. Laporan ini disusun sebagai dokumentasi menyeluruh atas perancangan, implementasi, pengujian, dan deployment sistem Data Warehouse, ETL, OLAP Mondrian/JPivot, Dashboard interaktif, laman Analysis, serta Eksplorasi Sankey yang dikerjakan oleh Kelompok 02 selama satu semester pada mata kuliah Data Warehouse.

Proyek ini berfokus pada proses bisnis penjualan online (*Online Sales* dengan `OnlineOrderFlag = 1`) pada basis data operasional AdventureWorks. Melalui pemodelan dimensional *Star Schema*, tim membangun basis data Data Warehouse berisi 60.398 baris detail fakta dan 7 tabel dimensi (dengan `dim_tanggal` standar 2.192 baris), mengotomatisasi alur ETL menggunakan Pentaho Data Integration, menyediakan kubus OLAP multidimensi pada Mondrian/JPivot dengan 17 kontrol toolbar native, serta menayangkan aplikasi web empat laman (**Dashboard**, **Analysis**, **Eksplorasi**, dan **OLAP View**) yang berjalan permanen secara online melalui server LXC Proxmox (`kel02-dwo.islab.web.id`) dan Vercel (`kel02-online-sales-dashboard.vercel.app`), selain tetap dapat direplikasi dari nol pada perangkat lokal Windows/XAMPP.

Ucapan terima kasih kami sampaikan kepada dosen pengampu mata kuliah Data Warehouse selaku *project sponsor* atas arahan, masukan evaluasi mingguan, dan standar rekonsiliasi data yang ketat, serta kepada seluruh anggota Kelompok 02 yang telah berkontribusi aktif dari tahap perancangan hingga pengujian instalasi dari nol (*fresh-install test*) dan pengujian produksi live.

Surabaya, 21 Desember 2026
**Ketua Kelompok / Project Manager**

**Dea Kusuma Ningrum**
NPM. 23082010048

---

## DAFTAR ISI DAN DAFTAR ILUSTRASI

| Bagian | Cakupan Utama |
|---|---|
| **Ringkasan Proyek** | Latar, 7 pertanyaan bisnis, metrik final terverifikasi, 3 temuan utama, hasil akhir |
| **BAB I. Pendahuluan** | Latar belakang, rumusan masalah, tujuan, manfaat, batasan proyek |
| **BAB II. Landasan Teori dan Metodologi** | Konsep DW/BI, Star Schema, ETL, OLAP/MDX, Dashboard vs Analysis, perangkat, metodologi, validasi |
| **BAB III. Hasil dan Pembahasan** | Progres Pekan 9–15, desain DW, implementasi DB, ETL, OLAP, Dashboard, Analysis, Eksplorasi, JPivot, rekonsiliasi, pengujian, tautan, kontribusi |
| **BAB IV. Penutup** | Kesimpulan, keterbatasan, saran pengembangan, refleksi tim |
| **Daftar Pustaka** | Referensi buku, standar dokumentasi, dan teknologi proyek |
| **Lampiran** | Indeks laporan mingguan, kamus data, DDL/SQL/MDX, bukti screenshot, fresh-install, pengujian live & deployment |

**Daftar Gambar:**
1. Gambar 3.1 — Rancangan *Star Schema V2* Data Warehouse `adventureworks_dw`
2. Gambar 3.2 — Reverse Engineering ERD Basis Data Fisik `adventureworks_dw`
3. Gambar 3.3 — Eksekusi Sukses *Job Utama* ETL pada Pentaho Data Integration
4. Gambar 3.4 — Dashboard Produksi Live (4 Kartu KPI, Filter Global & Tren Penjualan Bulanan PB-01)
5. Gambar 3.5 — Laman Analysis Produksi Live (Ringkasan Dinamis `data-v` & 4 Temuan Utama)
6. Gambar 3.6 — Laman Eksplorasi Alur Penjualan (Interactive Sankey Kategori → Subkategori → Wilayah)
7. Gambar 3.7 — Laman Analysis — Penjelajah Pesanan (`sales_order_id` — 27.659 Pesanan)
8. Gambar 3.8 — OLAP View Mondrian–JPivot (Tampilan Awal, 17 Toolbar Native & 9 Query Resmi)
9. Gambar 3.9 — OLAP View Mondrian–JPivot (Hasil *Drill-Down* Tahun `2013` → Kuartal `1–4` × Kategori Produk)

**Daftar Tabel:**
1. Tabel 0.1 — Indikator Final Terverifikasi Proyek
2. Tabel 2.1 — Arsitektur Perangkat dan Lingkungan Teknologi Proyek
3. Tabel 3.1 — Ringkasan Pelaksanaan Proyek Pekan 9–15
4. Tabel 3.2 — Ringkasan Objek dan Jumlah Baris Basis Data DW Produksi (`adventureworks_dw_haura_bersih`)
5. Tabel 3.3 — Ringkasan Pemetaan Sumber, Transformasi, dan Validasi ETL
6. Tabel 3.4 — Daftar Query MDX OLAP pada Kubus `OnlineSalesCube`
7. Tabel 3.5 — Pemetaan Pertanyaan Bisnis, Visualisasi, dan Filter Dashboard
8. Tabel 3.6 — Ringkasan Temuan Berbasis Data dan Rekomendasi pada Laman Analysis
9. Tabel 3.7 — Rekonsiliasi Angka per Tahun (Dashboard, Analysis/API, OLAP MDX, dan SQL Pembanding)
10. Tabel 3.8 — Ringkasan Pengujian Sistem, Keamanan, dan *Fresh-Install Test*
11. Tabel 3.9 — Kontribusi Anggota Kelompok 02 (Terverifikasi Riwayat Commit Git)

---

## RINGKASAN PROYEK

**Latar dan Tujuan:** Data transaksi operasional AdventureWorks tersimpan dalam skema OLTP ternormalisasi yang tidak optimal untuk agregasi lintas dimensi dan rawan menggandakan hitungan pesanan ketika digabungkan pada level item. Proyek ini merancang, membangun, memvalidasi, dan menayangkan Data Warehouse penjualan online beserta lapisan OLAP Mondrian/JPivot, Dashboard interaktif, laman Analysis, dan Eksplorasi Sankey untuk mendukung evaluasi penjualan berbasis angka yang konsisten.

**Pertanyaan Bisnis (PB-01 s.d. PB-07):**
1. **PB-01 (Waktu):** Bagaimana tren nilai penjualan, volume unit, jumlah pesanan unik, dan AOV per tahun dan bulan?
2. **PB-02 (Produk):** Kategori, subkategori, dan 10 produk apa yang menghasilkan kontribusi penjualan tertinggi?
3. **PB-03 (Pelanggan):** Siapa 10 pelanggan aktif dengan total belanja online tertinggi dan bagaimana frekuensi pesanannya?
4. **PB-04 (Wilayah):** Wilayah dan grup geografis mana yang memberikan kontribusi penjualan terbesar?
5. **PB-05 (Promosi):** Bagaimana distribusi penjualan dan estimasi referensi diskon menurut program promosi?
6. **PB-06 (Mata Uang/Kurs):** Berapa proporsi pesanan online yang memiliki referensi kurs dibandingkan tanpa referensi kurs?
7. **PB-07 (Pengiriman):** Bagaimana sebaran pesanan online menurut metode pengiriman yang digunakan?

**Sumber Data dan Cakupan:** Basis data OLTP `adventureworks` (MySQL/MariaDB), difilter khusus untuk transaksi penjualan online (`OnlineOrderFlag = 1`), mencakup 38 bulan aktif pada rentang `30 Mei 2011 – 29 Juni 2014` (DW produksi `adventureworks_dw_haura_bersih`) dengan grain satu baris detail produk pesanan (`SalesOrderDetailID`). Pajak (`TaxAmt`) dan ongkos kirim (`Freight`) tingkat header serta `SalesPersonID` (seluruhnya `NULL` pada transaksi online) tidak dijadikan measure aditif untuk mencegah penggandaan nilai. Seluruh nominal ditampilkan dalam **satuan sumber netral** (tanpa simbol `$`) karena 53,7% pesanan tidak memiliki referensi kurs.

**Tabel 0.1 — Indikator Final Terverifikasi Proyek**

| Indikator | Nilai Final Terverifikasi |
|---|---|
| Jumlah baris `fact_online_sales` | `60.398` baris detail transaksi (`60.398` unit terjual) |
| Dimensi tanggal (`dim_tanggal`, 2010–2015) | `2.192` baris standar + placeholder `-1` |
| Rentang tanggal transaksi aktif | `30 Mei 2011 – 29 Juni 2014` (`38` bulan aktif; tahun parsial: 2011 & 2014) |
| Jumlah pesanan unik (`COUNT DISTINCT`) | `27.659` pesanan (`sales_order_id`) |
| Pelanggan aktif unik | `18.484` pelanggan (dianonimkan pada produksi publik melalui `dim_customer_public`) |
| Total penjualan (`SUM(line_total)`) | `29.358.677,22` satuan sumber (AOV `1.061,45`; rata-rata per unit `486,09`) |
| Jumlah dimensi | `7` dimensi (`dim_tanggal`/`dim_date`, `dim_product`, `dim_customer`, `dim_territory`, `dim_promotion`, `dim_currency`, `dim_ship_method`) |
| Jumlah query MDX / JPivot & kontrol | `9` query resmi produksi (`mondrian`, `kel02-00`–`07`) / `8` query lokal XAMPP · `17` kontrol toolbar JPivot native |

**Tiga Temuan Utama:**
1. **Pertumbuhan kuat pada 2013 dan semester I 2014 (perbandingan sepadan YTD):** Penjualan tahun penuh 2013 (`10.761.913,88`) naik **68,4%** dibanding 2012 (`6.391.633,40`). Pada periode sepadan 6 bulan (Jan–Jun), penjualan 2014 (`8.323.419,28`) naik **138,7%** dibanding Jan–Jun 2013 (`3.487.532,75`) dengan lonjakan pesanan unik **+432,9%** (`11.069` vs `2.077`), dipicu ekspansi katalog *Accessories* dan *Clothing* mulai Mei 2013.
2. **Dominasi kategori *Bikes* vs volume *Accessories*:** Kategori *Bikes* menyumbang **96,5%** nilai penjualan (`28.318.144,65`, `15.205` unit, rata-rata `1.862,42`/unit), sedangkan *Accessories* memimpin volume unit (`36.092` unit) tetapi hanya **2,4%** nilai penjualan (`700.759,96`).
3. **Konsentrasi geografis dan kualitas atribut operasional:** *Australia* menjadi wilayah tunggal terbesar (**30,9%** / `9.061.000,58`), *North America* menjadi grup regional terbesar (**38,7%** / `11.367.634,37`), sebanyak **53,7%** pesanan (`14.860` pesanan; `33.400` detail) tidak memiliki referensi kurs (`currency_key = -1`), dan **100%** pesanan memakai metode pengiriman tunggal `XRQ - TRUCK GROUND`.

**Hasil Akhir:** Seluruh artefak — DDL & DW, ETL Pentaho (dengan SCD Tipe 2 pada `dim_product`), Kubus OLAP Mondrian/JPivot (17 kontrol native + panel MDX/SQL), API PHP read-only bebas PII, aplikasi web empat laman (**Dashboard**, **Analysis**, **Eksplorasi Sankey**, dan **OLAP View**), deployment permanen 24/7 via LXC Proxmox + Cloudflare Named Tunnel + Vercel Production, pengujian keamanan & 320+ tes otomatis, serta *fresh-install test* 40 screenshot oleh anggota non-penulis README — selesai dengan kecocokan angka **100%** (selisih `0,00`).

---

## BAB I. PENDAHULUAN

### 1.1 Latar Belakang
Transaksi e-commerce pada perusahaan ritel seperti AdventureWorks menghasilkan puluhan ribu baris detail pesanan yang tersebar pada banyak tabel operasional ternormalisasi (OLTP). Menjawab pertanyaan analitis multidimensi — seperti tren penjualan bulanan per kategori, identifikasi pelanggan bernilai tinggi, kontribusi wilayah, hingga kelengkapan data kurs — secara langsung pada basis data OLTP memerlukan *join* berulang yang lambat dan rentan menggandakan jumlah pesanan saat diagregasi pada grain detail.

Oleh karena itu, dibangun **Data Warehouse** berarsitektur *Star Schema* yang memisahkan beban kerja analitik dari sistem transaksional, dilengkapi proses **ETL** terstandar, mesin **OLAP** (Mondrian/JPivot) untuk eksplorasi *slice/dice/drill-down*, serta aplikasi web (**Dashboard**, **Analysis**, dan **Eksplorasi Sankey**) yang menyajikan visualisasi interaktif sekaligus temuan berbasis angka aktual.

### 1.2 Identifikasi dan Rumusan Masalah
Permasalahan bisnis yang diselesaikan proyek ini dirumuskan menjadi tujuh pertanyaan bisnis inti:
1. Bagaimana pola pertumbuhan penjualan online, jumlah pesanan, volume unit, dan *Average Order Value* (AOV) dari waktu ke waktu (PB-01)?
2. Kategori, subkategori, dan produk apa yang mendominasi kontribusi penjualan serta bagaimana perbandingan harga rata-rata unitnya (PB-02)?
3. Siapa pelanggan dengan kontribusi belanja tertinggi dan bagaimana frekuensi pembelian berulangnya (PB-03)?
4. Bagaimana distribusi kontribusi penjualan menurut wilayah dan grup geografis (PB-04)?
5. Seberapa besar proporsi transaksi yang terkait program promosi dan estimasi referensi potongan katalognya (PB-05)?
6. Bagaimana kelengkapan referensi kurs mata uang pada pesanan online (PB-06)?
7. Bagaimana distribusi penggunaan metode pengiriman pada seluruh pesanan online (PB-07)?

### 1.3 Tujuan
1. Merancang model dimensional *Star Schema* yang konsisten dengan grain detail pesanan online dan mendukung *Slowly Changing Dimension* (SCD) Tipe 2 pada dimensi produk.
2. Mengimplementasikan basis data Data Warehouse beserta alur ETL otomatis menggunakan Pentaho Data Integration (PDI).
3. Membangun skema kubus OLAP Mondrian dengan *shared dimension* Waktu (`DimensionUsage`), urutan bulan kronologis (`ordinalColumn`), *calculated members*, dan query MDX/JPivot lengkap beserta 17 kontrol toolbar native.
4. Mengembangkan aplikasi web terintegrasi (**Dashboard**, **Analysis**, **Eksplorasi Sankey**, dan **OLAP View**) yang terhubung aman ke MySQL melalui akun baca-saja bebas PII serta dapat diakses publik 24/7.
5. Memvalidasi rekonsiliasi angka 100% antara Dashboard, Analysis, Eksplorasi, OLAP MDX, dan SQL pembanding, serta menguji instalasi dari nol oleh anggota non-penulis README.

### 1.4 Manfaat
- **Bagi Manajemen:** Menyediakan ringkasan KPI, tren bulanan, aliran kontribusi Sankey, dan temuan strategis melalui filter global, cross-filter, serta ekspor CSV siap olah.
- **Bagi Analis Data:** Mendukung penelusuran *drill-down*, *slice & dice*, *MDX Editor*, *Penjelajah Pesanan* (`sales_order_id`), dan perbandingan langsung kode MDX terhadap SQL.
- **Bagi Pengembang & Akademik:** Menyajikan rujukan implementasi Data Warehouse *end-to-end* yang teruji otomatis, aman secara kredensial/privasi, dan dapat dijalankan baik secara online maupun lokal.

### 1.5 Batasan Proyek
- **Sumber dan cakupan data:** Hanya transaksi penjualan online (`OnlineOrderFlag = 1`) pada basis data `adventureworks` (`38` bulan aktif; tahun 2011 parsial 8 bulan dan 2014 parsial 6 bulan).
- **Grain & satuan nilai:** Satu baris fakta merepresentasikan satu detail produk pesanan (`SalesOrderDetailID`). Nilai moneter menggunakan satuan sumber netral tanpa asumsi konversi ke USD. Pajak (`TaxAmt`) dan ongkos kirim (`Freight`) tingkat header tidak diduplikasi ke tabel fakta detail.
- **Keterbatasan atribut & privasi:** `SalesPersonID` bernilai `NULL` pada 100% pesanan online sehingga dimensi tenaga penjual tidak dibuat; tarif diskon aktual baris transaksi (`unit_price_discount`) bernilai `0,00`, berbeda dari estimasi referensi katalog (`discount_pct`, `48.530,24`). Pada layanan publik, identitas pelanggan dianonimkan (`Pelanggan xxxxx` melalui `dim_customer_public`) untuk melindungi PII.

---

## BAB II. LANDASAN TEORI DAN METODOLOGI

### 2.1 Data Warehouse dan Business Intelligence
Menurut Inmon (2005), *Data Warehouse* adalah kumpulan data yang berorientasi subjek (*subject-oriented*), terintegrasi (*integrated*), memiliki variasi waktu (*time-variant*), dan bersifat tetap (*non-volatile*) untuk mendukung pengambilan keputusan manajemen. Kimball & Ross (2013) menekankan pemodelan dimensional (*Star Schema*) agar struktur data mudah dipahami pengguna bisnis dan cepat untuk agregasi analitik.

### 2.2 Pemodelan Dimensional
Model dimensional proyek memakai **Star Schema**, yakni satu tabel fakta pusat (`fact_online_sales`) yang terhubung ke tujuh tabel dimensi:
- **Grain:** Satu baris fakta = satu detail item produk dalam satu pesanan online (`sales_detail_key`).
- **Surrogate Key:** Kunci primer buatan bertipe integer pada setiap dimensi untuk memisahkan DW dari kunci OLTP dan mendukung riwayat *SCD Tipe 2* pada `dim_product`.
- **Measures Aditif vs Non-Aditif:** `line_total` dan `order_qty` bersifat aditif, sedangkan `COUNT(DISTINCT sales_order_id)` dan `COUNT(DISTINCT customer_id)` bersifat non-aditif sehingga wajib dihitung ulang di setiap irisan agregasi.
- **Degenerate Dimension:** `sales_order_id` disimpan langsung di tabel fakta tanpa tabel dimensi terpisah untuk mendukung fitur *Penjelajah Pesanan*.
- **Unknown Member (`-1`):** Baris standar pada setiap dimensi untuk menjaga integritas referensial ketika nilai OLTP kosong (terutama `currency_key = -1`).

### 2.3 Extract, Transform, Load (ETL)
Proses ETL mengekstrak data dari OLTP `adventureworks` (`Extract`), membersihkan tipe data, melakukan *lookup surrogate key*, memetakan nilai kosong ke `-1`, dan menerapkan SCD Tipe 2 pada `dim_product` (`Transform`), lalu memuat seluruh dimensi sebelum tabel fakta (`Load`) secara idempoten melalui Pentaho Data Integration (Spoon/Kitchen).

### 2.4 OLAP, Mondrian, JPivot, dan MDX
*Online Analytical Processing* (OLAP) memungkinkan analisis multidimensi melalui *slice*, *dice*, *drill-down* (mis. Tahun → Kuartal → Bulan), *roll-up*, dan *pivot* (*swap axes*). Proyek ini memanfaatkan **Mondrian ROLAP** untuk menerjemahkan kueri **MDX** ke SQL pada MySQL/MariaDB serta **JPivot** di atas Apache Tomcat sebagai tabel pivot interaktif dengan 17 kontrol native.

### 2.5 Perbedaan Dashboard, Analysis, Eksplorasi, dan OLAP View
- **Dashboard (`/`):** Pemantauan eksekutif dalam satu alur baca (4 KPI → Tren bulanan → Rincian produk, wilayah, promosi, pelanggan, kurs, pengiriman) dengan filter global, cross-filter, dan ekspor CSV aman.
- **Analysis (`/analysis`):** Telaah mendalam berbasis narasi terikat data (`data-v`), validasi `data-expect`, perbandingan adil YTD, rekomendasi bisnis, *Catatan Data*, tautan ke kueri OLAP, dan *Penjelajah Pesanan* berpaginasi.
- **Eksplorasi (`/eksplorasi`):** Diagram **Interactive Sankey** 3 tahap (*Kategori → Subkategori → Wilayah*) untuk melihat alur kontribusi tanpa duplikasi *join*, dilengkapi pengecekan konservasi nilai otomatis.
- **OLAP View (`/olap/view.jsp?query=mondrian`):** Tabel pivot Mondrian–JPivot native dengan 17 tombol toolbar, 9 pilihan query resmi, dan panel inspektor **MDX OLAP / SQL Pembanding / Rekonsiliasi / 6 Contoh Uji MDX**.

### 2.6 Objek, Sumber, dan Perangkat

**Tabel 2.1 — Arsitektur Perangkat dan Lingkungan Teknologi Proyek**

| Komponen | Produksi Permanen (Always-Online 24/7) | Replikasi Lokal (`README.md` Bag. 16) |
|---|---|---|
| Sumber & DBMS DW | MySQL 8 (`adventureworks_dw_haura_bersih`, `dim_tanggal` 2.192 baris) | MariaDB `10.4.32` (XAMPP v3.3.0, `adventureworks_dw`) |
| ETL | Pentaho Data Integration (PDI 9.x / Spoon & Kitchen CLI) | Pentaho Data Integration (PDI 9.x / Spoon & Kitchen CLI) |
| OLAP Engine & Server | Mondrian ROLAP + JPivot pada Apache Tomcat 9 (LXC Ubuntu 22.04), OpenJDK 11 | Mondrian ROLAP + JPivot pada Tomcat `8.5.96` / 9, Connector/J `8.0.33`, JDK 11 |
| Backend API | PHP-FPM (`:9000`) via Caddy (`:8081`), akun read-only `SELECT` | PHP `8.0.30` / `8.2.12` built-in server (`:3333`), akun `dashboard_ro` |
| Frontend & Visualisasi | HTML5, CSS3, Vanilla JS, SVG Charts & Sankey (`vercel-site/` & `deployment/app/`) | HTML5, Tailwind CSS, Chart.js, Vanilla JS (`dashboard/`) |
| Hosting & Reverse Proxy | Server LXC Proxmox `ildsrv` + Caddy + Cloudflare Named Tunnel (`kel02-dwo.islab.web.id`) + Vercel Production (`kel02-online-sales-dashboard.vercel.app`) | Localhost (`127.0.0.1:3333` & `localhost:8080`) |
| Version Control & QA | GitHub (`main` & `release/kel02-production`, tag `v1.0`), Playwright Chromium, 320+ tes otomatis (`deployment/tests/run-all.sh`) | `php -l`, `node --check`, `git diff --check`, *fresh-install test* 40 PNG |

### 2.7 Tahapan Metodologi dan Validasi
Pelaksanaan proyek mengikuti alur Kimball dari Pekan 9 hingga Pekan 15: (1) Piagam proyek & profiling OLTP, (2) *Bus Matrix* & *Star Schema V2*, (3) DDL idempoten & uji constraint PK/FK/NOT NULL, (4) ETL Pentaho & audit idempotensi, (5) Skema Mondrian XML & rekonsiliasi MDX vs SQL, (6) Pengembangan API baca-saja, 4 laman analitik, dan integrasi JPivot 17 kontrol, serta (7) Hardening keamanan, deployment permanen LXC + Vercel, pengujian otomatis 320+ assertion, dan *fresh-install test* oleh anggota non-penulis README.

---

## BAB III. HASIL DAN PEMBAHASAN

### 3.1 Ringkasan Pelaksanaan Pekan 9–15

**Tabel 3.1 — Ringkasan Pelaksanaan Proyek Pekan 9–15**

| Pekan | Fokus Utama | Hasil / Keputusan / Bukti Utama |
|:---:|---|---|
| **9** | Perencanaan, Piagam Proyek & Profiling Data | Ruang lingkup `OnlineOrderFlag = 1`, 7 pertanyaan bisnis (PB-01–PB-07), `docs/piagam-proyek.md`, 10 bukti profiling di `bukti/database/`. |
| **10** | Desain Star Schema, ETL, Cube & Wireframe | Laporan [`laporan/pekan-10.md`](pekan-10.md): `docs/bus-matrix.md`, `docs/Star-Schema-V2.png`, `docs/kamus-data.md`, `docs/mapping.md`, `docs/scd-strategy.md`, dan wireframe awal di GitHub. |
| **11** | Implementasi RDBMS & Pengujian Constraint | Laporan [`laporan/pekan-11.md`](pekan-11.md): eksekusi `sql/ddl.sql` (7 dimensi + 1 fakta), standardisasi `dim_tanggal` 2.192 baris, uji PK/FK/NOT NULL (`sql/pengujian/` & `bukti/database/11`–`16`). |
| **12** | Pembangunan & Eksekusi ETL Pentaho | Laporan [`laporan/pekan-12.md`](pekan-12.md): 8 transformasi (`01-dim-date.ktr` s.d. `08-fact-online-sales.ktr`) & `job_utama.kjb`; muat 60.398 fakta, SCD Tipe 2 produk, uji idempoten 2× (`bukti/etl/`). |
| **13** | OLAP Mondrian, Calculated Members & Rekonsiliasi | Laporan [`laporan/pekan-13.md`](pekan-13.md): `olap/schema.xml` lolos Schema Workbench (0 error), `DimensionUsage` Waktu, `ordinalColumn="bulan"`, 2 calculated members, 7 kueri MDX vs SQL (`olap/query.mdx`) cocok 100%. |
| **14** | Backend PHP, 3 Laman Web, Bukti OLAP & Query JPivot | Laporan [`laporan/pekan-14.md`](pekan-14.md) (commit `5d119f2`, `222ef89`, `a7f14a2`, `51d671d`): 11 bukti PNG PSW/SQL (`bukti/olap/`), backend PDO `dashboard/api/api.php`, Dashboard cross-filter, Analysis (`data-v`, Catatan Data, Explorer), OLAP View + query `aw_*.jsp`. |
| **15** | Audit Akhir, Hardening Keamanan, Dual Deployment & Uji Dari Nol | Laporan [`laporan/pekan-15.md`](pekan-15.md) & [`audit-perbandingan-dashboard-eas.md`](audit-perbandingan-dashboard-eas.md) (commit `18f82ad`, `17ff55a`, `bc6e044`, `3590e0f`, `0cbb651`, `516b5bd`, `79e35b1`, `48d464b`, `2db216c`, `42e6e82`): penambahan `aw_pelanggan.jsp` (PB-03), OLAP View standalone + panel MDX/SQL, Unduh CSV aman + pencarian pelanggan, Cloudflare Workers live (`workers.dev`), paket LXC/Vercel + Eksplorasi Sankey (`vercel-site/` & `deployment/`), audit keamanan repo, serta *fresh-install test* 40 PNG (`docs/uji-coba-anggota/`). |

**Uraian Ringkas Laporan Mingguan di GitHub (Pekan 9–15):**
- **Pekan 9 (Perencanaan & Profiling Awal):** Tim menyusun Piagam Proyek (`docs/piagam-proyek.md`), menetapkan ruang lingkup transaksi penjualan online (`OnlineOrderFlag = 1`), merumuskan 7 pertanyaan bisnis (PB-01–PB-07), serta menjalankan 10 kueri profiling OLTP (`sql/profiling/`, bukti `bukti/database/01`–`10`) yang menemukan ketiadaan `SalesPersonID` (100% NULL) dan 53,7% pesanan tanpa referensi kurs.
- **Pekan 10 (`laporan/pekan-10.md` — Perancangan Dimensional, ETL, Cube & Wireframe):** Merancang *Bus Matrix* (`docs/bus-matrix.md`), *Star Schema V2* (`docs/Star-Schema-V2.png`), kamus data (`docs/kamus-data.md`), pemetaan sumber–target (`docs/mapping.md`), strategi SCD Tipe 2 untuk `dim_product` (`docs/scd-strategy.md`), desain kubus awal, serta wireframe dashboard (`dashboard/wireframe-dashboard.html`).
- **Pekan 11 (`laporan/pekan-11.md` — Implementasi Fisik RDBMS & Uji Constraint):** Menjalankan `sql/ddl.sql` untuk membentuk 7 tabel dimensi dan 1 tabel fakta (`fact_online_sales`), menstandarkan dimensi waktu, serta memverifikasi integritas Primary Key, Foreign Key, dan NOT NULL (`sql/pengujian/` & `bukti/database/11`–`16`).
- **Pekan 12 (`laporan/pekan-12.md` — Pembangunan & Eksekusi ETL Pentaho):** Membangun 8 transformasi Pentaho (`etl/01-dim-date.ktr` s.d. `etl/08-fact-online-sales.ktr`) yang dirangkai dalam `etl/job_utama.kjb`; memuat 60.398 baris detail fakta dengan 0 orphan FK, melacak perubahan atribut produk via SCD Tipe 2, dan membuktikan idempotensi 2× eksekusi (`bukti/etl/01`–`06`).
- **Pekan 13 (`laporan/pekan-13.md` — Skema Mondrian OLAP & Kueri MDX):** Menyusun `olap/schema.xml` (*shared dimension* Waktu via `DimensionUsage`, `ordinalColumn="bulan"`, 5 *base measures*, dan 2 *calculated members*: AOV & Average Unit Price) serta 7 kueri MDX beserta SQL pembanding (`olap/query.mdx`, `olap/sql/pembanding/`).
- **Pekan 14 (`laporan/pekan-14.md` — Validasi PSW/MDX, Backend PHP PDO & Aplikasi 3 Laman):** Menyematkan 11 bukti eksekusi Pentaho Schema Workbench & SQL (`bukti/olap/`) dengan selisih `$0,00`, membangun backend PHP PDO read-only (`dashboard/api/api.php`), menyatukan navigasi 3 laman (Dashboard, Analysis `data-v`, OLAP View), dan mengimplementasikan file query JPivot Tomcat (`olap/tomcat/WEB-INF/queries/aw_*.jsp`).
- **Pekan 15 (`laporan/pekan-15.md` & `audit-perbandingan-dashboard-eas.md` — Audit Akhir, Hardening Keamanan, Dual Deployment & Fresh-Install Test):** Menambahkan `aw_pelanggan.jsp` (PB-03), panel kode MDX & SQL Pembanding di `olap-view.html`, fitur Unduh CSV aman (anti *formula injection*) & pencarian pelanggan di Dashboard, deployment online Cloudflare Workers (`workers.dev`) dan paket produksi LXC/Vercel + Eksplorasi Sankey (`vercel-site/` & `deployment/`), membersihkan kredensial literal dari GitHub, serta menyelesaikan uji instalasi dari nol oleh anggota non-penulis README (Siti Annisa Safitri, 40 screenshot di `docs/uji-coba-anggota/`).

### 3.2 Perancangan Data Warehouse
- **Grain:** Satu baris pada `fact_online_sales` merepresentasikan satu baris detail item produk dalam satu pesanan penjualan online (`sales_detail_key`).
- **Struktur Star Schema:** 1 tabel fakta (`fact_online_sales`) yang berelasi via *surrogate key* ke 7 tabel dimensi: `dim_tanggal`/`dim_date`, `dim_product`, `dim_customer`, `dim_territory`, `dim_promotion`, `dim_currency`, dan `dim_ship_method`.
- **Keputusan Desain:** `dim_product` menerapkan SCD Tipe 2 (`effective_from`, `effective_to`, `is_current`) untuk menjaga riwayat harga/biaya; `sales_order_id` menjadi *degenerate dimension*; dimensi tenaga penjual tidak dibuat karena `SalesPersonID` kosong pada seluruh transaksi online.

![Gambar 3.1 — Rancangan Star Schema V2 Data Warehouse adventureworks_dw](../docs/Star-Schema-V2.png)
*Gambar 3.1 — Rancangan Star Schema V2 Data Warehouse `adventureworks_dw` dengan 1 tabel fakta dan 7 tabel dimensi.*

### 3.3 Implementasi Database Data Warehouse
Basis data fisik menerapkan tipe numerik presisi (`DECIMAL`) untuk nilai uang, *foreign key* pada seluruh kolom kunci fakta, view kubus publik non-PII (`v_online_sales_cube` dan `dim_customer_public` pada lingkungan produksi), serta akun baca-saja yang hanya memiliki hak `SELECT` (terbukti menolak perintah `DELETE` dengan `ERROR 1142 (42000): DELETE command denied`).

**Tabel 3.2 — Ringkasan Objek dan Jumlah Baris Basis Data DW Produksi (`adventureworks_dw_haura_bersih`)**

| Objek | Jumlah Baris | Keterangan |
|---|---:|---|
| `fact_online_sales` / `v_online_sales_cube` | `60.398` | Grain 1 item detail pesanan (`27.659` pesanan unik; `60.398` unit) |
| `dim_tanggal` (standar 2010–2015) | `2.192` | Kalender penuh + placeholder `-1` (38 bulan transaksi aktif: `2011-05-30` s.d. `2014-06-29`) |
| `dim_product` | `998` | Termasuk `293` produk multi-versi SCD Tipe 2 + placeholder `-1` |
| `dim_customer` / `dim_customer_public` | `18.485` | `18.484` pelanggan aktif (pseudonim bebas PII di publik) + placeholder `-1` |
| `dim_territory` | `11` | `10` wilayah penjualan dalam 3 grup regional + placeholder `-1` |
| `dim_promotion` | `17` | `16` kategori promosi/diskon + placeholder `-1` |
| `dim_currency` | `13.533` | `13.532` baris kurs historis + placeholder `-1` (`Tanpa Referensi Kurs`) |
| `dim_ship_method` | `6` | `5` metode kirim (transaksi online 100% memakai `XRQ - TRUCK GROUND`) + placeholder `-1` |

*Catatan:* Arsip dump lokal XAMPP (`sql/adventureworks_dw (2).sql`, diuji pada `README.md` Bagian 16) memiliki jumlah baris fakta, pesanan unik, unit, dan total penjualan yang identik (`60.398` baris / `27.659` pesanan / `29.358.677,22`), dengan nama tabel tanggal `dim_date` (`1.124` baris).

![Gambar 3.2 — Reverse Engineering ERD Basis Data Fisik adventureworks_dw](../docs/erd-dbeaver-reverse-engineering.png)
*Gambar 3.2 — Struktur ERD fisik basis data `adventureworks_dw` hasil reverse engineering di DBeaver.*

### 3.4 Proses ETL dan Kualitas Data
Alur ETL dijalankan secara terurut melalui `etl/job_utama.kjb` (dimensi terlebih dahulu, kemudian fakta) dan teruji idempoten ketika dijalankan dua kali berturut-turut tanpa menghasilkan duplikasi baris.

**Tabel 3.3 — Ringkasan Pemetaan Sumber, Transformasi, dan Validasi ETL**

| Sumber (OLTP `adventureworks`) | Target DW | Transformasi Utama | Validasi |
|---|---|---|---|
| `sales_salesorderheader` (tanggal) | `dim_tanggal` / `dim_date` | Generasi `tanggal_key` (`YYYYMMDD`), `tahun`, `semester`, `kuartal`, `bulan` (1–12), `nama_bulan` | `2.192` baris standar (produksi), urutan bulan kronologis valid |
| `production_product`, `subcategory`, `category` | `dim_product` | Denormalisasi 3 level hierarki + **SCD Tipe 2** (`effective_from`, `effective_to`, `is_current`) | `293` produk multi-versi SCD2, `0` orphan FK |
| `sales_customer`, `person_person` | `dim_customer` | Penggabungan atribut pelanggan + anonimisasi pada view publik `dim_customer_public` | `18.484` pelanggan aktif unik, `0` PII di publik |
| `sales_salesterritory`, `specialoffer`, `currencyrate`, `purchasing_shipmethod` | `dim_territory`, `dim_promotion`, `dim_currency`, `dim_ship_method` | Pemberian *surrogate key* + baris *unknown member* (`-1`) untuk nilai `NULL` | Seluruh dimensi memiliki placeholder `-1` |
| `sales_salesorderheader` + `sales_salesorderdetail` (`OnlineOrderFlag = 1`) | `fact_online_sales` | *Lookup* 7 *surrogate key*, pemetaan kurs kosong ke `-1`, perhitungan `line_total` | `60.398` baris cocok 100% dengan staging |

![Gambar 3.3 — Eksekusi Sukses Job Utama ETL pada Pentaho Data Integration](../bukti/etl/03-job-utama-sukses.png)
*Gambar 3.3 — Bukti eksekusi sukses seluruh tahapan ETL melalui `job_utama.kjb` di Pentaho Data Integration.*

**Audit Kualitas Data:**
- **Unknown Member (`-1`):** `0` baris jatuh ke `-1` pada Tanggal, Produk, Pelanggan, Wilayah, Promosi, dan Metode Kirim. Pada Kurs (`dim_currency`), sebanyak `33.400` baris detail (`14.860` pesanan = `53,7%`) memang tidak memiliki `CurrencyRateID` di sumber OLTP dan dilaporkan secara transparan sebagai *Tanpa Referensi Kurs* (tidak diasumsikan USD).
- **Periode Parsial:** Tahun 2011 hanya memiliki 8 bulan data (Mei–Des) dan 2014 hanya 6 bulan (Jan–Jun). Seluruh perbandingan pertumbuhan antar-tahun menggunakan periode sepadan (*Year-to-Date* Jan–Jun).

### 3.5 Implementasi OLAP
Skema kubus produksi `deployment/olap/schema.xml` (sejajar dengan `olap/schema.xml` untuk lokal XAMPP) memakai *shared dimension* `<Dimension type="TimeDimension" name="Tanggal">` melalui `<DimensionUsage>`, atribut `ordinalColumn="bulan"` agar bulan urut kronologis, level produk berbasis natural key `product_id` (menggabungkan versi SCD Tipe 2), dimensi pelanggan anonim `dim_customer_public`, serta *calculated members* (`Average Order Value`, `Average Unit Price`, `Orders per Customer`, `Units per Order`, dll.). Seluruh file JSP telah bebas `jdbcUser="root"` dan membaca akun baca-saja dari environment Tomcat.

**Tabel 3.4 — Daftar Query MDX OLAP pada Kubus `OnlineSalesCube`**

| PB | Query Produksi (LXC/Vercel) | Query Lokal (XAMPP) | Dimensi & Measure Utama | Status |
|:---:|---|---|---|:---:|
| Umum | `mondrian`, `kel02-00_query` | `adventureworks` | Waktu × Produk · seluruh Base & Calculated Measures | **PASS** |
| **PB-01** | `kel02-01_query` | `aw_waktu` | Kalender (Tahun/Kuartal/Bulan) · Sales Amount, Qty, Orders, AOV | **PASS** |
| **PB-02** | `kel02-02_query` | `aw_produk` | Kategori, Subkategori & Produk · Sales Amount, Qty, Avg Unit Price | **PASS** |
| **PB-03** | `kel02-03_query` | `aw_pelanggan` | `TOPCOUNT` Pelanggan Anonim (`Pelanggan xxxxx`) · Sales, Orders, AOV | **PASS** |
| **PB-04** | `kel02-04_query` | `aw_wilayah` | Grup Wilayah & 10 Wilayah · Sales Amount, Orders, AOV | **PASS** |
| **PB-05** | `kel02-05_query` | `aw_promosi` | Program Promosi · Sales Amount, Qty, Total Rows | **PASS** |
| **PB-06** | `kel02-06_query` | `aw_kurs` | Referensi Kurs vs Tanpa Kurs (`-1`) · Sales Amount, Orders | **PASS** |
| **PB-07** | `kel02-07_query` | `aw_kirim` | Metode Pengiriman (`XRQ - TRUCK GROUND`) · Sales, Orders, Qty | **PASS** |

### 3.6 Hasil Dashboard
Dashboard produksi (`https://kel02-online-sales-dashboard.vercel.app/`) maupun versi lokal (`dashboard/wireframe-dashboard.html`) menyajikan 4 kartu KPI utama, grafik tren bulanan & tahunan (PB-01) dengan penanda ekspansi katalog Mei 2013, rincian kategori/subkategori/Top 10 produk (PB-02), distribusi grup & wilayah dengan cross-filter (PB-04), promosi & diskon (PB-05), kurs (PB-06), pengiriman (PB-07), daftar pesanan 27K, simulasi *what-if*, serta ekspor **Unduh CSV aman** (proteksi *formula injection* + UTF-8 BOM).

![Gambar 3.4 — Dashboard Produksi Live (4 Kartu KPI, Filter Global & Tren Bulanan PB-01)](../docs/uji-coba-anggota/4_produksi_live/01-dashboard-live.png)
*Gambar 3.4 — Dashboard produksi live (`kel02-online-sales-dashboard.vercel.app`): 4 kartu KPI (`29.358.677,22`, `27.659` pesanan, `18.484` pelanggan, `60.398` unit), pertumbuhan sepadan `+138,7% YoY`, filter global, dan grafik tren bulanan dengan penanda Mei 2013.*

**Tabel 3.5 — Pemetaan Pertanyaan Bisnis, Visualisasi, dan Filter Dashboard**

| Kode | Pertanyaan Bisnis | Visual / Indikator | Filter yang Berlaku |
|:---:|---|---|---|
| **PB-01** | Tren penjualan bulanan & tahunan | 4 Kartu KPI + Grafik Tren Bulanan & Batang Tahunan + Delta YTD | Tahun, Wilayah, Kategori |
| **PB-02** | Kategori, subkategori & Top 10 produk | Komposisi Kategori + Top 8 Subkategori + Tabel Top 10 Produk | Tahun, Wilayah, Kategori |
| **PB-03** | Pelanggan aktif & terbesar | KPI Pelanggan Aktif (`18.484`) + Tabel Top 10 Pelanggan Anonim + Pencarian | Tahun, Wilayah, Kategori |
| **PB-04** | Penjualan per grup & wilayah | Ringkasan 3 Grup Regional + Grafik 10 Wilayah (interaktif cross-filter) | Tahun, Kategori |
| **PB-05** | Program promosi & estimasi diskon | Proporsi Berlabel Promo (`2.051.070,14`) + Estimasi Referensi (`48.530,24`) | Tahun, Wilayah, Kategori |
| **PB-06** | Kelengkapan referensi kurs | Perbandingan Ber-kurs (`12.799`) vs Tanpa Kurs (`14.860` / `53,7%`) | Tahun, Wilayah, Kategori |
| **PB-07** | Distribusi metode pengiriman | Ringkasan Metode Pengiriman (`XRQ - TRUCK GROUND`, `100%`) | Tahun, Wilayah, Kategori |

### 3.7 Hasil Analysis dan Eksplorasi Sankey
Laman **Analysis** (`/analysis`) memetakan 7 pertanyaan bisnis dengan angka narasi terikat `data-v`, pemeriksaan `data-expect`, *Catatan Data*, tautan 1 klik ke query OLAP terkait, dan **Penjelajah Pesanan** untuk 27.659 transaksi (`sales_order_id`). Laman **Eksplorasi** (`/eksplorasi`) melengkapinya dengan diagram **Interactive Sankey** 3 tahap (*Kategori → Subkategori → Wilayah*, 17 subkategori) yang memverifikasi konservasi total secara otomatis (`Σ Tahap 1 = Σ Tahap 2 = Σ Tahap 3 = 29.358.677,22`, selisih `0,00`).

![Gambar 3.5 — Laman Analysis Produksi Live (Ringkasan Dinamis data-v & Temuan 7 PB)](../docs/uji-coba-anggota/4_produksi_live/02-analysis-live.png)
*Gambar 3.5 — Laman Analysis produksi live menampilkan 4 ringkasan metrik dan temuan utama dengan angka bergaris bawah terikat data (`data-v`) serta indikator validasi `Sesuai data`.*

![Gambar 3.6 — Laman Eksplorasi Alur Penjualan (Interactive Sankey Kategori ke Subkategori ke Wilayah)](../docs/uji-coba-anggota/4_produksi_live/03-eksplorasi-sankey-live.png)
*Gambar 3.6 — Laman Eksplorasi Sankey live menampilkan 103 jalur aliran penjualan dengan status `Terkonservasi` (selisih `0,00`) dan pemisahan hitungan pesanan unik `27.659`.*

![Gambar 3.7 — Laman Analysis: Penjelajah Pesanan sales_order_id (27.659 Pesanan)](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135332.png)
*Gambar 3.7 — Fitur Penjelajah Pesanan pada laman Analysis (bukti uji lokal non-penulis README) dengan filter Tahun, Kategori, Wilayah, dan pencarian nomor pesanan `SO...`.*

**Tabel 3.6 — Ringkasan Temuan Berbasis Data dan Rekomendasi pada Laman Analysis**

| No. | Temuan Berbasis Data | Bukti Angka | Rekomendasi Strategis |
|:---:|---|---|---|
| 1 | Pertumbuhan kuat 2013 dan semester I 2014 dengan normalisasi AOV pasca-ekspansi katalog | 2013 naik **68,4%** (`10,76 jt` vs `6,39 jt`); Jan–Jun 2014 naik **138,7%** (`8,32 jt` vs `3,49 jt`); AOV bergeser dari `2.400,60` ke `756,15` pasca-Mei 2013 | Gunakan perbandingan periode sepadan (YTD) untuk evaluasi 2014 dan bedakan penurunan AOV akibat volume aksesori dari pelemahan omzet. |
| 2 | Nilai penjualan terkonsentrasi pada *Bikes*, sementara volume unit dipimpin *Accessories* | *Bikes* **96,5%** nilai (`28,32 jt`, `15.205` unit); *Accessories* `36.092` unit namun `2,4%` nilai (`700,76 rb`) | Terapkan *bundling* aksesori dan *clothing* pada pembelian sepeda (*Road/Mountain/Touring Bikes*) untuk menaikkan nilai transaksi per pesanan. |
| 3 | Pasar terpusat di Australia & Amerika Utara dengan celah pencatatan kurs & logistik tunggal | Australia **30,9%** (`9,06 jt`), North America **38,7%** (`11,37 jt`); `14.860` pesanan (`53,7%`) tanpa kurs; `100%` kirim via `XRQ - TRUCK GROUND` | Pertahankan layanan pasar utama, wajibkan pencatatan kode mata uang/kurs di sistem transaksi, dan evaluasi diversifikasi mitra pengiriman. |

### 3.8 Bukti OLAP View Mondrian–JPivot (17 Kontrol Toolbar Native)
Laman OLAP View (`https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian`) menayangkan JPivot native dari Apache Tomcat 9 melalui reverse proxy satu origin yang mempertahankan sesi `JSESSIONID`. Seluruh **17 kontrol toolbar native** berfungsi langsung, dilengkapi panel inspektor **MDX OLAP**, **SQL Pembanding**, **Rekonsiliasi**, dan **6 contoh uji MDX** di bawah tabel pivot.

![Gambar 3.8 — OLAP View Mondrian–JPivot (Tampilan Awal, 17 Toolbar Native & 9 Query Resmi)](../docs/uji-coba-anggota/4_produksi_live/04-olap-jpivot-awal.png)
*Gambar 3.8 — Tampilan **Query Awal** (`mondrian`): 17 ikon toolbar JPivot native, 9 tombol query resmi (Analisis Umum, Q0 Baseline, PB-01 s.d. PB-07), serta tabel `Semua Tanggal × Semua Produk` (`29.358.677,22` / `60.398` unit / `27.659` pesanan / `18.484` pelanggan).*

![Gambar 3.9 — OLAP View Mondrian–JPivot (Hasil Drill-Down Tahun 2013 ke Kuartal 1–4)](../docs/uji-coba-anggota/4_produksi_live/05-olap-jpivot-drilldown-2013.png)
*Gambar 3.9 — Tampilan **Setelah Drill-Down** pada OLAP View live: klik tombol `+` pada tahun `2013` (`10.761.913,88`) mengurai hierarki ke Kuartal `1` (`1.508.560,02`), `2` (`1.978.972,74`), `3` (`2.963.547,58`), dan `4` (`4.310.833,55`) untuk setiap kategori produk (*Accessories*, *Bikes*, *Clothing*) dengan jumlah subtotal cocok 100%.*

### 3.9 Rekonsiliasi Angka
Pengujian konsistensi dilakukan pada 4 jalur (Dashboard, Analysis/Eksplorasi, OLAP MDX JPivot, dan SQL Pembanding) terhadap basis data DW produksi (`adventureworks_dw_haura_bersih`).

**Tabel 3.7 — Rekonsiliasi Angka per Tahun (Dashboard, Analysis/API, OLAP MDX, dan SQL Pembanding)**

| Tahun | Measure | Dashboard | Analysis / Eksplorasi | OLAP (MDX) | SQL Pembanding | Status / Selisih |
|:---:|---|---:|---:|---:|---:|:---:|
| **2011*** | Sales Amount (Orders) | `3.881.710,66` (1.207) | `3.881.710,66` (1.207) | `3.881.710,66` (1.207) | `3.881.710,66` (1.207) | **PASS (`0,00`)** |
| **2012** | Sales Amount (Orders) | `6.391.633,40` (2.747) | `6.391.633,40` (2.747) | `6.391.633,40` (2.747) | `6.391.633,40` (2.747) | **PASS (`0,00`)** |
| **2013** | Sales Amount (Orders) | `10.761.913,88` (12.636) | `10.761.913,88` (12.636) | `10.761.913,88` (12.636) | `10.761.913,88` (12.636) | **PASS (`0,00`)** |
| **2014*** | Sales Amount (Orders) | `8.323.419,28` (11.069) | `8.323.419,28` (11.069) | `8.323.419,28` (11.069) | `8.323.419,28` (11.069) | **PASS (`0,00`)** |
| **TOTAL** | **Sales (Orders / Unit)** | **`29.358.677,22` (27.659 / 60.398)** | **`29.358.677,22` (27.659 / 60.398)** | **`29.358.677,22` (27.659 / 60.398)** | **`29.358.677,22` (27.659 / 60.398)** | **PASS (`0,00`)** |

*\*Tahun parsial: 2011 (Mei–Des, 8 bulan) dan 2014 (Jan–Jun, 6 bulan). Catatan arsip lokal XAMPP (`sql/adventureworks_dw (2).sql`, rentang `31 Mei 2011 – 30 Juni 2014`): terdapat pergeseran tanggal +1 hari pada batas akhir tahun (`2011: 3.863.120,21`, `2012: 6.390.599,95`, `2013: 10.732.127,33`, `2014: 8.372.829,73`), tetapi total keseluruhan 60.398 baris fakta identik `29.358.677,22` (selisih `0,00`).*

### 3.10 Pengujian Sistem, Keamanan, dan Fresh-Install Test

**Tabel 3.8 — Ringkasan Pengujian Sistem, Keamanan, dan *Fresh-Install Test***

| Pengujian | Skenario | Hasil | Bukti |
|---|---|:---:|---|
| **4 Laman Produksi Live (Vercel)** | Uji `/`, `/analysis`, `/eksplorasi`, `/olap/view.jsp?query=mondrian` (HTTP 200, 0 console/HTTP error, 0 overflow, konservasi Sankey 0,00, bebas PII) | **PASS** | `docs/uji-coba-anggota/4_produksi_live/` (5 PNG) & `hasil-pengujian-olap-jpivot-live.md` |
| **OLAP 9 Query & 17 Toolbar JPivot** | Uji 9 query resmi, Slice `2013` (`10.761.913,88`), MDX Editor Dice `Bikes × Australia` (`8.852.050,00`), Drill-Down, Drill-Through (0 PII), Chart PNG, Print PDF Aman, Export Excel `.xls` | **PASS** | `docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md` |
| **Keamanan & Paket Produksi** | Uji 9 skenario negatif (traversal `400`, SQLi `400`, `testpage.jsp` FORM auth, `mdxquery`/`xmla`/`web.xml` diblokir, export tanpa sesi `400`), `DELETE` ditolak (`ERROR 1142`), `320+` tes `run-all.sh`, `942` checksum SHA-256 | **PASS** | `deployment/tests/run-all.sh`, `deployment/scripts/verify-package.sh`, `hasil-pengujian-olap-jpivot-live.md` |
| **Fresh-Install Test (Lokal XAMPP)** | Instalasi ulang dari nol mengikuti `README.md` oleh anggota non-penulis README (**Siti Annisa Safitri**, 20 Des 2026) — 8 query JPivot, Dashboard, Analysis, API, `php -l`, `node --check` | **PASS** | `docs/uji-coba-anggota/catatan-uji-coba-anggota.md` + 40 PNG (`1_Dashboard/`, `2_Analysis/`, `3_jpivot/`) |

### 3.11 Tautan Produk dan Repositori

Proyek ini menyediakan **dua jalur akses online yang saling melengkapi** beserta repositori sumber resmi:

- **Repositori GitHub:** https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline
- **Branch & Tag Rilis:** `main` & `release/kel02-production` (tag `v1.0`)
- **Video Paparan / Demo:** *[Isi tautan YouTube / Google Drive setelah video diunggah]*

**A. Jalur Live Demo Utama EAS — Cloudflare Workers (`dashboard/` + MySQL PDO Live + Mondrian JPivot Live):**
- **Dashboard Utama (Wireframe Aktif + Unduh CSV Aman):** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/wireframe-dashboard.html
- **Laman Analysis Live (MySQL PDO + Penjelajah Pesanan):** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/analysis.html
- **Laman OLAP View Live (Mondrian JPivot + Panel MDX & SQL Pembanding):** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/olap-view.html

**B. Jalur Publik 24/7 (Vercel Snapshot Non-PII + Eksplorasi Sankey) & Paket Produksi LXC Proxmox:**
- **Dashboard 24/7 & What-If (Vercel):** https://kel02-online-sales-dashboard.vercel.app/
- **Analysis 7 PB (Vercel):** https://kel02-online-sales-dashboard.vercel.app/analysis
- **Eksplorasi Sankey (Vercel):** https://kel02-online-sales-dashboard.vercel.app/eksplorasi
- **OLAP View JPivot Native (Proxy LXC):** https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian
- **Origin Server LXC Proxmox (`ildsrv`):** https://kel02-dwo.islab.web.id/

### 3.12 Kontribusi Anggota

**Tabel 3.9 — Kontribusi Anggota Kelompok 02 (Terverifikasi Riwayat Commit Git)**

| Nama | NPM | Peran Utama | Pekerjaan Utama | Bukti Utama di Repositori |
|---|---|---|---|---|
| **Dea Kusuma Ningrum** | 23082010048 | Project Manager & Business Analyst | Perumusan Piagam Proyek & PB-01–PB-07; koordinasi & penyelarasan konstruksi lintas bagian; **audit menyeluruh (database, rekonsiliasi 4 arah, aturan EAS, keamanan repo, & perbandingan deployment)**; revisi portabilitas Mondrian & `README.md`; pengembangan **OLAP View standalone (`olap-view.html`) + panel kode MDX & SQL Pembanding**, penambahan query **PB-03 (`aw_pelanggan.jsp`)**, fitur **Unduh CSV aman** (anti *formula injection*) & pencarian pelanggan; implementasi & hardening **Cloudflare Workers reverse proxy live** (`worker.js`, `wrangler.jsonc`, `.assetsignore`); serta penyusunan & finalisasi laporan Pekan 10–15 dan Laporan Akhir Proyek | `docs/piagam-proyek.md`, `laporan/` (`pekan-10`–`15`, `laporan-akhir-proyek.md`, `audit-perbandingan-dashboard-eas.md`), `README.md`, `dashboard/olap-view.html`, `dashboard/wireframe-dashboard.html`, `olap/tomcat/WEB-INF/queries/aw_pelanggan.jsp`, `worker.js`, `wrangler.jsonc` |
| **Haura Taqiya Azza Nabila** | 23082010165 | OLAP & Dashboard Developer | Kueri MDX PB-01–PB-07, *calculated members*, infrastruktur produksi LXC Proxmox (Caddy + PHP-FPM + Tomcat 9 + Cloudflare Named Tunnel), Vercel Production + proxy OLAP, laman Eksplorasi Sankey, 17 kontrol JPivot native + inspektor MDX/SQL, `dim_customer_public` non-PII, dan 320+ tes otomatis | `olap/query.mdx`, `deployment/`, `vercel-site/`, `docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md` |
| **Fivediniar Edra Primaulidina** | 23082010046 | Data Engineer & ETL Developer | Implementasi DDL `adventureworks_dw`, 8 transformasi & Master Job ETL Pentaho (SCD Tipe 2 + idempotensi), backend PHP PDO `dashboard/api/api.php`, portabilitas JSP Tomcat & navbar 3 laman lokal | `sql/ddl.sql`, `etl/`, `dashboard/api/api.php`, `bukti/etl/` |
| **Alifa Zuriyatul Haq** | 23082010050 | Data Quality, Testing & Documentation | Profiling OLTP, pengujian constraint PK/FK/NOT NULL, skrip rekonsiliasi angka SQL vs MDX, validasi AOV, dan dokumentasi bukti pengujian database/ETL/OLAP | `sql/profiling/`, `sql/pengujian/`, `bukti/database/`, `bukti/olap/` |
| **Siti Annisa Safitri** | 23082010045 | DW & Dimensional Modeler | Perancangan *Bus Matrix*, *Star Schema V2*, skema Mondrian `olap/schema.xml` (`DimensionUsage` & `ordinalColumn`), serta **pelaksana *fresh-install test* dari nol (40 PNG)** | `docs/Star-Schema-V2.png`, `olap/schema.xml`, `docs/uji-coba-anggota/` |

---

## BAB IV. PENUTUP

### 4.1 Kesimpulan
1. Data Warehouse penjualan online berbasis *Star Schema V2* (1 tabel fakta `60.398` baris detail dan 7 tabel dimensi dengan `dim_tanggal` standar `2.192` baris) berhasil dibangun dan diisi melalui alur ETL Pentaho Data Integration secara idempoten lengkap dengan SCD Tipe 2 pada produk (`293` produk multi-versi) serta pemetaan *unknown member* (`-1`).
2. Lapisan OLAP Mondrian/JPivot menyediakan 9 query resmi produksi (dan 8 query replikasi lokal) beserta seluruh **17 kontrol toolbar native** dan panel inspektor MDX/SQL, tanpa ketergantungan pada komponen rentan Apache FOP 0.94 maupun kebocoran PII pelanggan.
3. Aplikasi web empat laman (**Dashboard**, **Analysis**, **Eksplorasi Sankey**, dan **OLAP View**) telah aktif secara permanen 24/7 melalui kombinasi server LXC Proxmox (`kel02-dwo.islab.web.id`) dan Vercel Production (`kel02-online-sales-dashboard.vercel.app`), sekaligus tetap dapat direplikasi dari nol pada perangkat lokal Windows/XAMPP.
4. Rekonsiliasi angka antara Dashboard, Analysis, Eksplorasi Sankey, OLAP MDX, dan SQL Pembanding mencapai kecocokan **100% (selisih `0,00`)** pada total `29.358.677,22` (`27.659` pesanan unik; `60.398` unit), dan prosedur instalasi `README.md` telah teruji oleh anggota non-penulis README (40 screenshot).

### 4.2 Keterbatasan
- **Cakupan data sumber:** Tahun 2011 (`8` bulan) dan 2014 (`6` bulan) bersifat parsial; `53,7%` pesanan (`14.860` pesanan) tidak memiliki referensi kurs; metode pengiriman tunggal (`XRQ - TRUCK GROUND`); dan tidak tersedia biaya pengiriman per item untuk menghitung margin bersih (*net profit*).
- **Penyelarasan origin LXC `/api/*`:** Pembaruan `deployment/config/Caddyfile.template` (`env REMOTE_ADDR 127.0.0.1` agar endpoint `/api/*` di origin publik menerima trafik dari konektor Tunnel LAN) sudah lolos uji otomatis di repositori dan tinggal dijalankan ulang melalui `UPDATE-CADDY.sh` pada server LXC; sementara itu, seluruh akses pengguna melalui Vercel Production sudah berjalan penuh di keempat laman.
- **Variasi lingkungan lokal:** Pada pengujian *fresh-install* Windows/XAMPP, lokasi folder XAMPP (`C:\xampp4\tomcat`) dan versi Tomcat (`8.5.96` vs `9`) dapat berbeda antar-perangkat sehingga pengguna tetap perlu menyesuaikan variabel path lokal.

### 4.3 Saran Pengembangan
1. Menjadwalkan pemuatan ETL inkremental otomatis (*cron* / Pentaho Kitchen terjadwal) agar data transaksi baru masuk secara berkala tanpa muat ulang penuh.
2. Memperluas data mart ke kanal penjualan *reseller* (`OnlineOrderFlag = 0`) serta menyertakan analisis margin keuntungan bersih apabila data biaya logistik per item tersedia.
3. Menambahkan validasi wajib kode mata uang/kurs pada sistem transaksi hulu agar proporsi *unknown member* kurs (`53,7%`) dapat ditekan.

### 4.4 Refleksi Tim
Kendala teknis utama yang berhasil diselesaikan tim mencakup urutan bulan alfabetis di Mondrian (diatasi dengan `ordinalColumn="bulan"`), perbedaan versi JDBC & path XAMPP saat *fresh-install test* (diatasi dengan standardisasi Connector/J `8.0.33` dan variabel `$tomcat` di `README.md`), ketergantungan prototipe Quick Tunnel pada laptop lokal (diatasi dengan migrasi ke server LXC Proxmox permanen + Cloudflare Named Tunnel + Vercel proxy `JSESSIONID`), serta penghapusan PII pelanggan dan komponen FOP lama agar layanan aman diakses publik. Dari seluruh tahapan ini, tim belajar pentingnya disiplin grain, rekonsiliasi berlapis, kebersihan keamanan repositori publik, dan pengujian langsung oleh anggota yang tidak menulis panduan.

---

## DAFTAR PUSTAKA

[1] Kimball, R., & Ross, M. (2013). *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling* (3rd ed.). John Wiley & Sons.
[2] Inmon, W. H. (2005). *Building the Data Warehouse* (4th ed.). John Wiley & Sons.
[3] Microsoft Corporation. (2024). *AdventureWorks Sample Databases Documentation*. Microsoft Learn. https://learn.microsoft.com/en-us/sql/samples/adventureworks-install-configure
[4] Hitachi Vantara. (2024). *Pentaho Data Integration & Mondrian OLAP Schema Documentation*. https://help.hitachivantara.com/
[5] Apache Software Foundation. (2024). *Apache Tomcat 9 Documentation*. https://tomcat.apache.org/tomcat-9.0-doc/
[6] Caddy Web Server. (2026). *Caddy Documentation — Reverse Proxy & FastCGI*. https://caddyserver.com/docs/
[7] Cloudflare, Inc. (2026). *Cloudflare Tunnel Documentation*. https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/
[8] Vercel Inc. (2026). *Vercel Functions & Routing Documentation*. https://vercel.com/docs

---

## LAMPIRAN (DI LUAR BATAS 20 HALAMAN)

Seluruh berkas lampiran teknis tersimpan rapi di repositori tanpa menyertakan kata sandi, token, maupun kredensial rahasia:
- **Lampiran A — Laporan Mingguan Lengkap Pekan 10–15:** [`laporan/pekan-10.md`](pekan-10.md), [`pekan-11.md`](pekan-11.md), [`pekan-12.md`](pekan-12.md), [`pekan-13.md`](pekan-13.md), [`pekan-14.md`](pekan-14.md), [`pekan-15.md`](pekan-15.md).
- **Lampiran B — Kamus Data, Bus Matrix & Mapping Sumber–Target:** [`docs/kamus-data.md`](../docs/kamus-data.md), [`docs/bus-matrix.md`](../docs/bus-matrix.md), [`docs/mapping.md`](../docs/mapping.md), [`docs/scd-strategy.md`](../docs/scd-strategy.md).
- **Lampiran C — DDL, SQL Validasi, Query MDX & Konfigurasi Non-Rahasia:** [`sql/ddl.sql`](../sql/ddl.sql), [`sql/pengujian/`](../sql/pengujian/), [`olap/schema.xml`](../olap/schema.xml), [`deployment/olap/schema.xml`](../deployment/olap/schema.xml), [`olap/query.mdx`](../olap/query.mdx), [`olap/sql/pembanding/`](../olap/sql/pembanding/), [`dashboard/api/config.example.php`](../dashboard/api/config.example.php).
- **Lampiran D — Bukti Screenshot Database, ETL, & OLAP:** [`bukti/database/`](../bukti/database/) (17 PNG), [`bukti/etl/`](../bukti/etl/) (6 PNG), [`bukti/olap/`](../bukti/olap/) (11 PNG), [`bukti/audit-final/`](../bukti/audit-final/) (2 PNG).
- **Lampiran E — Bukti Fresh-Install Test & Pengujian Live Produksi:** [`docs/uji-coba-anggota/catatan-uji-coba-anggota.md`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md) (40 PNG pada `1_Dashboard/`, `2_Analysis/`, `3_jpivot/`) serta [`docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md`](../docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md) beserta 5 PNG produksi live di [`docs/uji-coba-anggota/4_produksi_live/`](../docs/uji-coba-anggota/4_produksi_live/).
- **Lampiran F — Paket Deployment Produksi LXC & Vercel:** [`deployment/`](../deployment/) (`Caddyfile.template`, `UPDATE-KEL02.sh`, `UPDATE-CADDY.sh`, `tests/run-all.sh`, `SHA256SUMS`), [`vercel-site/`](../vercel-site/) (`api/olap-proxy.js`, `vercel.json`), serta [`README.md`](../README.md).
