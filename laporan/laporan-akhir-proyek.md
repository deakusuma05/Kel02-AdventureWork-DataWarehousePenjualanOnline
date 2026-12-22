# LAPORAN FINAL PROJECT
## AdventureWorks Online Sales Performance Analysis Data Warehouse

---

## RINGKASAN PROYEK

**Latar dan Tujuan:** Transaksi penjualan online pada basis data OLTP `adventureworks` tersebar di banyak tabel ternormalisasi sehingga lambat dan rawan penggandaan hitungan pesanan ketika diagregasi pada tingkat item. Proyek ini merancang, membangun, menguji, dan menayangkan **Data Warehouse Penjualan Online (`adventureworks_dw`)** berbasis *Star Schema*, ETL Pentaho Data Integration, OLAP Mondrian/JPivot, Dashboard interaktif, serta laman Analysis agar seluruh angka konsisten dan dapat ditelusuri.

**Pertanyaan Bisnis yang Dijawab (PB-01 s.d. PB-07):**
1. **PB-01 (Waktu):** Bagaimana tren nilai penjualan, jumlah pesanan unik, unit terjual, dan AOV per tahun/bulan?
2. **PB-02 (Produk):** Kategori, subkategori, dan 10 produk mana yang memberi kontribusi penjualan terbesar?
3. **PB-03 (Pelanggan):** Siapa 10 pelanggan aktif dengan nilai belanja terbesar dan bagaimana frekuensi pesanannya?
4. **PB-04 (Wilayah):** Wilayah dan grup geografis mana yang menghasilkan kontribusi omzet tertinggi?
5. **PB-05 (Promosi):** Bagaimana sebaran transaksi dan estimasi potongan referensi menurut program promosi?
6. **PB-06 (Kurs):** Berapa proporsi pesanan online yang memiliki referensi kurs dibandingkan tanpa referensi kurs?
7. **PB-07 (Pengiriman):** Metode pengiriman apa yang digunakan pada seluruh pesanan online?

**Sumber Data dan Ukuran Data Warehouse:** Sumber berasal dari basis data OLTP `adventureworks` (MySQL/MariaDB) dengan filter resmi `OnlineOrderFlag = 1` pada grain satu baris detail pesanan (`SalesOrderDetailID`).

| Indikator Data Warehouse (`adventureworks_dw`) | Nilai Final Terverifikasi |
|---|---|
| Jumlah baris fakta (`fact_online_sales`) | **60.398 baris detail** (0 orphan FK) |
| Rentang tanggal transaksi aktif | **31 Mei 2011 – 30 Juni 2014** (38 bulan; tahun 2011 & 2014 parsial) |
| Jumlah pesanan unik (`COUNT DISTINCT sales_order_id`) | **27.659 pesanan** |
| Jumlah pelanggan aktif unik (`customer_id` bisnis) | **18.484 pelanggan** |
| Total nilai penjualan (`SUM(line_total)`) | **`$29.358.677,22`** (AOV **`$1.061,45`**; Avg Unit **`$486,09`**) |
| Struktur dimensional & OLAP | **7 tabel dimensi** (`dim_date` 1.124 baris, `dim_product` SCD2, dll.) + **8 query JPivot** |

**Tiga Temuan Utama:**
1. **Pertumbuhan tajam 2013 & paruh pertama 2014:** Penjualan tahun penuh 2013 tumbuh **67,9%** dibanding 2012 (`$10,73 juta` vs `$6,39 juta`), dan periode Jan–Jun 2014 (`$8,37 juta`) naik **139,9%** dibanding Jan–Jun 2013 (`$3,49 juta`).
2. **Dominasi omzet *Bikes* vs volume *Accessories*:** Kategori *Bikes* menyumbang **96,5%** omzet (`$28,32 juta`; 15.205 unit; rata-rata `$1.862,42`/unit), sedangkan *Accessories* memimpin volume (**36.092 unit**) tetapi hanya **2,4%** omzet (`$700,76 ribu`).
3. **Konsentrasi wilayah & kelengkapan atribut operasional:** *Australia* menjadi wilayah tunggal terbesar (**30,9%** / `$9,06 juta`), *North America* menjadi grup terbesar (`$11,37 juta`), sebanyak **53,7%** pesanan (`14.860` pesanan) tercatat tanpa referensi kurs (`currency_rate_id = -1`), dan **100%** pesanan menggunakan metode kirim tunggal `XRQ - TRUCK GROUND`.

