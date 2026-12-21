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

Puji syukur ke hadirat Tuhan Yang Maha Esa atas rahmat dan karunia-Nya sehingga **Laporan Akhir Proyek Data Warehouse Penjualan Online AdventureWorks** ini dapat diselesaikan tepat waktu. Laporan ini disusun sebagai dokumentasi menyeluruh atas perancangan, implementasi, pengujian, dan demonstrasi sistem Data Warehouse, ETL, OLAP, Dashboard interaktif, serta halaman Analysis yang dikerjakan oleh Kelompok 02 selama satu semester pada mata kuliah Data Warehouse.

Proyek ini berfokus pada proses bisnis penjualan online (*Online Sales* dengan `OnlineOrderFlag = 1`) pada basis data operasional AdventureWorks. Melalui pendekatan pemodelan dimensional *Star Schema*, tim membangun basis data `adventureworks_dw` berisi 60.398 baris detail fakta dan 7 tabel dimensi, mengotomatisasi alur ETL dengan Pentaho Data Integration, menyediakan kubus OLAP multidimensi pada Mondrian/JPivot, serta menyajikan aplikasi web tiga laman (Dashboard, Analysis, dan OLAP View) yang terhubung langsung ke MySQL melalui backend PHP baca-saja dan dapat diakses secara online melalui Cloudflare Workers.

Ucapan terima kasih yang sebesar-besarnya kami sampaikan kepada dosen pengampu mata kuliah Data Warehouse selaku *project sponsor* atas arahan, masukan evaluasi mingguan, dan standar rekonsiliasi data yang ketat, serta kepada seluruh anggota Kelompok 02 yang telah berkontribusi aktif dari tahap perancangan hingga pengujian instalasi dari nol (*fresh-install test*). Semoga dokumentasi ini bermanfaat sebagai rujukan akademik maupun teknis bagi pengembangan sistem analitik data selanjutnya.

Surabaya, 20 Desember 2026  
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
| **BAB III. Hasil dan Pembahasan** | Progres Pekan 9–15, desain DW, implementasi DB, ETL, OLAP, Dashboard, Analysis, JPivot, rekonsiliasi, pengujian, tautan, kontribusi |
| **BAB IV. Penutup** | Kesimpulan, keterbatasan, saran pengembangan, refleksi tim |
| **Daftar Pustaka** | Referensi buku, standar dokumentasi, dan teknologi proyek |
| **Lampiran** | Indeks laporan mingguan, kamus data, DDL/SQL/MDX, bukti screenshot, fresh-install, deployment |

**Daftar Gambar:**
1. Gambar 3.1 — Rancangan *Star Schema V2* Data Warehouse `adventureworks_dw`
2. Gambar 3.2 — Reverse Engineering ERD Basis Data Fisik `adventureworks_dw`
3. Gambar 3.3 — Eksekusi Sukses *Job Utama* ETL pada Pentaho Data Integration
4. Gambar 3.4 — Dashboard Utama (4 Kartu KPI & Tren Penjualan Bulanan P1)
5. Gambar 3.5 — Dashboard Bagian Bawah (Produk P2, Cross-Filter Wilayah P4, Promosi P5, Top 10 Pelanggan P3)
6. Gambar 3.6 — Laman Analysis (Ringkasan Dinamis `data-v` & 4 Temuan Utama)
7. Gambar 3.7 — Laman Analysis (Penjelajah Pesanan `sales_order_id` — 27.659 Pesanan)
8. Gambar 3.8 — OLAP View Mondrian–JPivot (Query Awal PB-01 Waktu & Panel MDX/SQL)
9. Gambar 3.9 — OLAP View Mondrian–JPivot (Hasil *Drill-Down* Hierarki Waktu × Produk)

**Daftar Tabel:**
1. Tabel 0.1 — Indikator Final Terverifikasi Proyek
2. Tabel 2.1 — Arsitektur Perangkat dan Versi Teknologi Proyek
3. Tabel 3.1 — Ringkasan Pelaksanaan Proyek Pekan 9–15
4. Tabel 3.2 — Ringkasan Objek dan Jumlah Baris Basis Data `adventureworks_dw`
5. Tabel 3.3 — Ringkasan Pemetaan Sumber, Transformasi, dan Validasi ETL
6. Tabel 3.4 — Daftar Query MDX OLAP pada Kubus `OnlineSalesCube`
7. Tabel 3.5 — Pemetaan Pertanyaan Bisnis, Visualisasi, dan Filter Dashboard
8. Tabel 3.6 — Ringkasan Temuan Berbasis Data dan Rekomendasi pada Laman Analysis
9. Tabel 3.7 — Rekonsiliasi Angka per Tahun (Dashboard, API, OLAP MDX, dan SQL Pembanding)
10. Tabel 3.8 — Ringkasan Pengujian Sistem dan *Fresh-Install Test*
11. Tabel 3.9 — Kontribusi Anggota Kelompok 02

---

## RINGKASAN PROYEK

**Latar dan Tujuan:** Data transaksi operasional AdventureWorks tersimpan dalam skema OLTP ternormalisasi yang tidak optimal untuk agregasi lintas dimensi. Proyek ini merancang, membangun, dan memvalidasi Data Warehouse penjualan online (`adventureworks_dw`) beserta lapisan analitik OLAP (Mondrian/JPivot), Dashboard interaktif, dan laman Analysis untuk mendukung pengambilan keputusan manajerial berbasis data akurat.

**Pertanyaan Bisnis (PB-01 s.d. PB-07):**
1. **PB-01 (Waktu):** Bagaimana tren nilai penjualan, volume unit, jumlah pesanan unik, dan AOV per tahun dan bulan?
2. **PB-02 (Produk):** Kategori, subkategori, dan 10 produk apa yang menghasilkan kontribusi penjualan tertinggi?
3. **PB-03 (Pelanggan):** Siapa 10 pelanggan VIP dengan total belanja online tertinggi dan berapa frekuensi pesanannya?
4. **PB-04 (Wilayah):** Wilayah dan grup geografis mana yang memberikan kontribusi omzet terbesar?
5. **PB-05 (Promosi):** Bagaimana distribusi penjualan dan estimasi diskon menurut program promosi?
6. **PB-06 (Mata Uang/Kurs):** Berapa proporsi pesanan online yang memiliki referensi kurs dibandingkan tanpa referensi kurs?
7. **PB-07 (Pengiriman):** Bagaimana sebaran pesanan online menurut metode pengiriman yang digunakan?

**Sumber Data dan Cakupan:** Database OLTP `adventureworks` (MySQL/MariaDB), difilter khusus untuk transaksi penjualan online (`OnlineOrderFlag = 1`), mencakup rentang tanggal 31 Mei 2011 hingga 30 Juni 2014 pada grain satu baris detail pesanan (`SalesOrderDetailID`). Pajak (`TaxAmt`) dan ongkos kirim (`Freight`) pada tingkat header serta `SalesPersonID` (seluruhnya `NULL` pada transaksi online) tidak dijadikan measure aditif untuk mencegah penggandaan nilai.

