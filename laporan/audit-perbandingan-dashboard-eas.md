# LAPORAN AUDIT PERBANDINGAN DEPLOYMENT & KESIAPAN EAS
## EVALUASI OBJEKTIF: JALUR DASHBOARD WORKER LIVE (VERSI A) VS DEPLOYMENT VERCEL / LXC (VERSI B)
### PROYEK DATA WAREHOUSE PENJUALAN ONLINE ADVENTUREWORKS — KELOMPOK 02

| Identitas Dokumen | Keterangan |
|---|---|
| **Judul Audit** | Perbandingan Kesesuaian Sistem, Database, OLAP/MDX, Keamanan, dan Aturan EAS |
| **Objek Versi A** | Jalur `dashboard/` + Cloudflare Workers (`https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/`) |
| **Objek Versi B** | Jalur `vercel-site/` + `deployment/` LXC (`https://kel02-online-sales-dashboard.vercel.app/` & `https://kel02-dwo.islab.web.id/`) |
| **Acuan Evaluasi** | Piagam Proyek v1.1, Checklist Pekan 14–15, `olap/schema.xml`, `olap/query.mdx`, dan Uji Live Runtime |
| **Tanggal Audit** | 21 Desember 2026 |
| **Status Audit** | Terverifikasi Langsung terhadap Kode Sumber, Database, dan Endpoint Live |

---

## 1. RINGKASAN EKSEKUTIF & KEPUTUSAN AUDIT

Audit ini membandingkan secara objektif dua jalur implementasi dan deployment dashboard yang saat ini berada pada branch `main` repositori Kelompok 02, yakni **Versi A** (jalur aktif `dashboard/` + Cloudflare Workers milik Dea) dan **Versi B** (jalur `vercel-site/` + paket LXC Proxmox `deployment/` milik Haura), berdasarkan **kesesuaian terhadap database, pengujian MDX/OLAP, aturan EAS/UAS, keamanan, serta ketersediaan live pada saat diuji (21 Desember 2026)**.

### Putusan Singkat (Verdict)

| Skenario Penggunaan | Pemenang / Rekomendasi | Alasan Utama |
|---|---|---|
| **Demo Live & Penilaian EAS/UAS (Saat Ini)** | **VERSI A (`dashboard/` + `workers.dev`)** | **100% Live MySQL PDO + 100% Live Mondrian JPivot (`HTTP 200`)**, 100% sesuai wireframe & *fresh-install test* anggota (Siti Annisa Safitri), serta memiliki panel kode MDX & SQL Pembanding terintegrasi. |
| **Link Publik 24/7 Tanpa Laptop & Showcase Fitur Lanjutan** | **VERSI B (`vercel-site/`)** | Online 24/7 di Vercel (`HTTP 200`), UI/UX lebih kaya (Sankey, What-If, 9 sub-tampilan), CSP ketat, dan arsitektur hardening LXC yang matang — **namun di Vercel hanya berjalan dalam mode `snapshot` (`live_mysql: false`) dan endpoint `/olap/view.jsp` sedang `HTTP 530` karena origin LXC offline.** |
| **Strategi Terbaik untuk Presentasi EAS** | **KOMBINASI (A Utama + B Nilai Tambah)** | Gunakan **Versi A** untuk membuktikan seluruh kriteria wajib EAS (Live MySQL, Live JPivot/MDX, rekonsiliasi, fresh-install), lalu tunjukkan **Versi B** sebagai nilai tambah arsitektur produksi 24/7 & visualisasi Sankey/What-If. |

---

## 2. HASIL PENGUJIAN LIVE ENDPOINT (21 DESEMBER 2026)

Seluruh URL diuji langsung melalui permintaan HTTP/HTTPS untuk membuktikan status operasional aktual, bukan sekadar asumsi dokumentasi.

**Tabel 2.1 — Perbandingan Status Live Endpoint Versi A vs Versi B**