---

## BAB I. PENDAHULUAN

### 1.1 Latar Belakang dan Rumusan Masalah
Basis data operasional AdventureWorks dirancang untuk pencatatan transaksi harian (OLTP), bukan untuk agregasi analitik lintas waktu, produk, pelanggan, dan wilayah. Penggabungan langsung tabel `sales_salesorderheader` dan `sales_salesorderdetail` berisiko menggandakan hitungan jumlah pesanan (*double-counting*) serta memperlambat analisis. Oleh sebab itu, dibangun Data Warehouse terpisah (`adventureworks_dw`) untuk menjawab **PB-01 hingga PB-07** secara akurat, cepat, dan terverifikasi.

### 1.2 Tujuan dan Batasan Proyek
- **Tujuan:** (1) Merancang model *Star Schema* yang mematuhi grain detail pesanan online; (2) Mengotomatisasi ETL dengan Pentaho Data Integration lengkap dengan SCD Tipe 2; (3) Menyediakan kubus OLAP Mondrian/JPivot dengan *shared dimension* Waktu dan *calculated members*; (4) Membangun aplikasi web 4 laman terintegrasi (**Dashboard**, **Analysis**, **Eksplorasi Sankey & What-If**, dan **OLAP View**) yang terhubung aman ke MySQL via API PHP read-only dan dapat diakses online; serta (5) Membuktikan rekonsiliasi angka 100% dan uji instalasi dari nol (*fresh-install test*).
- **Batasan:** Hanya mencakup pesanan online (`OnlineOrderFlag = 1`) periode 31 Mei 2011 – 30 Juni 2014. Pajak (`TaxAmt`) dan ongkos kirim (`Freight`) tingkat header tidak dijadikan measure aditif pada fakta detail; `SalesPersonID` bernilai `NULL` pada 100% pesanan online sehingga dimensi tenaga penjual tidak dibuat; dan nilai uang mengikuti satuan sumber tanpa asumsi konversi kurs menyeluruh.

---

## BAB II. LANDASAN TEORI DAN METODOLOGI

### 2.1 Konsep Utama
Proyek mengacu pada pendekatan dimensional *bottom-up* Kimball & Ross (2013) dan prinsip Data Warehouse Inmon (2005): **Star Schema** (1 tabel fakta dikelilingi 7 dimensi via *surrogate key*), **SCD Tipe 2** untuk melacak riwayat produk tanpa menimpa fakta historis, **Degenerate Dimension** (`sales_order_id`) untuk penelusuran nomor pesanan, **Unknown Member (`-1`)** agar referensi kosong tidak membuang transaksi, **ETL** (*Extract, Transform, Load*) via Pentaho, **OLAP ROLAP** (Mondrian + JPivot + MDX untuk *slice, dice, pivot, drill-down, roll-up*), serta pemisahan peran antara **Dashboard** (pemantauan cepat KPI & grafik) dan **Analysis** (narasi dinamis `data-v`, catatan kualitas data, rekomendasi, dan penjelajah pesanan).

### 2.2 Perangkat, Metodologi, dan Validasi

| Komponen | Teknologi / Versi yang Digunakan |
|---|---|
| Sumber & DW DBMS | MariaDB `10.4.32` (XAMPP v3.3.0), sumber `adventureworks` → target `adventureworks_dw` |
| ETL & Modeling | Pentaho Data Integration (Spoon/Kitchen), DBeaver, Pentaho Schema Workbench |
| OLAP Engine | Mondrian ROLAP + JPivot pada Apache Tomcat `8.5.96` / Tomcat 9, MySQL Connector/J `8.0.33`, JDK 11/17 |
| Backend & Frontend | PHP `8.0.30` / `8.2.12` (PDO read-only `dashboard_ro`, bebas PII), HTML5, Tailwind CSS, Chart.js, Vanilla JS |
| Deployment & QA | GitHub (`main`, tag `v1.0`), Cloudflare Workers (`worker.js`, `wrangler.jsonc`) + Quick Tunnel HTTP/2, paket cadangan Vercel/LXC (`vercel-site/`, `deployment/`), `php -l`, `node --check`, dan *fresh-install test* |

