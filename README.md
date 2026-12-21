# AdventureWorks Data Warehouse — Online Sales Analytics

**Kelompok 2 | Proyek Data Warehouse | Sistem Informasi — UPN "Veteran" Jawa Timur**

> **Tautan Aplikasi Live & Demo EAS (Siap Uji):**
> - **Jalur Live Demo Utama EAS — Cloudflare Workers (Dashboard, Analysis, MySQL PDO Live & Mondrian JPivot Live + Panel MDX/SQL):** https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/
> - **Jalur Publik 24/7 — Vercel (Dashboard Snapshot Non-PII, Analysis & Eksplorasi Sankey):** https://kel02-online-sales-dashboard.vercel.app/
> - **Origin LXC Proxmox (Caddy + PHP-FPM + Tomcat 9 Mondrian/JPivot):** https://kel02-dwo.islab.web.id/
> - **OLAP JPivot Native via Proxy LXC (17 Toolbar & 9 Query Resmi):** https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian

## 1. Deskripsi Proyek

Proyek ini bertujuan merancang dan mengembangkan Data Warehouse berbasis database AdventureWorks untuk mendukung analisis proses bisnis **Penjualan Online (Online Sales)**.

AdventureWorks merupakan database operasional (OLTP) yang menyediakan informasi transaksi penjualan, produk, pelanggan, wilayah pemasaran, promosi, mata uang, dan metode pengiriman.

Melalui proyek ini, data transaksi operasional akan diintegrasikan ke dalam struktur dimensional berbentuk *Star Schema*, diproses menggunakan Extract, Transform, Load (ETL), dianalisis melalui Online Analytical Processing (OLAP), dan disajikan dalam dashboard interaktif.

Pengembangan dilaksanakan secara bertahap mulai dari perencanaan hingga presentasi akhir proyek.

## 2. Identitas Proyek

| Komponen | Keterangan |
|---|---|
| Nama Proyek | AdventureWorks Online Sales Data Warehouse |
| Mata Kuliah | Data Warehouse |
| Program Studi | Sistem Informasi |
| Fakultas | Fakultas Ilmu Komputer |
| Universitas | UPN “Veteran” Jawa Timur |
| Proses Bisnis | Penjualan Online |
| Database Sumber | AdventureWorks |
| DBMS | MySQL/MariaDB |
| Database Management | phpMyAdmin |
| Lingkungan Pengembangan | XAMPP |
| Model Data Warehouse | Star Schema |
| Project Sponsor | Dosen Pengampu Mata Kuliah |
| Periode | Semester Ganjil 2026/2027 |

## 3. Tujuan Proyek

Tujuan utama proyek ini adalah membangun sistem analisis penjualan online yang mampu mengubah data transaksi operasional menjadi informasi terstruktur untuk mendukung pengambilan keputusan bisnis.

Tujuan khusus:

1. Mengidentifikasi kebutuhan informasi pada proses bisnis penjualan online.
2. Melakukan profiling dan analisis kualitas data sumber.
3. Merancang model dimensional menggunakan pendekatan Star Schema.
4. Mengembangkan proses ETL untuk mengintegrasikan data ke Data Warehouse.
5. Membangun OLAP cube untuk analisis multidimensional.
6. Mengembangkan dashboard interaktif untuk menyajikan indikator kinerja penjualan online.
7. Memvalidasi hasil analisis terhadap data sumber.

## 4. Ruang Lingkup

Proyek berfokus pada transaksi penjualan online yang tercatat dalam database AdventureWorks.

Identifikasi transaksi online dilakukan menggunakan atribut:

`OnlineOrderFlag = 1`

Ruang lingkup analisis mencakup:

- Tren penjualan online berdasarkan waktu.
- Performa penjualan berdasarkan produk.
- Kontribusi pelanggan terhadap penjualan.
- Distribusi penjualan berdasarkan wilayah.
- Analisis efektivitas promosi.
- Analisis transaksi berdasarkan mata uang.
- Analisis penjualan berdasarkan metode pengiriman.

**Batasan:** Database AdventureWorks digunakan sebagai sumber data yang bersifat read-only. Seluruh transformasi dan penyimpanan hasil ETL dilakukan pada database Data Warehouse terpisah.

## 5. Sumber Data

Database sumber: `adventureworks`

Dataset menggunakan port AdventureWorks untuk MySQL/MariaDB.

Tabel utama yang digunakan:

| Tabel | Deskripsi |
|---|---|
| `sales_salesorderheader` | Informasi utama pesanan penjualan |
| `sales_salesorderdetail` | Detail produk dalam pesanan |
| `sales_customer` | Data pelanggan |
| `production_product` | Informasi produk |
| `sales_salesterritory` | Informasi wilayah pemasaran |
| `sales_specialoffer` | Informasi promosi |
| `sales_currency` | Informasi mata uang |
| `purchasing_shipmethod` | Informasi metode pengiriman |