**Tabel 0.1 — Indikator Final Terverifikasi Proyek**

| Indikator | Nilai Final Terverifikasi |
|---|---|
| Jumlah baris `fact_online_sales` | 60.398 baris detail transaksi |
| Rentang tanggal | 31 Mei 2011 – 30 Juni 2014 (38 bulan aktif; tahun parsial: 2011 & 2014) |
| Jumlah pesanan unik (`COUNT DISTINCT`) | 27.659 pesanan (`sales_order_id`) |
| Pelanggan aktif unik | 18.484 pelanggan (`customer_id` bisnis) |
| Total penjualan (`SUM(line_total)`) | `$29.358.677,22` (AOV `$1.061,45`; rata-rata harga unit `$486,09`) |
| Jumlah dimensi | 7 dimensi (`dim_date`, `dim_product`, `dim_customer`, `dim_territory`, `dim_promotion`, `dim_currency`, `dim_ship_method`) |
| Jumlah query MDX / JPivot | 8 query aktif (`adventureworks` Ringkasan + `aw_waktu` s.d. `aw_kirim` untuk PB-01–PB-07) |

**Tiga Temuan Utama:**
1. **Pertumbuhan kuat pada 2013 dan paruh pertama 2014:** Penjualan tahun penuh 2013 naik **67,9%** dibanding 2012 (`$10,73 juta` vs `$6,39 juta`), dan periode Jan–Jun 2014 (`$8,37 juta`) naik **139,9%** dibanding Jan–Jun 2013 (`$3,49 juta`).
2. **Dominasi kategori Bikes vs volume Accessories:** Kategori *Bikes* menyumbang **96,5%** omzet (`$28,32 juta`, 15.205 unit, rata-rata `$1.862,42`/unit), sedangkan *Accessories* memimpin volume unit (36.092 unit) namun hanya 2,4% omzet (`$700,76 ribu`).
3. **Konsentrasi geografis dan kelengkapan atribut operasional:** *Australia* menjadi wilayah tunggal terbesar (**30,9%** / `$9,06 juta`), *North America* menjadi grup terbesar (`$11,37 juta`), sebanyak **53,7%** pesanan (14.860 pesanan) tidak memiliki referensi kurs (`currency_rate_id = -1`), dan **100%** pesanan menggunakan metode kirim tunggal `XRQ - TRUCK GROUND`.

**Hasil Akhir:** Seluruh komponen — DDL & DW `adventureworks_dw`, ETL Pentaho (dengan SCD Tipe 2 pada `dim_product`), Kubus OLAP Mondrian/JPivot (`olap/schema.xml` & 8 query JSP), API PHP read-only (`dashboard/api/api.php`), aplikasi web tiga laman (`wireframe-dashboard.html`, `analysis.html`, `olap-view.html` lengkap dengan Unduh CSV aman & panel MDX/SQL), deployment online via Cloudflare Workers (`workers.dev`), serta uji instalasi dari nol (*fresh-install test*) oleh anggota non-penulis README — berhasil diselesaikan dengan kecocokan angka **100%** (selisih `$0,00`).

---

## BAB I. PENDAHULUAN

### 1.1 Latar Belakang
Transaksi e-commerce pada perusahaan ritel skala besar seperti AdventureWorks menghasilkan puluhan ribu baris detail pesanan yang tersebar pada banyak tabel operasional ternormalisasi (OLTP). Menjawab pertanyaan analitis multidimensi — seperti tren penjualan bulanan per kategori, identifikasi pelanggan VIP, kontribusi wilayah, hingga kelengkapan data kurs — secara langsung pada basis data OLTP membutuhkan *join* berulang yang lambat dan rentan menghasilkan angka tidak konsisten (misalnya penggandaan jumlah pesanan ketika diagregasi pada grain detail).

Oleh karena itu, dibutuhkan sebuah **Data Warehouse** berarsitektur *Star Schema* yang memisahkan beban kerja analitik dari sistem transaksional, dipadukan dengan proses **ETL** terstandar, mesin **OLAP** (Mondrian/JPivot) untuk eksplorasi *slice/dice/drill-down*, serta **Dashboard** dan laman **Analysis** yang menyajikan visualisasi interaktif sekaligus narasi temuan berbasis angka aktual.

### 1.2 Identifikasi dan Rumusan Masalah
Permasalahan yang diselesaikan melalui proyek ini dirumuskan menjadi tujuh pertanyaan bisnis inti:
1. Bagaimana pola pertumbuhan penjualan online, jumlah pesanan, volume unit, dan *Average Order Value* (AOV) dari waktu ke waktu (PB-01)?
2. Kategori dan produk apa yang mendominasi kontribusi penjualan serta bagaimana perbandingan harga rata-rata unitnya (PB-02)?
3. Siapa pelanggan dengan kontribusi belanja tertinggi dan bagaimana frekuensi pembelian berulangnya (PB-03)?
4. Bagaimana distribusi kontribusi penjualan menurut wilayah dan grup geografis (PB-04)?
5. Seberapa besar proporsi transaksi yang terkait program promosi dan estimasi potongan referensinya (PB-05)?
6. Bagaimana kelengkapan referensi kurs mata uang pada pesanan online (PB-06)?
7. Bagaimana distribusi penggunaan metode pengiriman pada seluruh pesanan online (PB-07)?

### 1.3 Tujuan
1. Merancang model dimensional *Star Schema* yang mematuhi grain transaksi detail penjualan online dan mendukung *Slowly Changing Dimension* (SCD) Tipe 2 pada produk.
2. Mengimplementasikan basis data `adventureworks_dw` beserta alur ETL otomatis menggunakan Pentaho Data Integration (PDI).
3. Membangun skema kubus OLAP Mondrian (`olap/schema.xml`) dengan *shared dimension* Waktu (`DimensionUsage`), urutan bulan kronologis (`ordinalColumn`), *calculated members*, dan 8 kueri MDX/JPivot.
4. Mengembangkan aplikasi web tiga laman (Dashboard, Analysis, dan OLAP View) yang terhubung ke MySQL secara aman melalui API PHP baca-saja serta dapat diakses secara online.
5. Memvalidasi rekonsiliasi angka 100% antara Dashboard, Analysis/API, OLAP MDX, dan SQL pembanding, serta menguji reproduksibilitas instalasi dari nol oleh anggota non-penulis README.