| Komponen Uji | Versi A (`workers.dev`) | Status A | Versi B (`vercel.app` + `islab.web.id`) | Status B |
|---|---|:---:|---|:---:|
| **Dashboard Utama** | `/wireframe-dashboard.html` (`107.370` byte) | **PASS (`200`)** | `/` (`61.148` byte, editorial UI) | **PASS (`200`)** |
| **Laman Analysis** | `/analysis.html` (`42.352` byte, live MySQL) | **PASS (`200`)** | `/analysis` (`9.703` byte, snapshot JSON) | **PASS (`200`)** |
| **Laman Tambahan** | `/olap-view.html` (`11.729` byte + panel MDX/SQL) | **PASS (`200`)** | `/eksplorasi` (`16.738` byte, Sankey + What-If) | **PASS (`200`)** |
| **Backend API MySQL** | `/api/api.php?q=kpi` → JSON live langsung dari MariaDB (`29358677.2207`) | **PASS (`200` LIVE)** | `/api/dashboard.php` → di-rewrite ke `static-api-status.json` (`live_mysql: false, mode: snapshot`) | **WARNING (SNAPSHOT)** |
| **Origin Server Backend** | Laptop lokal + 2 Cloudflare Quick Tunnel aktif | **PASS (`200`)** | `https://kel02-dwo.islab.web.id/` (LXC `ildsrv`) | **FAIL (`530` OFFLINE)** |
| **OLAP Mondrian / JPivot** | `/mondrian/testpage.jsp?query=adventureworks&embed=1` (`42.060` byte + cookie `JSESSIONID`) | **PASS (`200` LIVE)** | `/olap/view.jsp?query=mondrian` (proxy ke LXC) | **FAIL (`530` OFFLINE)** |

> **Temuan Kritis Pengujian Live:** Pada saat audit dijalankan, **Versi B tidak dapat mendemokan koneksi MySQL live maupun OLAP Mondrian/JPivot** melalui domain publiknya karena origin LXC (`kel02-dwo.islab.web.id`) mengembalikan `HTTP 530` dan `vercel.json` secara eksplisit mengarahkan `/api/dashboard.php` ke file statis `static-api-status.json`. Sebaliknya, **Versi A berjalan penuh secara live** pada seluruh lapisan (Dashboard, Analysis, MySQL PDO, dan Mondrian JPivot).

---

## 3. AUDIT KESESUAIAN DENGAN DATABASE & SKEMA DW

**Tabel 3.1 — Perbandingan Kesesuaian Database & Kontrak Data**

| Aspek Database | Versi A (`dashboard/` + `workers.dev`) | Versi B (`vercel-site/` + `deployment/`) | Penilaian |
|---|---|---|---|
| **Nama Database & Tabel Waktu** | `adventureworks_dw` dengan tabel fisik `dim_date` (`1.124` baris) sesuai `sql/ddl.sql` & `olap/schema.xml` | Di Vercel memakai `snapshot-anonymized.json`; di LXC memakai `dim_tanggal` (`2.192` baris) dengan view analitik | **Versi A lebih selaras** dengan DDL & `schema.xml` yang diaudit di Pekan 11–14 |
| **Grain & Angka Rekonsiliasi** | `60.398` fakta, `27.659` pesanan unik, `18.484` pelanggan, `$29.358.677,22` (selisih `$0,00`) | `60.398` fakta, `27.659` pesanan unik, `18.484` pelanggan, `$29.358.677,22` (selisih `$0,00`) | **Setara (Keduanya `PASS`)** |
| **Eksekusi Query Saat Filter Diubah** | Menjalankan **query SQL live (PDO prepared statement)** langsung ke MariaDB setiap filter berubah | Di Vercel melakukan **agregasi JavaScript di browser** dari `snapshot-anonymized.json` (kecuali jika diakses lewat LXC hidup) | **Versi A lebih memenuhi syarat EAS** (backend API nyata ke DW) |
| **Perlindungan PII Pelanggan** | Sudah bebas PII sejak commit `2db216c` (`api.php` menampilkan `Pelanggan NNNNN`) | Sangat baik: pseudonim SQL (`Pelanggan NNNNN`, `customer_id 700001+`) dan `snapshot-anonymized.json` | **Setara (`PASS`), Versi B pelopor konsep** |
| **Akun Database Read-Only** | User `dashboard_ro` (`SELECT` only pada `adventureworks_dw.*`) | User `kel02_local_olap_ro` (`SELECT` terbatas pada 15 objek + `SHOW GRANTS` guard + `SQL SECURITY INVOKER`) | **Versi B lebih ketat** secara enterprise security |

---

## 4. AUDIT KESESUAIAN PENGUJIAN MDX & OLAP MONDRIAN/JPIVOT

**Tabel 4.1 — Perbandingan Implementasi & Pengujian OLAP**