Tabel pendukung dan hubungan antarentitas akan divalidasi pada tahap profiling dan desain dimensional.

## 6. Pertanyaan Bisnis

Data Warehouse dirancang untuk menjawab pertanyaan bisnis berikut:

| No. | Pertanyaan Bisnis | Indikator |
|---|---|---|
| 1 | Bagaimana perkembangan nilai penjualan online setiap bulan? | Total nilai penjualan |
| 2 | Produk apa yang memberikan kontribusi penjualan terbesar? | Nilai penjualan dan unit terjual |
| 3 | Bagaimana kontribusi pelanggan terhadap penjualan online? | Nilai transaksi per pelanggan |
| 4 | Wilayah mana yang menghasilkan penjualan online tertinggi? | Total nilai penjualan per wilayah |
| 5 | Bagaimana distribusi penjualan berdasarkan promosi? | Nilai penjualan per promosi |
| 6 | Bagaimana distribusi transaksi berdasarkan mata uang? | Jumlah pesanan dan nilai transaksi menurut mata uang |
| 7 | Bagaimana distribusi penjualan berdasarkan metode pengiriman? | Jumlah pesanan per metode pengiriman |

Definisi metrik, termasuk perlakuan terhadap diskon, pajak, ongkos kirim, dan mata uang, akan ditetapkan dalam dokumen perencanaan dimensional.

## 7. Desain Dimensional

### 7.1 Business Process

Proses bisnis yang dipilih adalah **Penjualan Online**.

### 7.2 Grain

Satu baris pada tabel fakta merepresentasikan satu item produk dalam satu detail pesanan penjualan online.

### 7.3 Dimensi

Berdasarkan bus matrix perkuliahan, dimensi yang digunakan adalah:

1. Dimensi Tanggal
2. Dimensi Produk
3. Dimensi Pelanggan
4. Dimensi Wilayah
5. Dimensi Promosi
6. Dimensi Mata Uang
7. Dimensi Metode Kirim

Dimensi yang digunakan bersama proses bisnis lain merupakan kandidat *conformed dimension* dan membutuhkan kesepakatan definisi lintas tim.

### 7.4 Fakta dan Measures

Calon measures meliputi:

- Kuantitas produk terjual.
- Nilai penjualan per item.
- Harga satuan.
- Nilai diskon.

Definisi akhir measures dan aturan agregasinya ditetapkan melalui desain dimensional dan validasi data.

## 8. Arsitektur Sistem

Alur pengembangan Data Warehouse:

**AdventureWorks (OLTP) → Data Profiling → ETL → Data Warehouse (Star Schema) → OLAP Cube → Dashboard**

Komponen utama:

- **OLTP Source:** Database AdventureWorks pada MySQL/MariaDB.
- **Data Profiling:** Pemeriksaan struktur, kelengkapan, dan kualitas data.
- **ETL:** Ekstraksi, transformasi, dan pemuatan data menggunakan Pentaho Data Integration.
- **Data Warehouse:** Penyimpanan data analitis berbasis Star Schema.
- **OLAP:** Analisis multidimensional menggunakan Mondrian.
- **Dashboard:** Visualisasi indikator kinerja penjualan online berbasis web.

## 9. Teknologi

| Teknologi | Fungsi |
|---|---|
| MySQL/MariaDB | Database sumber dan penyimpanan Data Warehouse |
| XAMPP | Lingkungan database lokal |
| phpMyAdmin | Administrasi dan eksekusi query SQL |
| Pentaho Data Integration | ETL |
| Mondrian | OLAP Cube |
| draw.io | Pemodelan Star Schema |
| GitHub | Version control dan dokumentasi |
| Markdown | Dokumentasi proyek |
| Teknologi Web | Pengembangan dashboard |

## 10. Tahapan Pengembangan

| Pekan | Tahapan | Deliverables |
|---|---|---|
| 9 | Perencanaan dan desain awal | Piagam proyek, profiling, pertanyaan bisnis, Star Schema v1, bus matrix |
| 10 | Desain ETL, cube, dan dashboard | Rancangan ETL, OLAP, dan dashboard |
| 11 | Implementasi Data Warehouse | Database dimensional |
| 12 | Implementasi ETL | Proses ETL menggunakan Pentaho |
| 13 | Implementasi OLAP | OLAP Cube Mondrian |
| 14 | Implementasi dashboard | Dashboard web |
| 15 | Presentasi akhir | Demonstrasi dan laporan proyek |
| 16 | Evaluasi akhir semester | Evaluasi sesuai ketentuan perkuliahan |