Metodologi dilaksanakan bertahap dari Pekan 9 hingga Pekan 15 dengan validasi berlapis: uji constraint PK/FK/NOT NULL, uji idempotensi ETL, rekonsiliasi 4 arah (Dashboard = Analysis/API = OLAP MDX = SQL Pembanding), audit keamanan (`403`/`405`/sanitasi CSV/penghapusan password literal), dan *fresh-install test* oleh anggota non-penulis README.

---

## BAB III. HASIL DAN PEMBAHASAN

### 3.1 Ringkasan Pelaksanaan Pekan 9–14 (serta Finalisasi Pekan 15)

#### 3.1.1 Pekan 9 — Perencanaan dan Desain Awal
Tim menyusun Piagam Proyek (`docs/piagam-proyek.md`), membatasi proses bisnis pada penjualan online (`OnlineOrderFlag = 1`), merumuskan PB-01 s.d. PB-07, dan menjalankan 10 kueri profiling OLTP (`sql/profiling/`, `bukti/database/01`–`10`). **Keputusan penting:** tidak membuat `dim_sales_person` karena `SalesPersonID` 100% `NULL` pada transaksi online, serta tidak mengasumsikan `CurrencyRateID = NULL` (53,7% pesanan) sebagai USD.

#### 3.1.2 Pekan 10 — Desain ETL, Cube, dan Dashboard (`laporan/pekan-10.md`)
Tim menetapkan *Bus Matrix* (`docs/bus-matrix.md`), *Star Schema V2* (`docs/Star-Schema-V2.png`), kamus data (`docs/kamus-data.md`), pemetaan sumber–target (`docs/mapping.md`), strategi **SCD Tipe 2** pada `dim_product` (`docs/scd-strategy.md`), rancangan kubus, dan wireframe awal dashboard. **Perubahan penting:** menambahkan `sales_order_id` sebagai *degenerate dimension* agar hitungan pesanan unik non-aditif (`COUNT DISTINCT`) akurat dan penjelajah pesanan dapat dibangun.

![Gambar 3.1 — Rancangan Star Schema V2 Data Warehouse adventureworks_dw](../docs/Star-Schema-V2.png)
*Gambar 3.1 — Rancangan Star Schema V2 `adventureworks_dw` (1 tabel fakta `fact_online_sales` dan 7 tabel dimensi).*

#### 3.1.3 Pekan 11 — Implementasi RDBMS (`laporan/pekan-11.md`)
Tim mengeksekusi `sql/ddl.sql` pada MariaDB untuk membentuk 7 tabel dimensi (`dim_date` 1.124 baris, `dim_product` 130 baris, `dim_customer` 92.420 baris, `dim_territory` 50 baris, `dim_promotion` 20 baris, `dim_currency` 12.331 baris, `dim_ship_method` 5 baris) dan 1 tabel fakta (`fact_online_sales`), dilengkapi indeks FK dan pengujian constraint PK, FK, serta NOT NULL (`sql/pengujian/`, `bukti/database/12`–`16`). **Keputusan penting:** seluruh nominal memakai tipe presisi `DECIMAL` dan setiap dimensi menyediakan *unknown member* `-1`.

#### 3.1.4 Pekan 12 — Proses ETL Pentaho (`laporan/pekan-12.md`)
Tim membangun 8 transformasi (`etl/01-dim-date.ktr` s.d. `etl/08-fact-online-sales.ktr`) yang dirangkai dalam Master Job `etl/job_utama.kjb` (muat dimensi terlebih dahulu, kemudian fakta via *lookup surrogate key*). Hasil eksekusi memuat tepat **60.398 baris fakta** (27.659 pesanan unik, `$29.358.677,22`) dengan **0 orphan FK** dan lulus uji idempotensi (`bukti/etl/01`–`06`).

![Gambar 3.2 — Eksekusi Sukses Master Job ETL Pentaho (job_utama.kjb)](../bukti/etl/03-job-utama-sukses.png)
*Gambar 3.2 — Bukti eksekusi sukses `job_utama.kjb` di Pentaho Data Integration memuat 7 dimensi dan 60.398 baris fakta.*