| Kriteria OLAP / MDX | Versi A (`dashboard/` + `olap/`) | Versi B (`vercel-site/` + `deployment/`) | Status |
|---|---|---|---|
| **Skema `olap/schema.xml` (DimensionUsage, `ordinalColumn`, 2 Calculated Members)** | Memakai langsung `olap/schema.xml` resmi pada Tomcat (`WEB-INF/queries/schema.xml`) | Menggunakan skema teradaptasi konteks `/olap` pada Tomcat LXC | **Versi A `PASS` live** |
| **Jumlah Query JPivot** | **8 query aktif** (`adventureworks` + `aw_waktu` s.d. `aw_kirim`, termasuk `aw_pelanggan` PB-03) | **9 query** (`mondrian` + Q0–Q7) + 17 kontrol toolbar native + `export.jsp` XLS | **Versi B lebih kaya fitur**, namun **Versi A yang aktif live sekarang** |
| **Transparansi Bukti MDX vs SQL Pembanding** | Halaman `olap-view.html` menampilkan **panel interaktif kode MDX & SQL Pembanding** per PB-01–PB-07 beserta tombol salin | Memfokuskan tampilan pada JPivot native & kartu query; tidak langsung menyandingkan tab kode SQL pembanding di bawah iframe seperti `olap-view.html` | **Versi A unggul** untuk pembuktian saat presentasi EAS |
| **Session Cookie (`JSESSIONID`) & Drill-Down Live** | Teruji **PASS**: `JSESSIONID` (`Path=/mondrian; HttpOnly`) dipertahankan antar-request via `worker.js` | Dirancang dengan FORM auth Tomcat + proxy Vercel, tetapi saat ini **HTTP `530`** karena LXC mati | **Versi A `PASS`**, **Versi B `FAIL` saat ini** |
| **Hardening Keamanan Tomcat** | Tomcat standar XAMPP (lokal, hanya terpapar lewat Worker proxy `/mondrian/*`) | Sangat unggul: hapus `PrintServlet`/FOP (CVE-2017-5661), blokir `/mdxquery` & `/xmla`, SHA-256 salted auth | **Versi B unggul secara keamanan server** |

---

## 5. AUDIT KESESUAIAN TERHADAP ATURAN EAS & PIAGAM PROYEK

Mengacu pada **Piagam Proyek v1.1** (`KP-01` s.d. kriteria penerimaan) serta **8 Checklist Resmi Pekan 14–15**:

**Tabel 5.1 — Matriks Kepatuhan Aturan EAS / UAS**

| No. | Aturan / Checklist Wajib EAS | Versi A (`dashboard/` + `workers.dev`) | Versi B (`vercel-site/` + `deployment/`) | Catatan Audit |
|:---:|---|:---:|:---:|---|
| 1 | Backend API PHP berparameter (PDO), akun read-only, `config.php` di-ignore | **PASS (Live)** | **WARNING** *(Snapshot di Vercel; LXC offline)* | Versi A langsung membuktikan eksekusi PDO MySQL saat demo. |
| 2 | Dashboard sesuai **wireframe**, menjawab P1–P7, filter global, cross-filter, ekspor CSV | **PASS** | **PASS (dengan catatan)** | Versi A 100% patuh pada tata letak wireframe yang disetujui; Versi B menambahkan banyak tab di luar wireframe (Sankey, What-If). |
| 3 | Laman Analysis sesuai `schema.xml`, narasi dinamis (`data-v`), Catatan Data, Order Explorer | **PASS (Live)** | **PASS (Snapshot)** | Keduanya sangat baik; Versi A menarik data live `api.php?q=analisis`. |
| 4 | Mondrian + JPivot berjalan, minimal 5 query MDX, tautan dua arah | **PASS (Live)** | **FAIL saat ini (`530`)** | Risiko terbesar Versi B jika dosen menguji OLAP saat LXC mati. |
| 5 | Navigasi 1 klik antar 3 laman (Dashboard ↔ Analysis ↔ OLAP View) | **PASS** | **PASS** *(namun link OLAP ke `530`)* | Versi A semua 3 tujuan menghasilkan `HTTP 200`. |
| 6 | Angka Dashboard, Analysis, OLAP, & SQL sama persis per tahun (selisih `0,00`) | **PASS** | **PASS** | Keduanya terrekonsiliasi `$29.358.677,22` / `27.659` pesanan. |
| 7 | `README.md` lengkap & bebas kredensial rahasia | **PASS** | **PASS** | Password literal sudah dibersihkan; keamanan repo terjaga. |
| 8 | **Fresh-Install Test** dari nol oleh anggota non-penulis README | **PASS (40 SS)** | **PENDING** | Bukti uji Siti Annisa Safitri (`docs/uji-coba-anggota/`) menguji **Versi A** (`dashboard/` + XAMPP), sedangkan `deployment/DEPLOYMENT-STATUS.md` masih `PENDING` pada LXC `ildsrv`. |