## 11. Struktur Repositori

```text
adventureworks-online-sales-dw/
│
├── README.md
├── .gitignore
│
├── docs/
│   ├── bus-matrix.md
│   ├── bus-matrix.png
│   ├── dashboard-improvement-report.md
│   ├── desain-cube-online-sales-bus-matrix-v1.1.xlsx
│   ├── erd-dbeaver-reverse-engineering.png
│   ├── grain.md
│   ├── kamus-data.md
│   ├── mapping.md
│   ├── piagam-proyek.md
│   ├── risiko-awal.md
│   ├── scd-strategy.md
│   ├── star-schema-v1.png
│   ├── Star-Schema-V2.png
│   └── wireframe-dashboard.md
│
├── sql/
│   ├── ddl.sql
│   ├── adventureworks_dw (2).sql      # Dump acuan utama (direkomendasikan untuk impor lokal)
│   ├── dump_adventureworks_dw.sql     # Arsip dump historis Pekan 11
│   ├── profiling/
│   │   ├── 07-penjualan-online-per-bulan.sql
│   │   ├── 08-profiling-null-online-sales.sql
│   │   ├── 09-profiling-currency-online.sql
│   │   └── 10-profiling-rentang-tanggal.sql
│   └── pengujian/
│       ├── Pengujian-PK.sql
│       ├── pengujian-FK.sql
│       ├── pengujian-NotNull.sql
│       └── pengujian-rekonsiliasi.sql
│
├── hasil-profiling/
│   ├── 07-penjualan-online-per-bulan.csv
│   ├── 08-profiling-null-online-sales.csv
│   ├── 09-profiling-currency-online.csv
│   └── 10-profiling-rentang-tanggal.csv
│
├── bukti/
│   ├── github/
│   │   └── .gitkeep
│   │
│   ├── database/
│   │   ├── 01-verifikasi-database.png .. 10-profiling-rentang-tanggal.png
│   │   ├── 11-pemeriksaan-dim-tanggal-standar.png
│   │   ├── 12-uji-constraint-pk.png
│   │   ├── 13-uji-constraint-fk.png
│   │   ├── 14-uji-constraint-not-null.png
│   │   ├── 15-eksekusi-ddl-sukses 1.png
│   │   ├── 16-eksekusi-ddl-sukses 2.png
│   │   └── validation-fact-online-sales.png
│   │
│   └── etl/
│       ├── 01-eksekusi-t01-ekstrak.png
│       ├── 02-scd2-dim-product.png
│       ├── 03-job-utama-sukses.png
│       ├── 04-rekonsiliasi-staging-fakta.png
│       ├── 05-eksekusi-kitchen-terminal.png
│       └── 06-audit-unknown-member.png
│
├── laporan/
│   ├── pekan-10.md
│   ├── pekan-11.md
│   ├── pekan-12.md
│   ├── pekan-13.md
│   ├── pekan-14.md
│   ├── pekan-15.md
│   ├── laporan-akhir-proyek.md
│   ├── Laporan-Akhir-Proyek-Kelompok-02-FINAL.pdf   # Versi formal UPN (Times New Roman + logo resmi)
│   ├── audit-perbandingan-dashboard-eas.md
│   └── Audit-Perbandingan-Dashboard-EAS.pdf
│
├── etl/
│   ├── t01_ekstrak.ktr
│   ├── 01-dim-date.ktr
│   ├── 02-dim-product.ktr
│   ├── 03-dim-customer.ktr
│   ├── 04-dim-territory.ktr
│   ├── 05-dim-promotion.ktr
│   ├── 06-dim-currency.ktr
│   ├── 07-dim-ship-method.ktr
│   ├── 08-fact-online-sales.ktr
│   ├── job_utama.kjb
│   ├── online-sales-etl.kjb
│   └── transformation (backup)/
│
├── olap/                              # Paket Mondrian/JPivot untuk replikasi lokal XAMPP (bagian 16)
│   ├── schema.xml
│   ├── query.mdx
│   ├── sql/pembanding/
│   └── tomcat/
│
├── dashboard/                         # Dashboard & PHP API untuk replikasi lokal XAMPP (bagian 16)
│   ├── wireframe-dashboard.html
│   ├── analysis.html
│   └── api/
│
├── deployment/                        # Paket produksi Linux LXC ter-hardening (Caddy + PHP-FPM + Tomcat 9 + 320+ tes)
│   ├── app/
│   ├── olap/schema.xml                # Skema produksi (v_online_sales_cube + dim_customer_public bebas PII)
│   ├── webapp-src/
│   ├── config/
│   ├── scripts/
│   └── tests/
│
├── vercel-site/                       # Frontend produksi Vercel + proxy OLAP resilient (api/olap-proxy.js)
├── worker.js                          # Reverse proxy Cloudflare Workers (/api/api.php & /mondrian/*)
└── wrangler.jsonc                     # Konfigurasi Cloudflare Workers (static dashboard/ + proxy origin)
```
**Peta Jalur Penggunaan:**
- **Replikasi lokal Windows/XAMPP & Live Demo Cloudflare Workers (Bagian 16):** gunakan folder `sql/adventureworks_dw (2).sql`, `dashboard/`, `olap/`, `worker.js`, dan `wrangler.jsonc`.
- **Produksi & Deployment Linux LXC / Vercel:** gunakan folder `deployment/` (disertai verifikasi checksum `SHA256SUMS` dan 320+ tes otomatis) serta `vercel-site/`.