### 1.4 Manfaat
- **Bagi Manajemen:** Memperoleh ringkasan KPI, tren penjualan, dan temuan strategis secara cepat melalui filter global, cross-filter wilayah, dan ekspor laporan CSV siap pakai.
- **Bagi Analis Data:** Dapat melakukan penelusuran mendalam (*drill-down*, *slice & dice*, dan *Penjelajah Pesanan* hingga nomor `sales_order_id`) sekaligus memeriksa konsistensi kode MDX dan SQL pembanding.
- **Bagi Pengembang & Akademik:** Menyediakan arsitektur Data Warehouse *end-to-end* yang terdokumentasi rapi, aman secara kredensial, dan mudah direproduksi pada perangkat lain.

### 1.5 Batasan Proyek
- **Sumber dan cakupan data:** Hanya transaksi penjualan online (`OnlineOrderFlag = 1`) pada basis data `adventureworks` periode 31 Mei 2011 – 30 Juni 2014 (tahun 2011 hanya Mei–Desember dan 2014 hanya Januari–Juni).
- **Grain & measure:** Satu baris fakta merepresentasikan satu detail produk pesanan (`SalesOrderDetailID`). Nilai uang memakai satuan sumber tanpa asumsi konversi valuta menyeluruh. Pajak (`TaxAmt`) dan ongkos kirim (`Freight`) tingkat header tidak diduplikasi ke tabel fakta detail.
- **Keterbatasan atribut sumber:** `SalesPersonID` bernilai `NULL` pada 100% pesanan online sehingga dimensi tenaga penjual tidak disertakan; diskon aktual pada baris detail (`unit_price_discount > 0`) berbeda dengan persentase referensi promosi (`discount_pct`).
- **Perangkat:** MariaDB/MySQL (XAMPP), Pentaho PDI 9.x, Pentaho Schema Workbench, Apache Tomcat 8.5.96 / 9 dengan Mondrian & JPivot, PHP 8.x PDO, Tailwind/Chart.js, dan Cloudflare Workers + Quick Tunnel untuk demo online.

---

## BAB II. LANDASAN TEORI DAN METODOLOGI

### 2.1 Data Warehouse dan Business Intelligence
Menurut Inmon (2005), *Data Warehouse* adalah kumpulan data yang berorientasi subjek (*subject-oriented*), terintegrasi (*integrated*), memiliki variasi waktu (*time-variant*), dan bersifat tetap (*non-volatile*) untuk mendukung proses pengambilan keputusan manajemen. Kimball & Ross (2013) menekankan pendekatan *bottom-up* berbasis *dimensional modeling* agar data mudah dipahami pengguna bisnis dan cepat untuk kueri analitik (*Business Intelligence*).

### 2.2 Pemodelan Dimensional
Model dimensional pada proyek ini menggunakan **Star Schema**, yaitu satu tabel fakta pusat (`fact_online_sales`) yang dikelilingi tujuh tabel dimensi. Konsep kunci yang diterapkan meliputi:
- **Grain:** Tingkat rincian paling dasar dari tabel fakta, yaitu 1 baris = 1 detail produk pesanan online (`sales_detail_key`).
- **Surrogate Key:** Kunci primer buatan bertipe integer pada setiap tabel dimensi untuk memisahkan DW dari perubahan kunci alami OLTP serta mendukung pelacakan riwayat (*SCD Tipe 2* pada `dim_product`).
- **Measures & Non-Additive Metrics:** `line_total` dan `order_qty` bersifat aditif, sedangkan `COUNT(DISTINCT sales_order_id)` dan `COUNT(DISTINCT customer_id)` bersifat non-aditif sehingga wajib dihitung ulang pada setiap irisan agregasi.
- **Degenerate Dimension:** Atribut `sales_order_id` disimpan langsung pada tabel fakta tanpa tabel dimensi terpisah untuk mendukung fitur *Penjelajah Pesanan*.
- **Unknown Member (`-1`):** Baris placeholder standar untuk menjaga integritas referensial ketika nilai sumber kosong (misalnya `currency_rate_id = -1`).

### 2.3 Extract, Transform, Load (ETL)
Proses ETL bertugas mengekstrak data dari skema OLTP `adventureworks` (`Extract`), membersihkan tipe data, melakukan *lookup surrogate key*, menangani nilai `NULL`/unknown, dan menerapkan SCD Tipe 2 (`Transform`), lalu memuat hasilnya ke tabel dimensi terlebih dahulu sebelum tabel fakta (`Load`) menggunakan Pentaho Data Integration (Spoon/Kitchen).

### 2.4 OLAP, Mondrian, JPivot, dan MDX
*Online Analytical Processing* (OLAP) memungkinkan analisis multidimensi melalui operasi *slice* (memilih satu irisan dimensi), *dice* (kombinasi beberapa filter dimensi), *drill-down* (menelusuri dari level ringkas ke detail, mis. Tahun → Kuartal → Bulan), *roll-up* (agregasi naik level), dan *pivot* (menukar baris/kolom). Proyek ini memakai **Mondrian ROLAP** yang menerjemahkan kueri **MDX** (*Multi-Dimensional eXpressions*) menjadi kueri SQL ke MariaDB, serta **JPivot** di atas Apache Tomcat sebagai antarmuka tabel pivot interaktif.

### 2.5 Perbedaan Dashboard dan Analysis
- **Dashboard (`wireframe-dashboard.html`):** Dirancang untuk pemantauan cepat (*at-a-glance*) oleh eksekutif dalam satu layar terstruktur (urutan baca: 4 KPI di atas → Tren bulanan di tengah → Rincian produk/wilayah/promosi/pelanggan di bawah) dengan filter global, cross-filter, dan ekspor CSV.
- **Analysis (`analysis.html`):** Dirancang untuk telaah mendalam dengan narasi temuan dinamis (`data-v`), perbandingan adil periode parsial (YTD), rekomendasi strategis, *Catatan Data* kualitas, tautan langsung ke kueri OLAP per dimensi, serta *Penjelajah Pesanan* berpaginasi.

### 2.6 Objek, Sumber, dan Perangkat

**Tabel 2.1 — Arsitektur Perangkat dan Versi Teknologi Proyek**

| Komponen | Teknologi / Versi |
|---|---|
| Sumber data (OLTP) | Basis data `adventureworks` (MySQL/MariaDB via XAMPP v3.3.0) |
| DBMS Data Warehouse | MariaDB `10.4.32` (skema target `adventureworks_dw`) |
| ETL | Pentaho Data Integration (PDI / Spoon & Kitchen) |
| OLAP Engine & Server | Mondrian ROLAP + JPivot pada Apache Tomcat `8.5.96` / Tomcat 9, JDBC MySQL Connector/J `8.0.33`, JDK 11 / 17 |
| Backend API | PHP `8.0.30` / `8.2.12` (PDO MySQL, akun read-only `SELECT`) |
| Dashboard & Analysis | HTML5, Tailwind CSS, Chart.js, Vanilla JS (`config.js`, `app.js`, `olap-queries.js`) |
| Deployment & Version Control | GitHub (`main`, tag `v1.0`), Cloudflare Workers (`wrangler 4.176.0`) + Cloudflare Quick Tunnel (`cloudflared 2026.12.2`) |