#### 3.1.5 Pekan 13 — Implementasi OLAP Mondrian & MDX (`laporan/pekan-13.md`)
Tim membangun `olap/schema.xml` (0 error di Schema Workbench) dengan *shared dimension* `<Dimension type="TimeDimension" name="Waktu">` yang dipanggil lewat `<DimensionUsage>`, 5 *base measures*, 2 *calculated members* (`Average Order Value` dan `Average Unit Price`), serta 7 kueri MDX beserta SQL pembanding (`olap/query.mdx`). **Keputusan penting:** menambahkan atribut `ordinalColumn="bulan"` pada level Bulan agar urutan bulan mengikuti kalender Januari–Desember (bukan alfabetis *Agustus, April, ...*).

#### 3.1.6 Pekan 14 — Dashboard, Analysis, Backend PHP, dan JPivot (`laporan/pekan-14.md`)
Tim membangun backend PHP baca-saja (`dashboard/api/api.php`, PDO *prepared statements*, whitelist `?q=...`, user `dashboard_ro`), 3 laman web terintegrasi (`wireframe-dashboard.html`, `analysis.html`, `olap-view.html`), serta query JPivot Tomcat (`olap/tomcat/WEB-INF/queries/aw_*.jsp`), disertai 11 bukti eksekusi Schema Workbench & SQL (`bukti/olap/`) dengan selisih `$0,00`.

#### 3.1.7 Pekan 15 — Audit Akhir, Pembaruan UI 4 Laman, Keamanan, Dual Deployment, dan Fresh-Install Test (`laporan/pekan-15.md`)
Tim melakukan finalisasi menyeluruh: menambahkan query PB-03 (`aw_pelanggan.jsp`), panel **MDX OLAP, SQL Pembanding, dan Rekonsiliasi MDX ↔ SQL dinamis per PB** di `olap-view.html`, fitur **Unduh CSV aman** (sanitasi *formula injection* + UTF-8 BOM), chip filter aktif, pencarian pelanggan, dan **Ringkasan 7 Pertanyaan Bisnis (PB-01–PB-07)** di Dashboard; **3 kartu Insight Utama · Temuan Data · Rekomendasi Operasional per PB** di Analysis dan OLAP Tomcat (`testpage.jsp`); laman **Eksplorasi (`eksplorasi.html`)** berisi Interactive Sankey 3 Tahap & Simulator What-If live MySQL; pseudonimisasi bebas PII (`Pelanggan NNNNN`); pembersihan password literal di GitHub; deployment live **Cloudflare Workers** (`worker.js`, `wrangler.jsonc`, blokir `403`/`405`, fallback `530→502`) serta paket publik 24/7 Vercel/LXC; dan **fresh-install test dari nol** oleh anggota non-penulis README (**Siti Annisa Safitri**, 40 screenshot di `docs/uji-coba-anggota/`).

---

### 3.2 Bukti Screenshot Hasil Terbaru (Dashboard, Analysis, Eksplorasi, dan OLAP View Mondrian–JPivot)

Seluruh tangkapan layar di bawah diambil langsung dari sistem live terbaru (`workers.dev`) dan menampilkan angka yang **100% cocok** dengan tabel rekonsiliasi serta video paparan (`$29.358.677,22` | `27.659` pesanan | `18.484` pelanggan | `60.398` unit | AOV `$1.061,45`).

![Gambar 3.3 — Dashboard Utama Terbaru: 4 Kartu KPI Menyala, Filter Global, Unduh CSV Aman, dan Tren Bulanan (PB-01)](../bukti/audit-final/live-20261222/01-dashboard-live.png)
*Gambar 3.3 — Laman Dashboard terbaru (`wireframe-dashboard.html`): navbar 4 laman editorial, 4 kartu KPI (`$29.358.677,22`, `27.659` pesanan, `18.484` pelanggan, `$48.530,24` est. diskon), filter global + tombol `↓ Unduh CSV`, status `MySQL PDO Live`, tren bulanan (PB-01), serta panel P2, P4 Cross-Filter, P5, P3, dan Ringkasan 7 PB.*

![Gambar 3.4 — Laman Analysis Terbaru: 4 Kartu Ringkasan Pastel, Temuan Utama (data-v), dan 3 Kartu Insight per PB](../bukti/audit-final/live-20261222/02-analysis-live.png)
*Gambar 3.4 — Laman Analysis terbaru (`analysis.html`): 4 kartu ringkasan pastel, narasi temuan dinamis (`data-v`), serta panel interaktif 3 kartu **Insight Utama · Temuan Data · Rekomendasi Operasional per PB** (PB-01–PB-07) dilengkapi Penjelajah Pesanan 27.659 transaksi di bagian bawah.*