## 12. Tim Proyek

Proyek AdventureWorks Online Sales Data Warehouse dikerjakan oleh lima mahasiswa Program Studi Sistem Informasi, Fakultas Ilmu Komputer, UPN “Veteran” Jawa Timur.

### 12.1 Anggota dan Pembagian Peran

| No. | Nama Anggota | NPM | Peran |
|---|---|---|---|
| 1 | Dea Kusuma Ningrum | 23082010048 | Project Manager & Business Analyst |
| 2 | Fivediniar Edra Primaulidina | 23082010046 | Data Engineer & ETL Developer |
| 3 | Siti Anisa Safitri | 23082010045 | Data Warehouse & Dimensional Modeler |
| 4 | Haura Taqiya Azza Nabila  | 23082010165 | OLAP & Dashboard Developer |
| 5 | Alifa Zuriyatul Haq | 23082010050 | Data Quality, Testing & Documentation |

### 12.2 Tanggung Jawab Tim

**1. Project Manager & Business Analyst — Dea Kusuma Ningrum**

- Mengelola perencanaan, koordinasi, dan pembagian tugas.
- Merumuskan kebutuhan serta pertanyaan bisnis penjualan online.
- Memastikan kesesuaian proyek dengan ketentuan perkuliahan.
- Mengkoordinasikan komunikasi dengan Project Sponsor.
- Memantau progres dan kesiapan Steering Review.

**2. Data Engineer & ETL Developer — Fivediniar Edra Primaulidina**

- Mengidentifikasi tabel dan relasi database sumber.
- Merancang alur ekstraksi, transformasi, dan pemuatan data.
- Mengembangkan ETL menggunakan Pentaho Data Integration.
- Menangani integrasi data sumber ke Data Warehouse.
- Mendokumentasikan proses ETL.

**3. Data Warehouse & Dimensional Modeler — Siti Anisa Safitri**

- Menentukan grain tabel fakta.
- Mengidentifikasi fakta, measures, dan dimensi.
- Merancang Star Schema.
- Menyusun bus matrix dan mengidentifikasi conformed dimension.
- Mengimplementasikan rancangan dimensional di DBMS.

**4. OLAP & Dashboard Developer — Haura Taqiya Azza Nabila**

- Merancang struktur OLAP cube.
- Mengimplementasikan analisis multidimensional dengan Mondrian.
- Menentukan hierarki dan measures untuk kebutuhan analisis.
- Mengembangkan dashboard penjualan online.
- Memastikan dashboard dapat menampilkan indikator bisnis.

**5. Data Quality, Testing & Documentation — Alifa Zuriyatul Haq**

- Melakukan profiling data sumber.
- Memeriksa NULL, duplikasi, dan konsistensi relasi data.
- Memvalidasi hasil ETL dan agregasi Data Warehouse.
- Mengelola dokumentasi teknis serta bukti pengujian.
- Membantu penyusunan laporan progres dan dokumentasi GitHub.

### 12.3 Mekanisme Kolaborasi

Seluruh anggota bertanggung jawab terhadap kualitas akhir proyek, meskipun memiliki pembagian peran utama yang berbeda.

Kolaborasi dilaksanakan melalui:

1. **GitHub:** Penyimpanan kode, SQL, dokumentasi, dan version control.
2. **Review Tim:** Pemeriksaan hasil pekerjaan sebelum digabungkan ke branch utama.
3. **Steering Review:** Pelaporan kemajuan kepada Project Sponsor.
4. **Validasi Bersama:** Pemeriksaan kesesuaian hasil terhadap kebutuhan bisnis dan database sumber.

Setiap anggota wajib mendokumentasikan hasil pekerjaannya dan berkoordinasi apabila ditemukan kendala yang dapat memengaruhi jadwal atau kualitas proyek.

## 13. Risiko Awal