### 2.7 Tahapan Metodologi Proyek
Pelaksanaan proyek mengikuti alur metodologi Kimball secara iteratif selama Pekan 9–15: (1) Analisis kebutuhan & piagam proyek, (2) *Data profiling* & pemodelan *Bus Matrix* / *Star Schema*, (3) Implementasi DDL fisik & uji constraint PK/FK/Not-Null, (4) Pengembangan & eksekusi ETL Pentaho, (5) Pembuatan skema Mondrian XML & rekonsiliasi MDX vs SQL, (6) Pembangunan API PHP, Dashboard, Analysis, & OLAP View, serta (7) Audit keamanan, deployment online, dan *fresh-install test* oleh anggota non-penulis README.

### 2.8 Metode Pengujian dan Validasi
1. **Validasi Struktur & Kualitas Data:** Uji constraint PK, FK, NOT NULL, *unknown member*, dan SCD Tipe 2 melalui skrip SQL pada `sql/pengujian/`.
2. **Rekonsiliasi Kuantitatif (4 Arah):** Membandingkan total omzet, unit, pesanan unik, dan AOV per tahun antara Dashboard, Analysis/API, Mondrian MDX, dan SQL pembanding (target selisih `$0,00`).
3. **Validasi Sintaks & Keamanan:** `php -l`, `node --check`, `wrangler deploy --dry-run`, uji negatif keamanan (`403`/`405`), dan pengujian *fallback* offline (`502`).
4. **Fresh-Install Test:** Instalasi ulang dari awal mengikuti `README.md` pada laptop anggota yang bukan penulis README.

---

## BAB III. HASIL DAN PEMBAHASAN

### 3.1 Ringkasan Pelaksanaan Pekan 9–15

**Tabel 3.1 — Ringkasan Pelaksanaan Proyek Pekan 9–15**

| Pekan | Fokus Utama | Hasil / Keputusan / Bukti Utama |
|:---:|---|---|
| **9** | Perencanaan, Piagam Proyek & Profiling Data | Penetapan ruang lingkup `OnlineOrderFlag = 1`, 7 pertanyaan bisnis (PB-01–PB-07), `docs/piagam-proyek.md`, dan 10 bukti profiling di `bukti/database/`. |
| **10** | Desain Star Schema, ETL, Cube & Wireframe | Penyusunan `docs/bus-matrix.md`, `docs/Star-Schema-V2.png`, `docs/kamus-data.md`, `docs/mapping.md`, `docs/scd-strategy.md`, dan wireframe awal. |
| **11** | Implementasi RDBMS & Pengujian Constraint | Eksekusi `sql/ddl.sql` membentuk 7 dimensi + 1 fakta beserta uji PK, FK, dan NOT NULL (`bukti/database/12`–`16`). |
| **12** | Pembangunan & Eksekusi ETL Pentaho | Pembuatan 8 transformasi (`01-dim-date.ktr` s.d. `08-fact-online-sales.ktr`) dan `job_utama.kjb`; muatan sukses 60.398 fakta + SCD Tipe 2 produk (`bukti/etl/`). |
| **13–14** | OLAP Mondrian, Calculated Members & Rekonsiliasi | `olap/schema.xml` lolos Schema Workbench (0 error), `DimensionUsage` Waktu, `ordinalColumn="bulan"`, 2 calculated members, 7 kueri MDX vs SQL cocok 100% (`bukti/olap/`). |
| **15** | Dashboard, Analysis, OLAP View, Deployment & Fresh Install | Backend `api.php`, 3 laman terintegrasi (`wireframe-dashboard.html`, `analysis.html`, `olap-view.html`), Unduh CSV aman, panel MDX/SQL, deployment live `workers.dev`, audit keamanan, dan *fresh-install test* 40 screenshot (`docs/uji-coba-anggota/`). |

### 3.2 Perancangan Data Warehouse
- **Grain:** Satu baris pada `fact_online_sales` menyatakan satu baris detail item produk dalam satu transaksi penjualan online (`sales_detail_key`).
- **Tabel Fakta & Dimensi:** 1 tabel fakta (`fact_online_sales`) yang berelasi melalui *surrogate key* ke 7 tabel dimensi: `dim_date` (`tanggal_key`), `dim_product` (`product_key`), `dim_customer` (`customer_key`), `dim_territory` (`territory_key`), `dim_promotion` (`promotion_key`), `dim_currency` (`currency_key`), dan `dim_ship_method` (`ship_method_key`).
- **Keputusan Desain:** Dimensi `dim_product` menerapkan SCD Tipe 2 (`effective_from`, `effective_to`, `is_current`) untuk mencatat riwayat harga/biaya produk; `sales_order_id` disimpan sebagai *degenerate dimension*; dimensi tenaga penjual tidak dibuat karena `SalesPersonID` kosong pada seluruh transaksi online.

![Gambar 3.1 — Rancangan Star Schema V2 Data Warehouse adventureworks_dw](../docs/Star-Schema-V2.png)  
*Gambar 3.1 — Rancangan Star Schema V2 Data Warehouse `adventureworks_dw` dengan 1 tabel fakta dan 7 tabel dimensi.*

### 3.3 Implementasi Database Data Warehouse
Basis data fisik diimplementasikan pada MariaDB `10.4.32` (`adventureworks_dw`) menggunakan `sql/ddl.sql` dengan tipe numerik presisi (`DECIMAL`) untuk nominal transaksi, indeks relasi *foreign key* pada seluruh kolom kunci fakta, serta akun baca-saja `dashboard_ro` (hanya hak `SELECT`).

**Tabel 3.2 — Ringkasan Objek dan Jumlah Baris Basis Data `adventureworks_dw`**

| Objek | Jumlah / Ukuran | Keterangan |
|---|---:|---|
| Tabel dimensi | 7 tabel | `dim_date`, `dim_product`, `dim_customer`, `dim_territory`, `dim_promotion`, `dim_currency`, `dim_ship_method` |
| Tabel fakta | 1 tabel | `fact_online_sales` (grain detail baris pesanan online) |
| Baris `fact_online_sales` | 60.398 baris | `COUNT(*)` terverifikasi langsung pada MariaDB |
| Baris `dim_date` | 1.124 baris | Rentang aktif 31 Mei 2011 – 30 Juni 2014 + anggota unknown |
| Baris dimensi lain | 130 produk · 92.420 pelanggan · 50 wilayah · 20 promosi · 12.331 kurs · 5 metode kirim | Termasuk versi SCD Tipe 2 produk dan placeholder `-1` |
| Pesanan unik | 27.659 pesanan | `COUNT(DISTINCT sales_order_id)` |