![Gambar 3.5 — Laman Eksplorasi Live MySQL: Diagram Interactive Sankey 3 Tahap dan Simulator What-If](../bukti/audit-final/live-20261222/03-eksplorasi-sankey.png)
*Gambar 3.5 — Laman Eksplorasi live (`eksplorasi.html`): diagram **Interactive Sankey 3 Tahap** (*Kategori → Subkategori → Grup Wilayah*) dengan verifikasi konservasi `Selisih $0,00` (`$29.358.677,22`) beserta **Simulator What-If** interaktif di bagian bawah.*

![Gambar 3.6 — OLAP View Mondrian–JPivot Terbaru (Query Awal PB-01 Waktu & 3 Kartu Insight Bisnis)](../bukti/audit-final/live-20261222/04-olap-jpivot-insight.png)
*Gambar 3.6 — **OLAP View (Query Awal)** PB-01 (`aw_waktu`) pada Tomcat/Mondrian live: menampilkan 4 KPI kubus, kontribusi kategori, **3 kartu Insight Utama · Temuan Data · Rekomendasi**, serta tabel pivot JPivot tahun `2011` (`$3.863.120,21`), `2012` (`$6.390.599,95`), `2013` (`$10.732.127,33`), dan total `$29.358.677,22`.*

![Gambar 3.7 — OLAP View Mondrian–JPivot (Setelah Drill-Down Hierarki Waktu x Produk)](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135618.png)
*Gambar 3.7 — **OLAP View (Setelah Drill-Down)** pada Query Ringkasan (`adventureworks`): tombol `+` pada `Semua Waktu × Semua Produk` (`$29.358.677,22`) dibuka hingga mengurai level Tahun (`2011`–`2014`) dan Kategori Produk (`Bikes` `$28.318.144,65`, `Accessories` `$700.759,96`, `Clothing` `$339.772,61`), disertai panel MDX, SQL Pembanding, dan tab **Rekonsiliasi MDX ↔ SQL** dinamis per PB.*

---

### 3.3 Rekonsiliasi Angka (Dashboard = Analysis/API = OLAP MDX = SQL)