| Risiko | Mitigasi |
|---|---|
| Ketidaksesuaian data sumber dengan kebutuhan analisis | Melakukan profiling dan pemeriksaan relasi tabel |
| Duplikasi data akibat join atau ETL | Mendefinisikan grain dan memvalidasi keunikan data |
| Ketidakkonsistenan dimensi lintas proses bisnis | Menyepakati conformed dimension bersama tim terkait |
| Keterlambatan implementasi ETL dan OLAP | Menetapkan pembagian tugas dan target mingguan |
| Perbedaan hasil agregasi antara OLTP dan Data Warehouse | Melakukan rekonsiliasi jumlah transaksi dan nilai penjualan |

## 14. Status Proyek

**Tahap saat ini: Pekan 15 — Finalisasi Produk, Pengujian End-to-End (Lokal + Produksi LXC/Vercel), dan Pengumpulan Laporan Akhir**

### Progres Tahapan Pengembangan:
- [x] **Pekan 9–10:** Perencanaan, Desain Awal, Piagam Proyek, Profiling, Bus Matrix, Star Schema V1 & V2, dan Laporan Pekan 10
- [x] **Pekan 11:** Implementasi Data Warehouse Fisik, Standarisasi `dim_tanggal` v1.0, dan Laporan Pekan 11
- [x] **Pekan 12:** DDL Idempotent, Uji Constraint Fisik (PK, FK, NOT NULL), Kamus Data, Reverse Engineering ERD DBeaver, dan Laporan Pekan 12
- [x] **Pekan 13:** Implementasi Pipeline ETL Pentaho PDI Lengkap:
  - [x] Transformasi ekstraksi staging `t01_ekstrak.ktr` (Header 27.659, Detail 60.398 baris)
  - [x] 7 transformasi dimensi mandiri (`01-dim-date.ktr` s.d. `07-dim-ship-method.ktr`) dengan penanganan NULL
  - [x] Implementasi SCD Tipe 2 pada `dim_product.ktr` (riwayat biaya produk, penanda aktif `9999-12-31`)
  - [x] Transformasi fakta `08-fact-online-sales.ktr` dengan 7 Lookup return default `-1` dan lookup tanggal SCD 2
  - [x] Orkestrasi Master Job dinamis (`job_utama.kjb` & `online-sales-etl.kjb`)
  - [x] Uji Idempotensi: Job dijalankan 2x berturut-turut tanpa data ganda (*zero duplicates*)
  - [x] Otomasi terminal Kitchen CLI tanpa GUI via Windows PowerShell
  - [x] Uji rekonsiliasi data dan audit kualitas finansial ([`pengujian-rekonsiliasi.sql`](sql/pengujian/pengujian-rekonsiliasi.sql))
  - [x] Penyusunan Laporan Progres Steering Review Pekan 13 ([`laporan/pekan-13.md`](laporan/pekan-13.md))
- [x] **Pekan 14:** Implementasi Kubus OLAP Mondrian (`olap/`), Integrasi Visual Dashboard Web (`dashboard/`), Analysis, query JPivot per bagian, dan panduan deployment
- [x] **Pekan 15:** Hardening Produksi LXC & Vercel (`deployment/` + `vercel-site/`), Eksplorasi Sankey 17 Subkategori, 17 Kontrol JPivot + Panel Inspektor MDX/SQL, Uji Coba Anggota Non-Penulis README ([`catatan-uji-coba-anggota.md`](docs/uji-coba-anggota/catatan-uji-coba-anggota.md)), Pengujian Live OLAP/Keamanan ([`hasil-pengujian-olap-jpivot-live.md`](docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md)), dan Laporan Akhir ([`Laporan-Akhir-Proyek-Kelompok-02.pdf`](laporan/Laporan-Akhir-Proyek-Kelompok-02.pdf))

Checklist ini diperbarui berdasarkan bukti yang tersedia dalam repositori.

## 15. Ketentuan Pengelolaan Data

1. Database sumber AdventureWorks tidak boleh dimodifikasi setelah proses impor dan verifikasi.
2. Analisis sumber menggunakan query read-only.
3. Implementasi tabel fakta dan dimensi dilakukan pada database Data Warehouse terpisah.
4. Setiap proses ETL harus dapat diuji dan direproduksi.
5. Seluruh hasil pemeriksaan data, desain, dan laporan disimpan dalam repositori.
6. Perubahan rancangan didokumentasikan melalui Git.

---

**AdventureWorks Online Sales Data Warehouse**

Program Studi Sistem Informasi  
Fakultas Ilmu Komputer  
Universitas Pembangunan Nasional “Veteran” Jawa Timur  
2026

## 16. Panduan Instalasi dari Nol (Windows)

Ikuti bagian ini dari atas ke bawah pada laptop baru. Semua perintah PowerShell dijalankan dari **root repository**, yaitu folder yang berisi `README.md`, `dashboard`, `olap`, dan `sql`.