---

## 6. PERBANDINGAN SKOR OBJEKTIF (SKALA 1–10)

**Tabel 6.1 — Matriks Penilaian Objektif Versi A vs Versi B**

| Dimensi Penilaian | Bobot EAS | Versi A (`dashboard/` + `workers.dev`) | Versi B (`vercel-site/` + LXC) | Penjelasan Ringkas |
|---|:---:|:---:|:---:|---|
| 1. Koneksi Database MySQL Live & API PDO | 20% | **9,5** | **6,0** *(9,5 jika LXC nyala)* | Versi A live sekarang; Versi B di Vercel memakai snapshot statis. |
| 2. Ketersediaan & Pembuktian OLAP Mondrian/MDX | 20% | **9,5** | **4,5** *(9,5 jika LXC nyala)* | Versi A live `200` + panel MDX/SQL; Versi B sedang `530`. |
| 3. Kepatuhan Aturan EAS, Wireframe & Fresh-Install | 20% | **9,5** | **7,5** | Versi A 100% cocok dengan wireframe & bukti uji anggota non-penulis README. |
| 4. Kualitas UI/UX, Visualisasi & Fitur Analitik | 15% | **8,5** | **9,5** | Versi B unggul secara visual editorial + Sankey + What-If; Versi A unggul di kesederhanaan & keterbacaan eksekutif. |
| 5. Keamanan (Hardening, CSP, PII, Read-Only) | 15% | **8,8** | **9,6** | Versi A lolos audit (`403`/`405`, `csvCell`, bebas PII); Versi B unggul di level OS/LXC (CVE Tomcat, `SHOW GRANTS`, CSP strict). |
| 6. Ketersediaan 24/7 Tanpa Laptop Lokal | 10% | **6,0** | **8,5** *(Frontend 24/7)* | Versi A butuh laptop menyala; Versi B frontend 24/7 di Vercel (meski OLAP butuh LXC). |
| **NILAI TERBOBOT TOTAL (KONDISI LIVE SAAT INI)** | **100%** | **8,90 / 10** | **7,34 / 10** | **Versi A unggul +1,56 poin untuk kesiapan demo EAS saat ini.** |

---

## 7. KESIMPULAN & REKOMENDASI TINDAK LANJUT

1. **Mana yang lebih baik untuk EAS/UAS saat ini?**
   - **Versi A (`dashboard/` + `workers.dev`) lebih baik dan jauh lebih aman untuk dinilai saat EAS**, karena seluruh rantai teknologi yang diwajibkan dosen (**MySQL Live → PHP PDO → Dashboard/Analysis → Tomcat Mondrian/JPivot + Panel MDX/SQL**) benar-benar hidup (`HTTP 200`), 100% sesuai wireframe, dan 100% cocok dengan bukti *fresh-install test* Siti Annisa Safitri.
2. **Apa keunggulan Versi B (`vercel-site/` + `deployment/`) yang patut diapresiasi?**
   - Desain UI/UX editorial yang sangat modern, tambahan fitur **Eksplorasi Sankey** & **What-If Analysis**, ketersediaan frontend 24/7 di Vercel tanpa laptop, serta desain keamanan server LXC tingkat produksi (`SECURITY.md`, pseudonim PII, penghapusan CVE Tomcat).
3. **Rekomendasi Konkret Sebelum Presentasi:**
   - **Langkah 1 (Wajib):** Gunakan **Versi A (`https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/`)** sebagai **demo utama** (pastikan XAMPP + PHP `:3333` + 2 Quick Tunnel menyala saat presentasi).
   - **Langkah 2 (Koordinasi Tim):** Minta Haura menyalakan kembali tunnel LXC `kel02-dwo.islab.web.id` jika tim juga ingin mendemokan OLAP pada Vercel (`kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian`) agar tidak muncul error `530`.
   - **Langkah 3 (Sinkronisasi Laporan Akhir):** Pastikan tautan demo di laporan akhir mencantumkan **kedua jalur secara jujur sesuai perannya** (Versi A sebagai *Live Demo MySQL + Mondrian JPivot & Replikasi Lokal XAMPP*; Versi B sebagai *Public 24/7 Snapshot Showcase & Paket Produksi LXC*).