![Gambar 3.2 — Reverse Engineering ERD Basis Data Fisik adventureworks_dw](../docs/erd-dbeaver-reverse-engineering.png)  
*Gambar 3.2 — Struktur ERD fisik basis data `adventureworks_dw` hasil reverse engineering di DBeaver.*

### 3.4 Proses ETL dan Kualitas Data
Alur ETL dijalankan secara terurut melalui `etl/job_utama.kjb` (dimensi terlebih dahulu, kemudian fakta) agar seluruh relasi *foreign key* terpenuhi.

**Tabel 3.3 — Ringkasan Pemetaan Sumber, Transformasi, dan Validasi ETL**

| Sumber (OLTP `adventureworks`) | Target (`adventureworks_dw`) | Transformasi Utama | Validasi |
|---|---|---|---|
| `sales_salesorderheader` (tanggal transaksi) | `dim_date` | Generasi `tanggal_key` (`YYYYMMDD`), atribut `tahun`, `semester`, `kuartal`, `bulan` (1–12), `nama_bulan` | 1.124 baris, urutan bulan kronologis valid |
| `production_product`, `subcategory`, `category` | `dim_product` | Denormalisasi 3 level hierarki + **SCD Tipe 2** (`effective_from`, `effective_to`, `is_current`) | 130 baris, 0 orphan FK |
| `sales_customer`, `person_person` | `dim_customer` | Penggabungan nama pelanggan + pemetaan tipe pelanggan | 92.420 baris, 18.484 pelanggan aktif unik |
| `sales_salesterritory`, `specialoffer`, `currencyrate`, `purchasing_shipmethod` | `dim_territory`, `dim_promotion`, `dim_currency`, `dim_ship_method` | Pemberian *surrogate key* + baris *unknown member* (`-1`) untuk nilai `NULL` | Seluruh dimensi terisi & konsisten |
| `sales_salesorderheader` + `sales_salesorderdetail` (`OnlineOrderFlag = 1`) | `fact_online_sales` | *Lookup* 7 *surrogate key*, pemetaan kurs kosong ke `-1`, perhitungan `line_total` | 60.398 baris cocok 100% dengan staging |

![Gambar 3.3 — Eksekusi Sukses Job Utama ETL pada Pentaho Data Integration](../bukti/etl/03-job-utama-sukses.png)  
*Gambar 3.3 — Bukti eksekusi sukses seluruh tahapan ETL melalui `job_utama.kjb` di Pentaho Data Integration.*

**Analisis Kualitas Data:**
- **Unknown / NULL:** Sebanyak 14.860 pesanan (53,73%) tidak memiliki `CurrencyRateID` pada OLTP dan dipetakan secara eksplisit ke *unknown member* `-1` (`Tanpa Referensi Kurs`), tidak diasumsikan otomatis sebagai transaksi USD.
- **SCD Tipe 2 & Duplikasi Natural Key:** Produk yang mengalami perubahan harga/biaya dicatat sebagai versi baru di `dim_product` melalui *surrogate key* berbeda tanpa menimpa riwayat transaksi lama.
- **Periode Parsial:** Tahun 2011 hanya memiliki data Mei–Desember (8 bulan) dan tahun 2014 hanya Januari–Juni (6 bulan). Oleh sebab itu, Dashboard dan Analysis menerapkan perbandingan adil *Year-to-Date* (YTD) untuk tahun parsial agar pertumbuhan tidak disalahartikan.

### 3.5 Implementasi OLAP
Skema kubus `OnlineSalesCube` didefinisikan pada `olap/schema.xml` (tervalidasi 0 error di Pentaho Schema Workbench), memanfaatkan *shared dimension* `<Dimension type="TimeDimension" name="Waktu">` yang dipanggil lewat `<DimensionUsage name="Waktu" source="Waktu" foreignKey="tanggal_key"/>`, atribut `ordinalColumn="bulan"` agar bulan urut Januari–Desember, 5 *base measures*, serta 2 *calculated members* (`[Measures].[Average Order Value]` dan `[Measures].[Average Unit Price]`).

**Tabel 3.4 — Daftar Query MDX OLAP pada Kubus `OnlineSalesCube`**

| No. / PB | Query MDX / JSP | Dimensi & Measure Utama | Tujuan Bisnis | Status |
|:---:|---|---|---|:---:|
| Ringkasan | `adventureworks.jsp` | Waktu × Produk · seluruh Base & Calculated Measures | Ringkasan eksekutif multidimensi | **PASS** |
| **PB-01** | `aw_waktu.jsp` | `[Waktu].[Tahun]` · Sales Amount, Order Qty, Distinct Orders, AOV | Tren penjualan & pertumbuhan tahunan/bulanan | **PASS** |
| **PB-02** | `aw_produk.jsp` | `[Produk].[Kategori]` · Sales Amount, Order Qty, Avg Unit Price | Kontribusi kategori & rata-rata harga unit | **PASS** |
| **PB-03** | `aw_pelanggan.jsp` | `TOPCOUNT([Pelanggan], 10)` · Sales Amount, Distinct Orders, AOV | Identifikasi Top 10 pelanggan VIP | **PASS** |
| **PB-04** | `aw_wilayah.jsp` | `[Wilayah].[Grup Wilayah]` · Sales Amount, Distinct Orders, AOV | Kontribusi omzet per grup geografis | **PASS** |
| **PB-05** | `aw_promosi.jsp` | `[Promosi].[Penawaran]` · Sales Amount, Order Qty, Total Rows | Distribusi transaksi per program promosi | **PASS** |
| **PB-06** | `aw_kurs.jsp` | `[Mata Uang].[Mata Uang Tujuan]` · Sales Amount, Distinct Orders | Proporsi pesanan dengan/tanpa referensi kurs | **PASS** |
| **PB-07** | `aw_kirim.jsp` | `[Metode Kirim].[Metode Pengiriman]` · Sales Amount, Orders, Qty | Audit distribusi metode pengiriman | **PASS** |

Operasi OLAP yang telah diuji pada JPivot mencakup **slice & dice** (filter dimensi pada kubus navigator), **pivot** (*swap axes* baris/kolom), **drill-down** (membuka tombol `+` dari `Semua Waktu` → `2011..2014` → `Semester/Kuartal/Bulan` dan `Semua Produk` → `Bikes/Accessories/Clothing`), serta **roll-up** (menutup kembali level dengan tombol `−`).