| Tahun | Measure | Dashboard | Analysis / API | OLAP (MDX/JPivot) | SQL Pembanding | Selisih |
|:---:|---|---:|---:|---:|---:|:---:|
| **2011*** | Sales Amount (Orders) | `$3.863.120,21` (1.201) | `$3.863.120,21` (1.201) | `$3.863.120,21` (1.201) | `$3.863.120,21` (1.201) | **`$0,00`** |
| **2012** | Sales Amount (Orders) | `$6.390.599,95` (2.743) | `$6.390.599,95` (2.743) | `$6.390.599,95` (2.743) | `$6.390.599,95` (2.743) | **`$0,00`** |
| **2013** | Sales Amount (Orders) | `$10.732.127,33` (12.584) | `$10.732.127,33` (12.584) | `$10.732.127,33` (12.584) | `$10.732.127,33` (12.584) | **`$0,00`** |
| **2014*** | Sales Amount (Orders) | `$8.372.829,73` (11.131) | `$8.372.829,73` (11.131) | `$8.372.829,73` (11.131) | `$8.372.829,73` (11.131) | **`$0,00`** |
| **TOTAL** | **Sales (Orders / Unit)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$29.358.677,22` (27.659 / 60.398)** | **`$0,00`** |

*\*Tahun 2011 (Mei–Des, 8 bulan) dan 2014 (Jan–Jun, 6 bulan) bersifat parsial; pertumbuhan antar-tahun dibandingkan pada rentang bulan setara (YTD).*

### 3.4 Tautan Produk, Repositori, dan Video
- **Repositori GitHub:** https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline
- **Tag Rilis (`v1.0`):** https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline/releases/tag/v1.0
- **Tautan Video Paparan (5–10 menit):** *[Isi tautan YouTube Unlisted / Google Drive "Siapa saja yang memiliki link" setelah diunggah]*

Untuk memastikan keandalan demonstrasi sekaligus ketersediaan akses publik 24/7, Kelompok 2 menyediakan **dua jalur deployment yang saling melengkapi** dengan basis angka Data Warehouse yang 100% identik (`$29.358.677,22` · `27.659` pesanan · `60.398` unit · `18.484` pelanggan):

1. **Portal Live Demo & Integrasi Penuh (Cloudflare Workers + Smart Fallback 24/7):**
   - Dashboard: https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/wireframe-dashboard.html
   - Analysis: https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/analysis.html
   - Eksplorasi (Sankey & What-If): https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/eksplorasi.html
   - OLAP View: https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/olap-view.html
2. **Portal Publik 24/7 (Vercel) & Paket Produksi Server LXC:**
   - Dashboard & Eksplorasi 24/7: https://kel02-online-sales-dashboard.vercel.app/ (`/analysis`, `/eksplorasi`, `/olap/view.jsp?query=mondrian`) · Origin LXC: https://kel02-dwo.islab.web.id/

| Aspek | Portal Live Demo & Integrasi Penuh (Cloudflare Workers — Dea) | Portal Publik 24/7 & Paket LXC (Vercel + LXC — Haura) |
|---|---|---|
| **Tujuan Utama** | Demonstrasi *end-to-end live* UAS (MySQL PDO + Mondrian JPivot dalam 1 domain) | Akses publik statis permanen 24/7 & paket deployment server LXC |
| **Sumber Data** | **Hybrid otomatis:** `mysql-live` saat server lokal aktif, otomatis beralih ke `snapshot-fallback` (`api-fallback.json`, bebas PII) 24/7 saat offline | Snapshot JSON statis bebas-PII di Vercel dengan proxy failover OLAP ke server LXC |
| **Fitur Utama** | 4 laman terpadu (Dashboard + Unduh CSV aman, Analysis + 3-kartu Insight/Temuan/Rekomendasi per PB, Eksplorasi Sankey & What-If, OLAP View + Panel MDX/SQL & Rekonsiliasi live per PB) | Tampilan editorial statis, Eksplorasi Sankey interaktif, auto-failover OLAP, dan paket otomasi LXC (`deployment/`) |
| **OLAP Mondrian** | Langsung ke Tomcat Mondrian live (drill-down & `JSESSIONID`), dengan *Mode Standby 24/7* + tombol OLAP lokal saat offline | Proxy OLAP ke origin LXC (`kel02-dwo.islab.web.id`) / failover lokal |

### 3.5 Kontribusi Anggota Kelompok 2

| Nama (NPM) | Peran | Pekerjaan Utama | Bukti di Repositori (Folder / Commit) |
|---|---|---|---|
| **Dea Kusuma Ningrum** (23082010048) | Project Manager & Business Analyst | Piagam proyek & PB-01–PB-07; koordinasi lintas bagian; **audit menyeluruh (database, rekonsiliasi 4 arah, aturan EAS, keamanan repo, perbandingan deployment)**; revisi `README.md` & portabilitas Mondrian; pembangunan **OLAP View standalone (`olap-view.html`) + panel MDX/SQL**, query **PB-03 (`aw_pelanggan.jsp`)**, fitur **Unduh CSV aman** & pencarian pelanggan; implementasi, hardening & **Smart Fallback 24/7 Cloudflare Workers** (`worker.js`, `wrangler.jsonc`, `.assetsignore`, `api-fallback.json`); finalisasi laporan Pekan 10–15 & Laporan Akhir | `docs/piagam-proyek.md`, `laporan/`, `README.md`, `dashboard/olap-view.html`, `dashboard/wireframe-dashboard.html`, `olap/tomcat/WEB-INF/queries/aw_pelanggan.jsp`, `worker.js`, `wrangler.jsonc`, `dashboard/assets/data/api-fallback.json` (`18f82ad`, `bc6e044`, `0cbb651`, `516b5bd`, `489f010`, `5f692b9`) |
| **Fivediniar Edra Primaulidina** (23082010046) | Data Engineer & ETL Developer | Implementasi DDL `adventureworks_dw`, pembangunan & eksekusi 8 transformasi + Master Job ETL Pentaho (SCD Tipe 2 + idempotensi), backend PHP PDO `dashboard/api/api.php`, portabilitas JSP Tomcat & navbar 3 laman | `sql/ddl.sql`, `etl/`, `dashboard/api/api.php`, `bukti/etl/` (`a7f14a2`, `51d671d`, `2b95563`) |
| **Siti Annisa Safitri** (23082010045) | DW & Dimensional Modeler | Perancangan *Bus Matrix*, *Star Schema V2*, skema Mondrian `olap/schema.xml` (`DimensionUsage` & `ordinalColumn`), serta **pelaksana *fresh-install test* dari nol (40 screenshot PNG)** | `docs/Star-Schema-V2.png`, `olap/schema.xml`, `docs/uji-coba-anggota/` (`052f459`, `0584de5`, `48d464b`) |
| **Haura Taqiya Azza Nabila** (23082010165) | OLAP & Dashboard Developer | Kueri MDX PB-01–PB-07, *calculated members*, paket deployment LXC/Vercel (`deployment/`, `vercel-site/`), Eksplorasi Sankey, pseudonimisasi PII `api.php`, auto-failover proxy OLAP, dan skrip pengujian otomatis | `olap/query.mdx`, `deployment/`, `vercel-site/`, `scripts/` (`2db216c`, `5aeced6`) |
| **Alifa Zuriyatul Haq** (23082010050) | Data Quality, Testing & Documentation | Profiling OLTP (10 kueri), pengujian constraint PK/FK/NOT NULL, skrip rekonsiliasi angka SQL vs MDX, validasi AOV, dan dokumentasi bukti pengujian database/ETL/OLAP | `sql/profiling/`, `sql/pengujian/`, `bukti/database/`, `bukti/olap/` |

---

## BAB IV. PENUTUP DAN REFLEKSI

### 4.1 Kesimpulan
Data Warehouse `adventureworks_dw` (60.398 baris fakta, 7 dimensi, 27.659 pesanan unik, `$29.358.677,22`), alur ETL Pentaho (SCD Tipe 2 + idempoten), kubus OLAP Mondrian/JPivot (8 query + *calculated members* + panel MDX/SQL & Rekonsiliasi per PB), serta aplikasi web empat laman (**Dashboard**, **Analysis**, **Eksplorasi Sankey & What-If**, dan **OLAP View**) telah selesai, teruji aman, terrekonsiliasi **100% (selisih `$0,00`)**, dan lolos *fresh-install test* oleh anggota non-penulis README.

### 4.2 Refleksi Tim: Kendala Terbesar dan Cara Mengatasinya

| No. | Kendala Terbesar | Dampak | Cara Mengatasi |
|:---:|---|---|---|
| 1 | **Urutan bulan alfabetis di Mondrian OLAP** | Level Bulan semula tampil urut abjad (*Agustus, April, Desember, ...*). | Menambahkan atribut `ordinalColumn="bulan"` pada level Bulan di `olap/schema.xml` agar urut kalender Januari–Desember. |
| 2 | **Perbedaan lingkungan antar-laptop saat *fresh-install test*** | Path XAMPP berbeda (`C:\xampp4\tomcat`), versi Tomcat beragam (`8.5.96` vs `9`), driver Connector/J belum terpasang, serta Dashboard sempat dibuka lewat `file://`. | Menstandarkan variabel `$tomcat` dan MySQL Connector/J `8.0.33`, melengkapi troubleshooting di `README.md`, lalu memvalidasi ulang hingga 40 screenshot lulus. |
| 3 | **Integrasi lintas port (PHP `:3333` + MySQL `:3306` + Tomcat `:8080`) secara online & sesi `JSESSIONID`** | Static hosting biasa tidak menjalankan PHP/Tomcat dan rawan error CORS/sesi. | Membangun reverse proxy **Cloudflare Workers** (`worker.js` + `wrangler.jsonc` + 2 Quick Tunnel HTTP/2) dengan forwarding cookie `JSESSIONID` serta **Smart Fallback 24/7** (`api-fallback.json` bebas PII) saat server lokal offline, disertai jalur cadangan permanen Vercel/LXC. |
| 4 | **Keamanan kredensial & privasi data (PII) di GitHub publik** | Password contoh sempat tertulis literal di file SQL/README dan nama asli pelanggan sempat tampil di API. | Mengganti seluruh password literal menjadi placeholder, memblokir `/api/config.php` & `.sql` (`403`) serta metode selain `GET`/`HEAD` (`405`), sanitasi *formula injection* CSV (`csvCell`), dan pseudonimisasi pelanggan (`Pelanggan NNNNN`). |
| 5 | **Periode parsial (2011 & 2014) & kurs kosong (`53,7%`)** | Berisiko menimbulkan salah tafsir tren pertumbuhan maupun asumsi USD. | Menerapkan perbandingan periode sepadan (*Year-to-Date*) pada Dashboard/Analysis serta memetakan kurs kosong ke *unknown member* `-1` (*Tanpa Referensi Kurs*). |