### 16.1 Hasil akhir yang diharapkan

| Komponen | URL/hasil |
|---|---|
| Dashboard | `http://127.0.0.1:3333/wireframe-dashboard.html` |
| Analysis | `http://127.0.0.1:3333/analysis.html` |
| OLAP/JPivot | `http://localhost:8080/mondrian/testpage.jsp?query=adventureworks` |
| Database | `adventureworks_dw` pada MySQL/MariaDB port `3306` |
| API | `http://127.0.0.1:3333/api/api.php?q=kpi` mengembalikan JSON |

### 16.2 Instal aplikasi yang diperlukan

Install atau siapkan:

1. **Git** untuk mengambil repository.
2. **XAMPP** yang memiliki MySQL/MariaDB, PHP, Apache, dan Tomcat 9.
3. **Java** yang kompatibel dengan Tomcat 9.
4. **Mondrian + JPivot web application** pada Tomcat. Runtime Mondrian tidak disertakan sebagai installer di repository ini; folder `olap/tomcat/` berisi file konfigurasi dan query proyek.
5. **MySQL Connector/J** yang sesuai dengan runtime Mondrian. Deployment yang diuji memakai driver legacy `com.mysql.jdbc.Driver`.

Pastikan port berikut tidak sedang dipakai aplikasi lain:

- MySQL/MariaDB: `3306`
- Tomcat: `8080`
- PHP built-in server: `3333`

### 16.3 Ambil source terbaru

```powershell
git clone https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline.git
Set-Location .\Kel02-AdventureWork-DataWarehousePenjualanOnline
git pull origin main
```

Jika repository sudah pernah di-clone:

```powershell
git pull --rebase origin main
```

Jangan meng-commit `dashboard/api/config.php` maupun `koneksi.json`; keduanya menyimpan kredensial lokal dan sudah masuk `.gitignore`.

### 16.4 Nyalakan XAMPP

Buka **XAMPP Control Panel**, lalu klik **Start** pada:

1. **MySQL** atau MariaDB.
2. **Apache** jika ingin memakai PHP melalui Apache.
3. **Tomcat** untuk JPivot.

Untuk dashboard, langkah berikut menggunakan PHP built-in server sehingga Apache tidak wajib dipakai untuk URL port `3333`. Apache tetap boleh dinyalakan jika diperlukan komponen lain.

### 16.5 Impor database Data Warehouse

Gunakan satu dump saja. Dump yang direkomendasikan untuk proyek ini adalah [`sql/adventureworks_dw (2).sql`](sql/adventureworks_dw%20(2).sql). Jangan mengimpor beberapa dump berbeda ke database yang sama.

**Cara melalui phpMyAdmin:**

1. Buka `http://localhost/phpmyadmin`.
2. Pilih menu **Import**.
3. Pilih file `sql/adventureworks_dw (2).sql`.
4. Klik **Import** dan tunggu sampai selesai.
5. Pastikan database `adventureworks_dw` muncul.

**Cara melalui MySQL CLI** dari Command Prompt/PowerShell yang memiliki perintah `mysql`:

```powershell
cmd /c 'mysql -u root -p < "sql\adventureworks_dw (2).sql"'
```

Verifikasi di phpMyAdmin atau MySQL:

```sql
USE adventureworks_dw;
SHOW TABLES;
SELECT
  COUNT(*)                       AS detail_rows,
  COUNT(DISTINCT sales_order_id) AS distinct_orders,
  SUM(order_qty)                 AS total_units,
  ROUND(SUM(line_total), 2)      AS total_sales
FROM fact_online_sales;
SELECT COUNT(*) AS date_rows FROM dim_date;
```

**Angka Pemeriksaan Baku (wajib sama persis di SQL, Dashboard, Analysis, Eksplorasi, dan OLAP JPivot):**

| Metrik Pemeriksaan | Nilai Baku |
|---|---|
| Dimensi Tanggal (`dim_date` / `dim_tanggal`, 2010–2015) | `2.192` baris |
| Jumlah Baris Detail Fakta (`fact_online_sales`) | `60.398` baris |
| Total Unit Terjual (`SUM(order_qty)`) | `60.398` unit |
| Jumlah Pesanan Unik (`COUNT(DISTINCT sales_order_id)`) | `27.659` pesanan |
| Pelanggan Aktif Unik (`COUNT(DISTINCT customer_id)`) | `18.484` pelanggan |
| Total Nilai Penjualan (`SUM(line_total)`, satuan sumber netral) | `29.358.677,22` |
| Rincian Penjualan Tahunan (2011 / 2012 / 2013 / 2014) | `3.881.710,66` / `6.391.633,40` / `10.761.913,88` / `8.323.419,28` |
| Pesanan Tanpa Referensi Kurs (`currency_key = -1`) | `14.860` pesanan (`53,7%`, 33.400 baris detail) |