### 3.6 Hasil Dashboard
Dashboard aktif ([`dashboard/wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html)) menyajikan visualisasi interaktif berbasis Chart.js yang mengambil data live dari MariaDB melalui `dashboard/api/api.php` (PDO *prepared statements*). Fitur utama meliputi filter global (Tahun, Wilayah, Kategori), **cross-filter klik batang wilayah**, indikator **chip filter aktif**, **pencarian cepat Top 10 Pelanggan**, loading overlay + notifikasi offline dengan tombol coba lagi, serta tombol **`↓ Unduh CSV`** yang dilengkapi proteksi *formula injection* (`csvCell`) dan UTF-8 BOM.

![Gambar 3.4 — Dashboard Utama (4 Kartu KPI & Tren Penjualan Bulanan P1)](../docs/uji-coba-anggota/1_Dashboard/Screenshot%202026-12-20%20132857.png)  
*Gambar 3.4 — Tampilan Dashboard utama: 4 kartu KPI tonal blue, filter global, indikator status `MySQL PDO Live`, dan grafik tren bulanan per kategori (P1).*

![Gambar 3.5 — Dashboard Bagian Bawah (Produk P2, Cross-Filter Wilayah P4, Promosi P5, Top 10 Pelanggan P3)](../docs/uji-coba-anggota/1_Dashboard/Screenshot%202026-12-20%20132926.png)  
*Gambar 3.5 — Tampilan bagian bawah Dashboard: Product Performance (P2), Territory Performance dengan Cross-Filter (P4), Promotion & Discount (P5), dan tabel Top 10 Pelanggan Aktif (P3).*

**Tabel 3.5 — Pemetaan Pertanyaan Bisnis, Visualisasi, dan Filter Dashboard**

| Kode | Pertanyaan Bisnis | Visual / Indikator | Filter yang Berlaku |
|:---:|---|---|---|
| **P1** | Tren penjualan bulanan per kategori | 4 Kartu KPI + Line Chart Tren Bulanan + Delta YoY/YTD | Tahun, Wilayah, Kategori, Cross-filter Wilayah |
| **P2** | Kategori & Top 10 Produk terlaris | Progress Bar Komposisi Kategori + Horizontal Bar Top 10 Produk | Tahun, Wilayah, Kategori, Cross-filter Wilayah |
| **P3** | Top 10 Pelanggan Aktif & VIP | KPI Pelanggan Aktif + Tabel Top 10 Pelanggan + Pencarian Cepat | Tahun, Wilayah, Kategori, Cross-filter Wilayah |
| **P4** | Penjualan per Wilayah & Grup | Horizontal Bar Wilayah (interaktif **Cross-Filter**) | Tahun, Kategori (semua batang wilayah tetap tampil untuk klik) |
| **P5** | Program Promosi & Estimasi Diskon | KPI Estimasi Diskon + Tabel Ringkasan Promosi | Tahun, Wilayah, Kategori, Cross-filter Wilayah |
| **P6** | Kelengkapan Referensi Kurs | Stacked Bar Proporsi Kurs + Rincian Kode Valuta (Halaman 2) | Tahun, Wilayah, Kategori, Cross-filter Wilayah |
| **P7** | Distribusi Metode Pengiriman | Horizontal Progress Bar Metode Kirim (Halaman 2) | Tahun, Wilayah, Kategori, Cross-filter Wilayah |

### 3.7 Hasil Analysis
Laman Analysis ([`dashboard/analysis.html`](../dashboard/analysis.html)) mengikuti seluruh 7 dimensi pada `olap/schema.xml`, memuat angka narasi dinamis via atribut `data-v` dari endpoint `api.php?q=analisis`, menyediakan bagian *Catatan Data* (key `-1`, kurs kosong, periode parsial, SCD Tipe 2), tautan 1 klik ke query OLAP terkait, serta **Penjelajah Pesanan** berpaginasi hingga tingkat nomor pesanan (`SO...`).

![Gambar 3.6 — Laman Analysis (Ringkasan Dinamis data-v & 4 Temuan Utama)](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135135.png)  
*Gambar 3.6 — Laman Analysis menampilkan kartu ringkasan dinamis dan 4 temuan utama berbasis angka aktual dari MySQL.*

![Gambar 3.7 — Laman Analysis (Penjelajah Pesanan sales_order_id — 27.659 Pesanan)](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135332.png)  
*Gambar 3.7 — Fitur Penjelajah Pesanan pada laman Analysis dengan filter Tahun, Kategori, Wilayah, dan pencarian nomor pesanan/nama pelanggan.*

**Tabel 3.6 — Ringkasan Temuan Berbasis Data dan Rekomendasi pada Laman Analysis**

| No. | Temuan Berbasis Data | Bukti Angka | Rekomendasi Strategis |
|:---:|---|---|---|
| 1 | Akselerasi pertumbuhan omzet pada 2013 dan paruh pertama 2014 | 2013 naik **67,9%** (`$10,73 jt` vs `$6,39 jt`); Jan–Jun 2014 naik **139,9%** (`$8,37 jt` vs `$3,49 jt`) | Gunakan basis perbandingan setara (YTD) untuk pelaporan manajemen 2014 dan alokasikan stok mengikuti pola lonjakan kuartal. |
| 2 | Omzet sangat terkonsentrasi pada kategori *Bikes*, sedangkan *Accessories* tinggi di volume unit | *Bikes* **96,5%** omzet (`$28,32 jt`, 15.205 unit); *Accessories* 36.092 unit namun 2,4% omzet (`$700,8 rb`) | Terapkan *cross-selling / bundling* aksesori dan *clothing* pada setiap pembelian sepeda untuk meningkatkan nilai keranjang belanja. |
| 3 | Konsentrasi geografis kuat di Australia & Amerika Utara, serta celah pencatatan kurs & logistik | Australia **30,9%** (`$9,06 jt`); 53,7% pesanan (14.860) tanpa referensi kurs; 100% kirim via `XRQ - TRUCK GROUND` | Perkuat retensi pasar utama (Australia, Southwest, Northwest), wajibkan pencatatan kurs pada sistem transaksi, dan evaluasi opsi ekspedisi tambahan. |

### 3.8 Bukti OLAP View Mondrian–JPivot
Laman OLAP View ([`dashboard/olap-view.html`](../dashboard/olap-view.html)) mengintegrasikan tabel pivot Mondrian–JPivot secara live di dalam antarmuka aplikasi lengkap dengan panel kode **MDX OLAP** dan **SQL Pembanding** per pertanyaan bisnis.

![Gambar 3.8 — OLAP View Mondrian–JPivot (Query Awal PB-01 Waktu & Panel MDX/SQL)](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135732.png)  
*Gambar 3.8 — Tampilan **Query Awal** PB-01 (`aw_waktu`): Dimensi `[Waktu].[Tahun]` pada level tahunan (`2011`–`2014`) beserta 6 measure (Sales Amount, Order Quantity, Distinct Orders, Active Customers, Average Order Value, Average Unit Price) dan panel kode MDX/SQL di bawahnya.*

![Gambar 3.9 — OLAP View Mondrian–JPivot (Hasil Drill-Down Hierarki Waktu x Produk)](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135618.png)  
*Gambar 3.9 — Tampilan **Setelah Drill-Down** pada Query Ringkasan (`adventureworks`): Level sebelum drill-down adalah `Semua Waktu × Semua Produk` (`$29.358.677,22`); setelah membuka tombol `+`, hierarki terurai ke level Tahun (`2011`–`2014`) dan Kategori Produk (`Accessories`, `Bikes`, `Clothing`) dengan nilai subtotal yang konsisten 100%.*

### 3.9 Rekonsiliasi Angka
Pengujian konsistensi dilakukan dengan membandingkan angka per tahun (2011–2014 dan Total) dari empat jalur berbeda: Dashboard, Analysis/API (`api.php`), OLAP MDX (Mondrian/JPivot), dan SQL Pembanding langsung pada MariaDB.

**Tabel 3.7 — Rekonsiliasi Angka per Tahun (Dashboard, API, OLAP MDX, dan SQL Pembanding)**

| Tahun | Measure | Dashboard | Analysis / API | OLAP (MDX) | SQL Pembanding | Status / Selisih |
|:---:|---|---:|---:|---:|---:|:---:|
| **2011** | Sales Amount (Orders) | `$3.863.120,21` (1.201) | `$3.863.120,21` (1.201) | `$3.863.120,21` (1.201) | `$3.863.120,21` (1.201) | **PASS (`$0,00`)** |
| **2012** | Sales Amount (Orders) | `$6.390.599,95` (2.743) | `$6.390.599,95` (2.743) | `$6.390.599,95` (2.743) | `$6.390.599,95` (2.743) | **PASS (`$0,00`)** |
| **2013** | Sales Amount (Orders) | `$10.732.127,33` (12.584) | `$10.732.127,33` (12.584) | `$10.732.127,33` (12.584) | `$10.732.127,33` (12.584) | **PASS (`$0,00`)** |
| **2014** | Sales Amount (Orders) | `$8.372.829,73` (11.131) | `$8.372.829,73` (11.131) | `$8.372.829,73` (11.131) | `$8.372.829,73` (11.131) | **PASS (`$0,00`)** |
| **TOTAL** | **Sales Amount (Orders / Unit)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$29.358.677,22` (27.659 / 60.398)** | **PASS (`$0,00`)** |

**Analisis Selisih:** Tidak ditemukan selisih nominal maupun jumlah baris/pesanan pada seluruh tahun maupun total keseluruhan (`selisih = $0,00`, `0` baris). Seluruh komponen membaca sumber fakta fisik `fact_online_sales` yang sama.

### 3.10 Pengujian dan Fresh-Install Test

**Tabel 3.8 — Ringkasan Pengujian Sistem dan *Fresh-Install Test***

| Pengujian | Skenario | Hasil | Bukti |
|---|---|:---:|---|
| **Dashboard** | Uji 4 KPI, P1–P7, filter Tahun/Wilayah/Kategori, cross-filter, pencarian pelanggan, Unduh CSV aman, offline fallback | **PASS** | `docs/uji-coba-anggota/1_Dashboard/` (15 PNG) & uji live `workers.dev` |
| **Analysis** | Uji `api.php?q=analisis`, narasi `data-v`, 4 grafik, Catatan Data, Penjelajah Pesanan 27.659 baris | **PASS** | `docs/uji-coba-anggota/2_Analysis/` (10 PNG) & uji live `workers.dev` |
| **OLAP** | Uji Mondrian/JPivot (Ringkasan + PB-01–PB-07, termasuk PB-03 `aw_pelanggan`), drill-down, cookie sesi `JSESSIONID`, panel MDX/SQL | **PASS** | `docs/uji-coba-anggota/3_jpivot/` (15 PNG) & `bukti/olap/` (11 PNG) |
| **Keamanan & Proxy** | Uji blokir `/api/create_readonly_user.sql` (`403`), `/api/config.php` (`403`), `POST` (`405`), fallback `530→502`, zero credentials di Git | **PASS** | `worker.js`, `dashboard/.assetsignore`, audit live `workers.dev` |
| **Fresh-Install Test** | Instalasi ulang dari nol mengikuti `README.md` oleh anggota non-penulis README (**Siti Annisa Safitri**, 20 Des 2026) | **PASS** | `docs/uji-coba-anggota/catatan-uji-coba-anggota.md` + 40 screenshot PNG |

### 3.11 Tautan Produk dan Repositori
- **Repositori GitHub:** https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline
- **Rilis / Tag:** `v1.0` (branch `main`, commit final Pekan 15 `79e35b1`)
- **Video Paparan / Demo:** *[Isi tautan YouTube / Google Drive setelah video diunggah]*
- **Dashboard Live (Cloudflare Workers):** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/wireframe-dashboard.html
- **Analysis Live:** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/analysis.html
- **OLAP View Live:** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/olap-view.html

### 3.12 Kontribusi Anggota

**Tabel 3.9 — Kontribusi Anggota Kelompok 02**

| Nama | NPM | Peran Utama | Pekerjaan Utama | Bukti |
|---|---|---|---|---|
| **Dea Kusuma Ningrum** | 23082010048 | Project Manager & Business Analyst | Koordinasi piagam proyek, pemetaan PB-01–PB-07, laporan mingguan & akhir, deployment online Cloudflare Workers, audit keamanan | `docs/piagam-proyek.md`, `laporan/`, `worker.js`, `wrangler.jsonc` |
| **Fivediniar Edra Primaulidina** | 23082010046 | Data Engineer & ETL Developer | Implementasi DDL `adventureworks_dw`, pembangunan & eksekusi ETL Pentaho (8 KTR + KJB), SCD Tipe 2, otomasi SQL pembanding | `sql/ddl.sql`, `etl/`, `bukti/etl/` |
| **Siti Annisa Safitri** | 23082010045 | DW & Dimensional Modeler | Perancangan Bus Matrix, Star Schema V2, skema Mondrian `olap/schema.xml` (`DimensionUsage` & `ordinalColumn`), serta **penguji *fresh-install test* dari nol** | `docs/Star-Schema-V2.png`, `olap/schema.xml`, `docs/uji-coba-anggota/` |
| **Haura Taqiya Azza Nabila** | 23082010165 | OLAP & Dashboard Developer | Penyusunan kueri MDX PB-01–PB-07, *calculated members*, backend `api.php`, Dashboard, Analysis, dan OLAP View + panel MDX/SQL | `olap/query.mdx`, `dashboard/` |
| **Alifa Zuriyatul Haq** | 23082010050 | Data Quality, Testing & Documentation | Profiling data, pengujian constraint PK/FK/Not-Null, rekonsiliasi angka MDX vs SQL, validasi AOV, dan dokumentasi bukti | `sql/pengujian/`, `bukti/database/`, `bukti/olap/` |

---

## BAB IV. PENUTUP

### 4.1 Kesimpulan
1. Data Warehouse penjualan online `adventureworks_dw` berbasis *Star Schema V2* (1 tabel fakta 60.398 baris dan 7 tabel dimensi) telah berhasil dirancang, dibangun, dan diisi melalui alur ETL Pentaho Data Integration lengkap dengan SCD Tipe 2 dan penanganan *unknown member* (`-1`).
2. Lapisan OLAP Mondrian/JPivot (`olap/schema.xml` dan 8 kueri JSP) berhasil menjawab seluruh 7 pertanyaan bisnis (PB-01 s.d. PB-07) dengan *shared dimension* Waktu, urutan bulan kronologis, serta dua *calculated members* (AOV dan Average Unit Price).
3. Aplikasi web tiga laman (**Dashboard**, **Analysis**, dan **OLAP View**) terhubung secara aman ke MariaDB melalui API PHP baca-saja, dapat diakses secara online dalam satu domain Cloudflare Workers (`workers.dev`), serta dilengkapi fitur ekspor CSV aman, pencarian pelanggan, dan panel kode MDX/SQL.
4. Rekonsiliasi angka antara Dashboard, Analysis/API, OLAP MDX, dan SQL pembanding menghasilkan kecocokan **100% (selisih `$0,00`)**, dan prosedur instalasi pada `README.md` telah tervalidasi melalui *fresh-install test* oleh anggota non-penulis README.

### 4.2 Keterbatasan
- **Cakupan data:** Tahun 2011 (8 bulan) dan 2014 (6 bulan) bersifat parsial; 53,73% pesanan tidak memiliki referensi kurs; dan tidak terdapat data biaya pengiriman per item untuk menghitung margin bersih (*net profit*).
- **Deployment demo online:** Arsitektur *hybrid* Cloudflare Workers + Quick Tunnel bergantung pada menyalanya laptop lokal selama sesi demo berlangsung; URL `trycloudflare.com` berubah jika proses tunnel direstart.
- **Lingkungan uji:** Pada pengujian *fresh-install* di laptop anggota, path XAMPP dan nama database lokal berbeda (`C:\xampp4\tomcat`, `adventureworks_dw_clean`, Tomcat 8.5.96), sehingga pengguna tetap perlu menyesuaikan variabel path dan kredensial lokal.

### 4.3 Saran Pengembangan
1. Memindahkan database MariaDB, PHP, dan Tomcat ke server VPS permanen atau kontainer Docker agar sistem online 24/7 tanpa bergantung pada laptop lokal.
2. Menambahkan jadwal ETL inkremental otomatis (cron/Airflow) dan memperluas data mart ke kanal penjualan reseller (`OnlineOrderFlag = 0`) serta analisis margin keuntungan bersih.
3. Menggunakan domain permanen dengan Cloudflare Named Tunnel (`config.yml`) jika tetap ingin menjalankan *self-hosted* dari server lokal.

### 4.4 Refleksi Tim
Kendala teknis terbesar yang dihadapi tim meliputi perbedaan urutan bulan alfabetis pada Mondrian (diatasi dengan `ordinalColumn="bulan"`), ketidakcocokan versi driver JDBC dan path XAMPP antar-laptop anggota saat *fresh-install test* (diatasi dengan standardisasi Connector/J `8.0.33` dan dokumentasi variabel `$tomcat`), serta kebutuhan menayangkan PHP + MySQL + Tomcat melalui satu domain HTTPS publik tanpa error CORS/sesi (diatasi dengan reverse proxy Cloudflare Workers dan *forwarding* cookie `JSESSIONID`). Melalui proyek ini, tim belajar pentingnya disiplin grain, rekonsiliasi angka berlapis, keamanan kredensial di repositori publik, serta dokumentasi yang benar-benar teruji oleh orang lain.

---

## DAFTAR PUSTAKA

[1] Kimball, R., & Ross, M. (2013). *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling* (3rd ed.). John Wiley & Sons.  
[2] Inmon, W. H. (2005). *Building the Data Warehouse* (4th ed.). John Wiley & Sons.  
[3] Microsoft Corporation. (2024). *AdventureWorks Sample Databases Documentation*. Microsoft Learn. https://learn.microsoft.com/en-us/sql/samples/adventureworks-install-configure  
[4] Hitachi Vantara. (2024). *Pentaho Data Integration & Mondrian OLAP Schema Documentation*. https://help.hitachivantara.com/  
[5] Apache Software Foundation. (2024). *Apache Tomcat Documentation*. https://tomcat.apache.org/  
[6] Cloudflare, Inc. (2026). *Cloudflare Workers & Cloudflare Tunnel Documentation*. https://developers.cloudflare.com/

---

## LAMPIRAN (DI LUAR BATAS 20 HALAMAN)

Seluruh berkas lampiran teknis tersimpan rapi di repositori tanpa menyertakan password, token, maupun kredensial rahasia:
- **Lampiran A — Laporan Mingguan Lengkap Pekan 10–15:** [`laporan/pekan-10.md`](pekan-10.md), [`pekan-11.md`](pekan-11.md), [`pekan-12.md`](pekan-12.md), [`pekan-13.md`](pekan-13.md), [`pekan-14.md`](pekan-14.md), [`pekan-15.md`](pekan-15.md).
- **Lampiran B — Kamus Data, Bus Matrix & Mapping Sumber–Target:** [`docs/kamus-data.md`](../docs/kamus-data.md), [`docs/bus-matrix.md`](../docs/bus-matrix.md), [`docs/mapping.md`](../docs/mapping.md), [`docs/scd-strategy.md`](../docs/scd-strategy.md).
- **Lampiran C — DDL, SQL Validasi, Query MDX & Konfigurasi Non-Rahasia:** [`sql/ddl.sql`](../sql/ddl.sql), [`sql/pengujian/`](../sql/pengujian/), [`olap/schema.xml`](../olap/schema.xml), [`olap/query.mdx`](../olap/query.mdx), [`olap/sql/pembanding/`](../olap/sql/pembanding/), [`dashboard/api/config.example.php`](../dashboard/api/config.example.php).
- **Lampiran D — Bukti Screenshot Tambahan Database, ETL, & OLAP:** [`bukti/database/`](../bukti/database/) (17 PNG), [`bukti/etl/`](../bukti/etl/) (6 PNG), [`bukti/olap/`](../bukti/olap/) (11 PNG), [`bukti/audit-final/`](../bukti/audit-final/) (2 PNG).
- **Lampiran E — Bukti Fresh-Install Test & Kontribusi Anggota:** [`docs/uji-coba-anggota/catatan-uji-coba-anggota.md`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md) beserta 40 screenshot PNG pada folder `1_Dashboard/`, `2_Analysis/`, dan `3_jpivot/`.
- **Lampiran F — Bukti Deployment Cloudflare Workers:** [`worker.js`](../worker.js), [`wrangler.jsonc`](../wrangler.jsonc), [`dashboard/.assetsignore`](../dashboard/.assetsignore), dan [`README.md`](../README.md).