### 4.3 Yang Akan Dilakukan Jika Proyek Bisa Diulang
1. **Kontainerisasi sejak Pekan 9:** Menyatukan MariaDB, PHP, dan Tomcat/Mondrian ke dalam satu paket `docker-compose.yml` atau server VPS permanen sejak awal agar lingkungan 100% seragam di seluruh laptop anggota dan layanan online 24/7 tanpa bergantung pada konfigurasi XAMPP lokal maupun tunnel sementara.
2. **Satu kontrak skema tanggal baku sejak awal:** Menetapkan satu nama tabel waktu (`dim_date`/`dim_tanggal`) dan rentang kalender standar yang dipakai bersama antara lingkungan lokal dan produksi agar tidak terjadi pergeseran batas tanggal antar-dump.
3. **Otomatisasi uji regresi & *secret scan* (CI) sejak tahap ETL:** Menjalankan pengecekan sintaks (`php -l`, `node --check`), pemindaian kredensial (*secret scan*), dan validasi rekonsiliasi angka otomatis di setiap *push* GitHub agar perubahan lintas anggota tetap sinkron dan tidak saling menimpa.

### Daftar Pustaka
1. Kimball, R., & Ross, M. (2013). *The Data Warehouse Toolkit* (3rd ed.). John Wiley & Sons.
2. Inmon, W. H. (2005). *Building the Data Warehouse* (4th ed.). John Wiley & Sons.
3. Microsoft Learn (2024). *AdventureWorks Sample Databases*; Hitachi Vantara (2024). *Pentaho Data Integration & Mondrian OLAP*; Apache Software Foundation (2024). *Apache Tomcat*; Cloudflare (2026). *Cloudflare Workers & Tunnel*.