Tabel minimal yang harus ada adalah `fact_online_sales`, `dim_date`, `dim_product`, `dim_customer`, `dim_territory`, `dim_promotion`, `dim_currency`, dan `dim_ship_method`.

### 16.6 Buat akun database baca-saja

Login sebagai `root` pada phpMyAdmin, buka tab **SQL**, lalu jalankan isi file [`dashboard/api/create_readonly_user.sql`](dashboard/api/create_readonly_user.sql).

File tersebut membuat user:

```text
username : dashboard_ro
password : ganti-kata-sandi-baca-saja (sesuaikan dengan password lokal Anda)
hak akses: SELECT saja pada adventureworks_dw
```

Jika tim mengganti password, gunakan password baru yang sama pada `config.php` di langkah berikutnya.

### 16.7 Buat konfigurasi API PHP

Dari root repository:

```powershell
Copy-Item dashboard/api/config.example.php dashboard/api/config.php
notepad dashboard/api/config.php
```

Isi file tersebut dengan koneksi database lokal. Contoh default:

```php
return [
    'dsn'  => 'mysql:host=127.0.0.1;port=3306;dbname=adventureworks_dw;charset=utf8mb4',
    'user' => 'dashboard_ro',
    'pass' => 'ganti-kata-sandi-baca-saja',
];
```

Jangan mengganti nama `config.php` menjadi `config.example.php` setelah selesai dan jangan mengunggah `config.php` ke GitHub.

### 16.8 Jalankan dan uji API Dashboard

Pastikan PHP memiliki ekstensi `pdo_mysql`, kemudian jalankan server dari root repository:

```powershell
php -S 127.0.0.1:3333 -t dashboard
```

Biarkan terminal ini tetap terbuka. Pada terminal PowerShell lain, uji endpoint:

```powershell
Invoke-WebRequest 'http://127.0.0.1:3333/api/api.php?q=kpi' -UseBasicParsing
Invoke-WebRequest 'http://127.0.0.1:3333/api/api.php?q=analisis' -UseBasicParsing
```

Keduanya harus menghasilkan status `200` dan JSON. Setelah itu buka:

- `http://127.0.0.1:3333/wireframe-dashboard.html`
- `http://127.0.0.1:3333/analysis.html`

Jika muncul **API Offline**, periksa MySQL aktif, nama database, user/password, ekstensi `pdo_mysql`, dan keberadaan `dashboard/api/config.php`.

### 16.9 Pasang/deploy file query ke Mondrian Tomcat

Pastikan folder aplikasi Mondrian sudah ada. Default XAMPP:

```text
C:\xampp\tomcat\webapps\mondrian
C:\xampp\tomcat\webapps\mondrian\WEB-INF\queries
```

Jika folder `mondrian` tidak ada atau URL `http://localhost:8080/mondrian/` tidak bisa dibuka, pasang dulu runtime Mondrian/JPivot ke Tomcat dari paket runtime yang digunakan tim.

Periksa driver JDBC. File Connector/J harus berada di:

```text
C:\xampp\tomcat\webapps\mondrian\WEB-INF\lib
```

Lalu deploy file proyek dengan PowerShell berikut. Ubah `$tomcat` jika lokasi XAMPP/Tomcat berbeda (misalnya `C:\xampp4\tomcat`). Runtime JPivot telah teruji berjalan baik pada **Apache Tomcat 8.5.96** maupun **Tomcat 9**:

```powershell
$tomcat = 'C:\xampp\tomcat'
$mondrian = Join-Path $tomcat 'webapps\mondrian'
$queries = Join-Path $mondrian 'WEB-INF\queries'

if (!(Test-Path $queries)) { throw "Folder Mondrian tidak ditemukan: $queries" }

Copy-Item 'olap/tomcat/testpage.jsp' $mondrian -Force
Copy-Item 'olap/tomcat/WEB-INF/queries/*.jsp' $queries -Force
Copy-Item 'olap/schema.xml' $queries -Force
```

Konfigurasi pada setiap JSP menggunakan akun baca-saja (`dashboard_ro` secara bawaan, bukan `root`) dan membaca kredensial dari environment Tomcat (`KEL02_DB_USER` / `KEL02_DB_PASSWORD` atau property `-Dkel02.db.user` / `-Dkel02.db.password` di `bin/setenv.bat`) tanpa menuliskan password di file JSP:

```text
jdbcDriver="com.mysql.jdbc.Driver"
jdbcUrl="jdbc:mysql://127.0.0.1:3306/adventureworks_dw?useSSL=false&serverTimezone=UTC"
catalogUri="/WEB-INF/queries/schema.xml"
jdbcUser="<%= kel02DbUser %>"  # default: dashboard_ro
```