---

## LAMPIRAN (DI LUAR BATAS 20 HALAMAN)

Seluruh berkas lampiran teknis tersimpan rapi di repositori GitHub tanpa kata sandi, token, maupun kredensial rahasia:
- **Lampiran A — Laporan Mingguan Lengkap Pekan 10–15:** [`laporan/pekan-10.md`](pekan-10.md), [`pekan-11.md`](pekan-11.md), [`pekan-12.md`](pekan-12.md), [`pekan-13.md`](pekan-13.md), [`pekan-14.md`](pekan-14.md), [`pekan-15.md`](pekan-15.md).
- **Lampiran B — Kamus Data, Bus Matrix, Mapping & Strategi SCD:** [`docs/kamus-data.md`](../docs/kamus-data.md), [`docs/bus-matrix.md`](../docs/bus-matrix.md), [`docs/mapping.md`](../docs/mapping.md), [`docs/scd-strategy.md`](../docs/scd-strategy.md).
- **Lampiran C — DDL, SQL Validasi, Query MDX & Template Konfigurasi:** [`sql/ddl.sql`](../sql/ddl.sql), [`sql/pengujian/`](../sql/pengujian/), [`olap/schema.xml`](../olap/schema.xml), [`olap/query.mdx`](../olap/query.mdx), [`olap/sql/pembanding/`](../olap/sql/pembanding/), [`dashboard/api/config.example.php`](../dashboard/api/config.example.php).
- **Lampiran D — Bukti Screenshot Database, ETL & OLAP:** [`bukti/database/`](../bukti/database/) (17 PNG), [`bukti/etl/`](../bukti/etl/) (6 PNG), [`bukti/olap/`](../bukti/olap/) (11 PNG).
- **Lampiran E — Bukti Fresh-Install Test (40 PNG) & Audit Perbandingan Deployment:** [`docs/uji-coba-anggota/catatan-uji-coba-anggota.md`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md) (`1_Dashboard/`, `2_Analysis/`, `3_jpivot/`) & [`laporan/audit-perbandingan-dashboard-eas.md`](audit-perbandingan-dashboard-eas.md).