Setelah menyalin file dan mengatur `KEL02_DB_PASSWORD` pada environment Tomcat, **Stop lalu Start Tomcat** agar JSP dan schema dimuat ulang.

### 16.10 Uji semua query JPivot

Buka URL berikut satu per satu:

| Bagian | URL |
|---|---|
| Ringkasan | `http://localhost:8080/mondrian/testpage.jsp?query=adventureworks` |
| Waktu (PB-01) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_waktu` |
| Produk (PB-02) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_produk` |
| Pelanggan (PB-03) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_pelanggan` |
| Wilayah (PB-04) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_wilayah` |
| Promosi (PB-05) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_promosi` |
| Kurs (PB-06) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_kurs` |
| Pengiriman (PB-07) | `http://localhost:8080/mondrian/testpage.jsp?query=aw_kirim` |

Setiap URL harus menampilkan tabel JPivot dan tidak boleh menampilkan `JPivot had an error`, `JasperException`, atau `Could not load Jdbc Driver`.

### 16.11 Pemeriksaan teknis sebelum demo

Jalankan dari root repository:

```powershell
php -l dashboard/api/api.php
node --check dashboard/assets/app.js
node --check dashboard/assets/dashboard.js
git diff --check
```

Kemudian lakukan pemeriksaan manual:

1. Filter tahun/wilayah/kategori Dashboard mengubah data.
2. Klik wilayah pada chart untuk menguji cross-filter.
3. Buka Analysis dan pastikan angka narasi terisi.
4. Klik tautan OLAP dari setiap bagian Analysis.
5. Kembali dari OLAP ke Dashboard dan Analysis.
6. Cocokkan minimal satu angka Dashboard/Analysis, JPivot, dan SQL pembanding pada [`olap/sql/pembanding/`](olap/sql/pembanding/).

### 16.12 Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| `API Offline` | `config.php` belum ada atau MySQL mati | Salin `config.example.php`, cek password, lalu nyalakan MySQL |
| `ERR_CONNECTION_REFUSED :3333` | PHP server belum berjalan | Jalankan `php -S 127.0.0.1:3333 -t dashboard` |
| `ERR_CONNECTION_REFUSED :8080` | Tomcat belum berjalan | Start Tomcat dan cek port `8080` |
| `JSP file ... not found` | File belum disalin ke `webapps\mondrian` | Jalankan ulang perintah deployment bagian 16.9 |
| `Could not load Jdbc Driver` | Connector/J tidak ada atau class driver salah | Pastikan JAR ada di `WEB-INF\lib` dan gunakan `com.mysql.jdbc.Driver` |
| `Unknown database adventureworks_dw` | Dump belum diimpor | Ulangi bagian 16.5 |
| `Access denied for dashboard_ro` | User/password tidak cocok | Ulangi SQL read-only dan samakan `config.php` |
| Schema tidak ditemukan | `schema.xml` belum dideploy | Salin ulang `olap/schema.xml` ke `WEB-INF\queries` lalu restart Tomcat |

### 16.13 Bukti uji dari nol

Anggota yang tidak menulis README harus mengikuti bagian 16 tanpa langkah tambahan. Simpan:

1. Nama penguji dan tanggal pengujian.
2. Versi Git, OS, XAMPP, PHP, Java, MySQL/MariaDB, dan Tomcat.
3. Screenshot Dashboard, Analysis, dan seluruh URL JPivot (Ringkasan + PB-01 s.d. PB-07).
4. Hasil uji API dan pemeriksaan sintaks (`php -l`, `node --check`).
5. Masalah yang ditemukan serta perubahan README yang diperlukan.

Bukti pengujian yang telah diselesaikan:
- **Uji coba dari nol oleh anggota non-penulis README** (Siti Annisa Safitri, 20 Desember 2026, 40 screenshot): [`docs/uji-coba-anggota/catatan-uji-coba-anggota.md`](docs/uji-coba-anggota/catatan-uji-coba-anggota.md) & [`laporan/pekan-15.md`](laporan/pekan-15.md).
- **Uji otomatis end-to-end OLAP JPivot 17 kontrol, 9 query resmi, & 9 skenario keamanan pada LXC & Vercel** (21 Desember 2026): [`docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md`](docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md).
- **Audit perbandingan live Cloudflare Workers (`workers.dev`) vs Vercel/LXC & kesiapan EAS** (21 Desember 2026): [`laporan/audit-perbandingan-dashboard-eas.md`](laporan/audit-perbandingan-dashboard-eas.md).

Tag `v1.0` dianggap siap dipakai untuk pengumpulan akhir setelah commit final terpadu diverifikasi.
