# Laporan Steering Review Pekan 15 — Audit Akhir dan Pembaruan Implementasi

## 1. Identitas Proyek

| Komponen | Keterangan |
|---|---|
| Proyek | AdventureWorks Online Sales Data Warehouse |
| Database DW | `adventureworks_dw` (replikasi lokal XAMPP) · `adventureworks_dw_haura_bersih` (produksi LXC, `dim_tanggal` 2.192 baris) |
| URL Produksi Live (Vercel — 24/7) | `https://kel02-online-sales-dashboard.vercel.app/` |
| Laman Produksi Aktif | Dashboard (`/`), Analysis (`/analysis`), Eksplorasi Sankey (`/eksplorasi`), OLAP View JPivot Native (`/olap/view.jsp?query=mondrian`) |
| Origin Server Permanen (LXC Proxmox) | `https://kel02-dwo.islab.web.id/` (Caddy + PHP-FPM + Tomcat 9 Mondrian/JPivot + MySQL via Cloudflare Named Tunnel) |
| Jalur Replikasi Lokal (Windows/XAMPP) | `dashboard/wireframe-dashboard.html`, `dashboard/analysis.html`, `dashboard/olap-view.html`, Tomcat `olap/tomcat/` (`README.md` Bagian 16) |
| Branch | `main` & `release/kel02-production` |
| Tag rilis | `v1.0` (diperbarui ke commit final setelah verifikasi tim) |
| Status dokumen | Finalisasi Pekan 15 — terverifikasi uji lokal anggota non-penulis README & pengujian live produksi LXC/Vercel |

## 2. Tujuan Audit

Audit ini memeriksa keseluruhan deliverable Pekan 14 dan pembaruan Pekan 15 pada kode sumber, runtime lokal Windows/XAMPP, serta deployment produksi permanen (LXC Proxmox + Vercel). Pemeriksaan mencakup backend PHP baca-saja, Dashboard, Analysis, Eksplorasi Sankey, Mondrian/JPivot (17 kontrol toolbar), rekonsiliasi angka 4 arah, keamanan kredensial/PII, `README.md`, dan hasil uji coba dari nol oleh anggota non-penulis README.

## 3. Status Checklist Pekan 14–15

| No. | Checklist | Status | Hasil audit terbaru |
|:---:|---|:---:|---|
| 1 | Backend API berparameter, user baca-saja, `config.php` & `koneksi.json` di-ignore, endpoint Analysis dan Explorer | **Selesai** | [`dashboard/api/api.php`](../dashboard/api/api.php) dan backend produksi [`deployment/app/dashboard/api/`](../deployment/app/dashboard/api/) memakai PDO *prepared statement* dan akun read-only (`SELECT` saja; uji `DELETE` ditolak `ERROR 1142`). File `config.php` dan `koneksi.json` sudah masuk [`.gitignore`](../.gitignore) beserta contoh [`koneksi.example.json`](../koneksi.example.json). |
| 2 | Dashboard sesuai rancangan, minimal 5 pertanyaan bisnis, filter global, cross-filter, dan ekspor data | **Selesai** | Tersedia pada Dashboard produksi (`vercel-site/` & `deployment/app/`) maupun jalur lokal [`wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html): menjawab PB-01 s.d. PB-07, filter Tahun/Wilayah/Kategori, cross-filter, pencarian pelanggan (teranonimisasi), Unduh CSV aman (proteksi *formula injection* + UTF-8 BOM), dan laman **Eksplorasi Sankey** 17 subkategori. |
| 3 | Analysis mengikuti dimensi schema, temuan/rekomendasi, `data-v`, `data-expect`, Catatan Data, Explorer | **Selesai & teruji lintas perangkat** | Laman Analysis memuat narasi terikat `data-v`, pemeriksaan `data-expect`, perbandingan adil periode sepadan (YTD), Catatan Data (key `-1`, 53,7% tanpa kurs, tahun parsial, SCD Tipe 2), tautan OLAP per PB, dan Penjelajah Pesanan 27.659 nota. |
| 4 | Mondrian + JPivot Tomcat, schema valid, minimal 5 query, tautan dua arah | **Selesai & teruji lintas lingkungan** | Skema produksi [`deployment/olap/schema.xml`](../deployment/olap/schema.xml) (9 query: `mondrian`, `kel02-00_query`–`kel02-07_query`, 6 *calculated members*, `dim_customer_public` bebas PII) dan paket lokal [`olap/schema.xml`](../olap/schema.xml) (8 query `aw_*.jsp`, bebas `jdbcUser="root"`) sama-sama berjalan tanpa error pada Tomcat 9 / 8.5.96. Seluruh **17 kontrol toolbar JPivot native** lolos uji fungsional live. |
| 5 | Dari setiap laman, laman lain dapat dibuka dengan satu klik | **Selesai** | Navigasi konsisten satu klik tersedia di header utama **Dashboard**, **Analysis**, **Eksplorasi**, dan **OLAP View**, baik pada aplikasi produksi Vercel/LXC maupun pada jalur lokal `dashboard/`. |
| 6 | Angka Dashboard/Analysis/Eksplorasi sama dengan OLAP dan SQL per tahun | **Selesai & terverifikasi** | Total keseluruhan identik **`29.358.677,22`** (satuan sumber netral tanpa simbol `$`), `27.659` pesanan unik, `60.398` baris/unit, `18.484` pelanggan aktif (**selisih `0,00`**). Rincian tahunan DW produksi (`adventureworks_dw_haura_bersih`) cocok 100% di seluruh laman, OLAP MDX, dan SQL pembanding. |
| 7 | README lengkap, bebas kata sandi, dan siap tag `v1.0` | **Selesai** | [`README.md`](../README.md) telah memuat tautan live produksi, angka pemeriksaan baku, panduan instalasi lokal Windows/XAMPP (Bagian 16), dan bebas kata sandi literal. File dump duplikat tidak terpakai (`adventureworks_dw (1).sql`, 20,1 MB) telah dibersihkan. |
| 8 | Uji dari nol oleh anggota non-penulis README & pengujian live produksi | **Selesai & bukti lengkap** | Uji lokal dari nol oleh **Siti Annisa Safitri** (20 Desember 2026, **40 screenshot PNG** di [`catatan-uji-coba-anggota.md`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md)) ditambah pengujian live otomatis terhadap produksi LXC & Vercel (21 Desember 2026, [`hasil-pengujian-olap-jpivot-live.md`](../docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md), 320+ tes otomatis). |

### Kesimpulan checklist

Seluruh 8 item checklist teknis, audit keamanan, uji instalasi dari nol oleh anggota non-penulis README, serta deployment online permanen 24/7 (LXC Proxmox + Vercel) telah selesai dan terdokumentasi.

## 4. Arsitektur Runtime: Produksi Online dan Replikasi Lokal

Proyek mempertahankan dua jalur yang saling melengkapi agar dapat diakses penguji kapan saja secara online sekaligus tetap mudah direplikasi di laptop lokal mengikuti `README.md`:

### 4.1 Jalur Produksi Permanen (Always-Online 24/7)

```text
Browser Pengguna
  ├── https://kel02-online-sales-dashboard.vercel.app/
  │     ├── /            → Dashboard (PB-01 s.d. PB-07, KPI, cross-filter, CSV)
  │     ├── /analysis    → Analysis (7 PB, data-v, Catatan Data, Penjelajah Pesanan)
  │     ├── /eksplorasi  → Eksplorasi Sankey (Kategori → Subkategori → Wilayah, 17 subkategori)
  │     └── /olap/*      → Serverless Proxy (vercel-site/api/olap-proxy.js, JSESSIONID)
  │                            │
  │                            ▼  Cloudflare Named Tunnel (HTTPS)
  └── https://kel02-dwo.islab.web.id/  (Server LXC Proxmox `ildsrv`, Ubuntu 22.04)
        └── Caddy Reverse Proxy (:8081, allowlist host, tanpa Admin API 2019)
              ├── /api/*  → PHP-FPM (:9000) → MySQL DW (`adventureworks_dw_haura_bersih`, RO)
              └── /olap/* → Apache Tomcat 9 (:8080) → Mondrian ROLAP + JPivot Native (17 toolbar)
```

Komponen kunci paket produksi:

| Folder / File | Fungsi |
|---|---|
| `deployment/app/` | Frontend & PHP API PDO read-only untuk server LXC |
| `deployment/olap/schema.xml` | Skema Mondrian produksi (`v_online_sales_cube` + `dim_customer_public` bebas PII, 6 *calculated members*) |
| `deployment/webapp-src/` | Aplikasi JSP JPivot native (`view.jsp`, `export.jsp`, `print.jsp` aman tanpa Apache FOP 0.94 rentan, `olap-inspector.js`) |
| `deployment/config/Caddyfile.template` | Konfigurasi reverse proxy Caddy (allowlist host `kel02-dwo.islab.web.id`, LAN bind privat) |
| `deployment/scripts/` & `deployment/tests/` | Skrip deploy (`UPDATE-KEL02.sh`, `UPDATE-CADDY.sh`), verifikasi `SHA256SUMS` (942 berkas), dan 320+ tes otomatis |
| `vercel-site/` | Deployment statis Vercel + `api/olap-proxy.js` yang meneruskan sesi JPivot ke origin LXC |

### 4.2 Jalur Replikasi Lokal Windows/XAMPP (`README.md` Bagian 16)

Untuk pengujian ulang di laptop lokal tanpa server Linux:

```powershell
php -S 127.0.0.1:3333 -t dashboard
```

Buka `http://127.0.0.1:3333/wireframe-dashboard.html` dengan MySQL/MariaDB (`:3306`) dan Tomcat 8.5.96 / 9 (`:8080`) aktif.

| File | Fungsi |
|---|---|
| `dashboard/wireframe-dashboard.html` | Dashboard lokal P1–P7, filter global, cross-filter, pencarian pelanggan, Unduh CSV aman |
| `dashboard/analysis.html` | Laman Analysis lokal (`data-v`, Catatan Data, 4 grafik, Penjelajah Pesanan) |
| `dashboard/olap-view.html` | Pembungkus iframe JPivot lokal + panel kode MDX dan SQL pembanding |
| `dashboard/api/api.php` | Backend PHP PDO baca-saja (nama pelanggan teranonimisasi) |
| `dashboard/api/config.php` | Kredensial lokal (tidak masuk Git, terdaftar di `.gitignore`) |
| `olap/schema.xml` & `olap/tomcat/WEB-INF/queries/aw_*.jsp` | Skema & 8 query MDX lokal (menggunakan akun baca-saja via environment/property, bukan `root`) |

## 5. Pembaruan Antarmuka dan Pengalaman Pengguna

1. **Konsistensi Tampilan & Bahasa Alami:** Seluruh laman produksi (Dashboard, Analysis, Eksplorasi, dan OLAP View) disatukan dalam satu sistem warna biru-putih yang bersih tanpa elemen dekoratif berlebihan. Teks pengantar, label metrik, dan ringkasan temuan telah dirapikan ke bahasa Indonesia bisnis yang singkat dan langsung ke inti.
2. **Transparansi Satuan & Sumber Data:** Simbol `$` dihapus dari seluruh tampilan dan skema agar konsisten dengan fakta bahwa 53,7% pesanan (14.860 pesanan) tidak memiliki referensi kurs (`currency_key = -1`). Nilai moneter ditampilkan sebagai angka satuan sumber netral (`29.358.677,22`), disertai indikator sumber data yang jujur.
3. **Laman Eksplorasi Sankey:** Menambahkan visualisasi aliran 3 tahap (*Kategori Produk → Subkategori → Wilayah Penjualan*) dengan verifikasi konservasi nilai otomatis (`Σ Tahap 1 = Σ Tahap 2 = Σ Tahap 3 = 29.358.677,22`, selisih `0,00`) dan pemisahan hitungan pesanan unik (himpunan *union* `27.659`) agar tidak terjadi penghitungan ganda.
4. **Loading State & Fallback Offline:** Setiap laman menyediakan indikator pemuatan dan penanganan error yang jelas tanpa mengisi grafik dengan angka palsu apabila backend tidak terjangkau.

## 6. Query OLAP, 17 Kontrol JPivot, dan Panel MDX/SQL

Aplikasi produksi menayangkan **9 query resmi** pada `/olap/view.jsp?query=<nama>` yang sejajar dengan 8 query jalur lokal (`olap/tomcat/`):

| Pilihan | Query Produksi (LXC/Vercel) | Query Lokal (XAMPP) | Cakupan Bisnis |
|---|---|---|---|
| Ringkasan Umum | `mondrian` & `kel02-00_query` | `adventureworks` | Waktu × Produk · seluruh Base & Calculated Measures |
| PB-01 Waktu | `kel02-01_query` | `aw_waktu` | Tren tahunan, kuartalan, dan deret bulanan lengkap |
| PB-02 Produk | `kel02-02_query` | `aw_produk` | Kategori, subkategori, dan produk terlaris |
| PB-03 Pelanggan | `kel02-03_query` | `aw_pelanggan` | Top 10 pelanggan aktif (anonim `Pelanggan xxxxx`, 0 PII) |
| PB-04 Wilayah | `kel02-04_query` | `aw_wilayah` | Kontribusi grup wilayah & 10 wilayah tunggal |
| PB-05 Promosi | `kel02-05_query` | `aw_promosi` | Distribusi penjualan menurut program promosi |
| PB-06 Kurs | `kel02-06_query` | `aw_kurs` | Perbandingan pesanan ber-kurs vs tanpa referensi kurs (`-1`) |
| PB-07 Pengiriman | `kel02-07_query` | `aw_kirim` | Distribusi metode pengiriman (`XRQ - TRUCK GROUND`) |

Seluruh **17 kontrol toolbar JPivot native** dipertahankan dan diuji nyata: *Cube Navigator*, *MDX Editor*, *Sort Configuration*, *Level Style*, *Hide Spans*, *Show Properties*, *Non Empty*, *Swap Axes*, *Drill Member*, *Drill Position*, *Drill Replace*, *Drill Through* (bebas PII), *Show Chart* (JFreeChart PNG `500×300`), *Chart Configuration*, *Print Configuration*, *Export PDF Aman* (`/olap/print.jsp`, tanpa Apache FOP 0.94 yang memiliki kerentanan CVE-2017-5661), dan *Export Excel* (`/olap/export.jsp`, `.xls`). Di bawah tabel pivot, panel inspektor (`olap-inspector.js`) menampilkan **MDX OLAP**, **SQL Pembanding**, **Rekonsiliasi**, serta **6 contoh uji MDX** siap salin.

## 7. File Alternatif / Arsip Lokal di Repositori

Berkas lama pada folder `dashboard/` dan root (seperti `dashboard/index.html`, `dashboard/assets/data/snapshot.json`, `dashboard/api/dashboard.php`, `worker.js`, `wrangler.jsonc`) tetap dipertahankan sebagai arsip historis dan rujukan prototipe awal agar jejak pekerjaan tim tetap utuh. Jalur aktif yang digunakan untuk penilaian adalah:
- **Produksi online (utama):** `https://kel02-online-sales-dashboard.vercel.app/` (source: `vercel-site/` & `deployment/`).
- **Replikasi lokal Windows/XAMPP (`README.md` Bagian 16):** `dashboard/wireframe-dashboard.html`, `dashboard/analysis.html`, `dashboard/olap-view.html`, dan `olap/`.

## 8. Bukti Runtime, Deployment Online Permanen, dan Audit Keamanan

### 8.1 Alasan Peningkatan dari Prototype Quick Tunnel ke LXC Permanen + Vercel

Pada tahap awal Pekan 15, demo online menggunakan Cloudflare Workers (`kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev`) yang terhubung ke laptop lokal melalui Cloudflare Quick Tunnel (`trycloudflare.com`). Skema tersebut memiliki dua kelemahan praktis untuk pengumpulan akhir: layanan mati saat laptop dimatikan dan alamat Quick Tunnel berubah setiap kali tunnel dimulai ulang.

Untuk mengatasi hal itu, tim memindahkan backend live (MySQL, PHP-FPM, Tomcat 9 + Mondrian/JPivot, dan Caddy) ke **server LXC Proxmox permanen (`ildsrv`, Ubuntu 22.04)** yang terhubung via **Cloudflare Named Tunnel** pada domain tetap `https://kel02-dwo.islab.web.id/`, serta menayangkan antarmuka web melalui **Vercel Production** (`https://kel02-online-sales-dashboard.vercel.app/`) dengan serverless proxy `api/olap-proxy.js`. Dengan konfigurasi ini, keempat laman aplikasi dan OLAP JPivot native dapat diakses dosen/penguji kapan saja tanpa ketergantungan pada laptop anggota.

### 8.2 Hasil Pengujian Live Produksi & Audit Keamanan (21 Desember 2026)

Pengujian otomatis menyeluruh (rincian lengkap pada [`docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md`](../docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md)) menghasilkan:

- **4 Laman Vercel Production (`https://kel02-online-sales-dashboard.vercel.app`):** `/`, `/analysis`, `/eksplorasi`, dan `/olap/view.jsp?query=mondrian` seluruhnya **HTTP 200**, `0` console error, `0` HTTP error, tanpa overflow horizontal, dan tanpa PII pelanggan.
- **9/9 Query Resmi Mondrian/JPivot:** Seluruh query (`mondrian`, `kel02-00_query` s.d. `kel02-07_query`) **HTTP 200** pada origin LXC dan Vercel dengan angka identik (`29.358.677,22`, `27.659` pesanan, `60.398` unit, `18.484` pelanggan).
- **17/17 Kontrol Toolbar JPivot Native:** Lulus uji fungsional nyata — termasuk *Slice* Tahun `2013` (`10.761.913,88` / `12.636` pesanan), *MDX Editor Dice* `Bikes × Wilayah` (`Australia 8.852.050,00` / `4.472` pesanan), *Drill-Down* `2013` → Kuartal `1–4`, *Drill-Through* (0 PII), *JFreeChart* (`500×300`), *Print PDF Aman*, dan *Export Excel* (`~24,5 KB`).
- **9/9 Skenario Negatif Keamanan:** Path traversal (`400`), SQL injection (`400`), akses `WEB-INF/web.xml` (terkunci/404), `/olap/testpage.jsp` tanpa login (terkunci FORM login), `/olap/mdxquery` & `/olap/xmla` (diblokir), `/manager/html` (`404`), serta `/olap/export.jsp` & `/olap/print.jsp` tanpa sesi (`400`) seluruhnya **PASS**.
- **Paket & Tes Otomatis (`deployment/`):** `scripts/verify-package.sh` lulus verifikasi `942/942` checksum SHA-256 (0 artefak terlarang seperti FoodMart/FOP), dan `tests/run-all.sh` lulus **320+ assertion** (0 gagal).
- **Catatan Penerapan di Server LXC:** Perbaikan `env REMOTE_ADDR 127.0.0.1` pada `deployment/config/Caddyfile.template` (agar endpoint `/api/*` di origin publik `kel02-dwo.islab.web.id` menerima trafik dari konektor Tunnel LAN tanpa ditolak `403`) telah di-commit dan lolos uji otomatis `caddy-lan-bind.sh`, siap diterapkan di server LXC melalui `deployment/UPDATE-KEL02.sh` dan `deployment/UPDATE-CADDY.sh`.

### 8.3 Catatan Rekonsiliasi Tanggal (DW Produksi vs Arsip Lokal XAMPP)

Total keseluruhan pada kedua lingkungan identik **`29.358.677,22`** (`27.659` pesanan unik, `60.398` unit, **selisih `0,00`**). Terdapat perbedaan minor pada batas 1 hari pergantian tahun antara DW produksi (`adventureworks_dw_haura_bersih`, `dim_tanggal` standar 2.192 baris, rentang `30 Mei 2011 – 29 Juni 2014`) dengan arsip dump lokal XAMPP (`adventureworks_dw (2).sql`, rentang `31 Mei 2011 – 30 Juni 2014`):

- **DW Produksi (LXC, Vercel & OLAP JPivot Live):** 2011 `3.881.710,66` (1.207) · 2012 `6.391.633,40` (2.747) · 2013 `10.761.913,88` (12.636) · 2014 `8.323.419,28` (11.069) · **Total `29.358.677,22` (27.659 / 60.398)**.
- **Arsip Lokal XAMPP (`adventureworks_dw (2).sql`):** 2011 `3.863.120,21` (1.201) · 2012 `6.390.599,95` (2.743) · 2013 `10.732.127,33` (12.584) · 2014 `8.372.829,73` (11.131) · **Total `29.358.677,22` (27.659 / 60.398)**.

Pada masing-masing lingkungan, perbandingan 4 arah (Dashboard, Analysis/API, OLAP MDX, dan SQL Pembanding) sama persis dengan selisih **`0,00`**.

### 8.4 Mekanisme Auto-Failover Tomcat Laptop + Non-Cloudflare Tunnel

Untuk mengantisipasi gangguan jaringan atau pemeliharaan pada server kampus LXC (`kel02-dwo.islab.web.id`, misalnya status HTTP `502`/`530`), proxy produksi [`vercel-site/api/olap-proxy.js`](../vercel-site/api/olap-proxy.js) telah dilengkapi **multi-origin auto-failover** dengan *sticky session* (`JSESSIONID` + `KEL02_OLAP_UPSTREAM`). Apabila origin LXC tidak merespons, proxy otomatis mengalihkan trafik OLAP ke runtime **Tomcat 9 lokal pada laptop** yang dibuka melalui tunnel HTTPS non-Cloudflare ([`scripts/START-LAPTOP-FAILOVER-TUNNEL.ps1`](../scripts/START-LAPTOP-FAILOVER-TUNNEL.ps1) — mendukung `localtunnel`, `localhost.run` OpenSSH, `pinggy.io`, dan `ngrok`), sehingga URL utama `https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian` tetap melayani 17 kontrol JPivot native tanpa perubahan alamat bagi penguji.

## 9. Bukti Uji Dari Nol oleh Anggota Non-Penulis README & Pengujian Live Produksi

### 9.1 Hasil Uji Dari Nol (Siti Annisa Safitri — 20 Desember 2026)

Pengujian dari nol telah dilaksanakan pada laptop terpisah oleh anggota non-penulis README dan didokumentasikan secara rinci pada [`docs/uji-coba-anggota/catatan-uji-coba-anggota.md`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md).

| Item | Hasil |
|---|---|
| Nama penguji | **Siti Annisa Safitri** (non-penulis README) |
| Tanggal uji | 20 Desember 2026 |
| Komputer/OS/Git | Windows 11 Home Single Language 10.0.26300 (64-bit) · Git 2.49.0.windows.1 · path lokal `C:\xampp4\` |
| XAMPP/PHP/Java/Tomcat | XAMPP v3.3.0 · PHP 8.0.30 · MariaDB 10.4.32 · Apache Tomcat 8.5.96 · Temurin JDK 11.0.32.101 (PATH: OpenJDK 25.0.1) |
| Import database | **Lulus** — 60.398 baris fakta & 27.659 pesanan unik terverifikasi (pada DB `adventureworks_dw_clean` di laptop penguji) |
| API Dashboard | **Lulus** — endpoint KPI & Analysis merespons HTTP 200 dengan JSON valid |
| Dashboard aktif | **Lulus** — 15 screenshot di [`docs/uji-coba-anggota/1_Dashboard/`](../docs/uji-coba-anggota/1_Dashboard/) |
| Analysis | **Lulus** — 10 screenshot di [`docs/uji-coba-anggota/2_Analysis/`](../docs/uji-coba-anggota/2_Analysis/) |
| OLAP View dan JPivot | **Lulus** — 15 screenshot di [`docs/uji-coba-anggota/3_jpivot/`](../docs/uji-coba-anggota/3_jpivot/) |
| Query JPivot teruji | **8 query lulus** (`adventureworks`, `aw_waktu`, `aw_produk`, `aw_pelanggan` PB-03, `aw_wilayah`, `aw_promosi`, `aw_kurs`, `aw_kirim`) |
| Screenshot tersimpan | **Ya (40 file PNG)** di [`docs/uji-coba-anggota/`](../docs/uji-coba-anggota/) |
| Catatan perbaikan README | Path XAMPP bisa berbeda (`C:\xampp4\tomcat`), Tomcat 8.5.96 kompatibel selain Tomcat 9, hindari membuka lewat `file://`, dan pastikan Connector/J + deploy JSP dilakukan sebelum start Tomcat (sudah diakomodasi di `README.md`) |

Cuplikan representatif dari 40 bukti screenshot pengujian dari nol pada laptop anggota non-penulis README:

1. **Dashboard Lokal — 4 Kartu KPI & Tren Penjualan Bulanan (P1) terhubung MySQL PDO Live:**
   ![Bukti Uji Anggota — Dashboard KPI dan Tren Bulanan](../docs/uji-coba-anggota/1_Dashboard/Screenshot%202026-12-20%20132857.png)

2. **Dashboard Bagian Bawah — Product Performance (P2), Cross-Filter Wilayah (P4), Promosi (P5), dan Top 10 Pelanggan Aktif (P3):**
   ![Bukti Uji Anggota — Produk, Wilayah Cross-Filter, Promosi, dan Top 10 Pelanggan](../docs/uji-coba-anggota/1_Dashboard/Screenshot%202026-12-20%20132926.png)

3. **Laman Analysis Lokal — Ringkasan Dinamis (`data-v`) dan 4 Temuan Utama Berbasis Data:**
   ![Bukti Uji Anggota — Laman Analysis Ringkasan dan Temuan Utama](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135135.png)

4. **Laman Analysis Lokal — Penjelajah Pesanan (`sales_order_id`, 27.659 Pesanan):**
   ![Bukti Uji Anggota — Penjelajah Pesanan Lengkap](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135332.png)

5. **OLAP View Lokal — Tabel Pivot Mondrian JPivot Live (Query Ringkasan & Drill-Down Waktu × Produk):**
   ![Bukti Uji Anggota — OLAP View JPivot Ringkasan](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135618.png)

6. **OLAP View Lokal — Query PB-01 Waktu beserta Panel Kode MDX OLAP & SQL Pembanding:**
   ![Bukti Uji Anggota — OLAP View PB-01 dan Panel Query MDX/SQL](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135732.png)

#### Pelengkapan verifikasi dokumentasi (uji non-penulis README)

1. Versi Git (`2.49.0.windows.1`) dan spesifikasi OS (Windows 11 Home Single Language, 64-bit) sudah dicatat pada `catatan-uji-coba-anggota.md`.
2. `aw_pelanggan` (PB-03) sudah diuji pada JPivot bersama tujuh query lainnya; hasilnya ditampilkan di screenshot.
3. Semua 40 screenshot sudah memiliki caption. Hasil `php -l`, kedua `node --check`, dan `git diff --check` dicatat; interaksi filter Tahun/Wilayah/Kategori, cross-filter Australia, pencarian `SO75123`, navigasi satu klik, SQL Pembanding, dan Unduh CSV sudah diuji.
4. Respons mentah API `q=tahun` disimpan sebagai screenshot; respons `q=kpi` dan penolakan `DELETE` oleh akun baca-saja (`ERROR 1142`) dicatat pada catatan pengujian.

### 9.2 Bukti Pengujian Produksi Live LXC & Vercel (21 Desember 2026)

Seluruh tangkapan layar berikut diambil langsung dari deployment publik `https://kel02-online-sales-dashboard.vercel.app/` yang terhubung ke server LXC permanen `https://kel02-dwo.islab.web.id/` (rincian pengujian di [`hasil-pengujian-olap-jpivot-live.md`](../docs/uji-coba-anggota/hasil-pengujian-olap-jpivot-live.md)):

1. **Dashboard Produksi Live (`/`):** 4 kartu KPI (`29.358.677,22`, `27.659` pesanan, `18.484` pelanggan, `60.398` unit), pertumbuhan sepadan `+138,7% YoY`, filter global, dan grafik tren bulanan dengan penanda ekspansi katalog Mei 2013.
   ![Produksi Live — Dashboard Utama](../docs/uji-coba-anggota/4_produksi_live/01-dashboard-live.png)

2. **Laman Analysis Produksi Live (`/analysis`):** Ringkasan temuan 7 pertanyaan bisnis dengan angka terikat `data-v` dan pemeriksaan konsistensi narasi.
   ![Produksi Live — Laman Analysis](../docs/uji-coba-anggota/4_produksi_live/02-analysis-live.png)

3. **Laman Eksplorasi Sankey Live (`/eksplorasi`):** Aliran 3 tahap *Kategori Produk → Subkategori → Wilayah Penjualan* (103 jalur) dengan verifikasi konservasi nilai `Selisih 0,00`.
   ![Produksi Live — Eksplorasi Sankey](../docs/uji-coba-anggota/4_produksi_live/03-eksplorasi-sankey-live.png)

4. **OLAP View JPivot Native — Tampilan Awal (`/olap/view.jsp?query=mondrian`):** 17 ikon toolbar native aktif, 9 tombol query resmi, dan tabel `Semua Tanggal × Semua Produk` (`29.358.677,22`).
   ![Produksi Live — OLAP JPivot Awal](../docs/uji-coba-anggota/4_produksi_live/04-olap-jpivot-awal.png)

5. **OLAP View JPivot Native — Setelah Drill-Down Tahun `2013`:** Penelusuran level `-2013` (`10.761.913,88`) terbuka menjadi Kuartal `1` (`1.508.560,02`), `2` (`1.978.972,74`), `3` (`2.963.547,58`), dan `4` (`4.310.833,55`) untuk setiap kategori produk.
   ![Produksi Live — OLAP JPivot Drill-Down 2013](../docs/uji-coba-anggota/4_produksi_live/05-olap-jpivot-drilldown-2013.png)

## 10. Kendala Terbesar dan Refleksi Tim

### 10.1 Kendala Terbesar dan Cara Mengatasinya

| No. | Kendala yang Dihadapi | Dampak | Cara Mengatasi |
|:---:|---|---|---|
| 1 | **Urutan bulan alfabetis pada Mondrian OLAP** | Level Bulan semula tampil urut abjad (*Agustus, April, Desember, ...*) bukan urutan kalender. | Menambahkan atribut `ordinalColumn="bulan"` pada level Bulan di `olap/schema.xml` sehingga agregasi otomatis urut Januari–Desember. |
| 2 | **Perbedaan lingkungan antar-laptop saat *fresh-install test*** | Path XAMPP berbeda (`C:\xampp4\tomcat`), versi Tomcat beragam (`8.5.96` vs `9`), driver Connector/J belum terpasang, serta Dashboard sempat dibuka lewat `file://`. | Menstandarkan variabel `$tomcat` dan MySQL Connector/J `8.0.33`, memperbarui panduan & tabel troubleshooting di `README.md`, lalu memvalidasi ulang hingga 40 screenshot lulus penuh. |
| 3 | **Menyatukan PHP (`:3333`) + MySQL (`:3306`) + Tomcat (`:8080`) dalam satu domain HTTPS online & menjaga sesi `JSESSIONID`** | Static hosting biasa tidak bisa menjalankan PHP/Tomcat dan rawan error CORS/sesi atau putus saat jaringan kedip. | Membangun reverse proxy **Cloudflare Workers** (`worker.js` + `wrangler.jsonc` + 2 Quick Tunnel HTTP/2) yang meneruskan `/api/api.php` dan `/mondrian/*` dengan cookie `JSESSIONID` terjaga, disertai jalur cadangan permanen LXC Proxmox + Vercel Production. |
| 4 | **Keamanan kredensial & privasi data (PII) di repositori publik** | Password contoh sempat tertulis literal di file SQL/README dan nama asli pelanggan sempat tampil di endpoint API. | Mengganti seluruh password literal menjadi placeholder, memblokir akses `/api/config.php` & `.sql` (`403`) serta metode selain `GET`/`HEAD` (`405`), menambahkan sanitasi *formula injection* pada ekspor CSV (`csvCell`), dan mengganti tampilan nama pelanggan dengan pseudonim bebas PII (`Pelanggan NNNNN`). |
| 5 | **Data tahun parsial (2011 & 2014) serta kurs kosong (`53,7%`)** | Berisiko menimbulkan salah tafsir tren pertumbuhan maupun asumsi mata uang USD. | Menerapkan perbandingan periode sepadan (*Year-to-Date*) pada Dashboard & Analysis serta memetakan kurs kosong secara eksplisit ke *unknown member* `-1` (*Tanpa Referensi Kurs*). |

### 10.2 Yang Akan Diubah Jika Proyek Diulang

1. **Kontainerisasi sejak Pekan 9:** Menyatukan MariaDB, PHP, dan Tomcat/Mondrian ke dalam satu paket `docker-compose.yml` atau server VPS permanen sejak awal proyek agar lingkungan 100% seragam di semua laptop anggota dan tidak bergantung pada konfigurasi XAMPP lokal maupun tunnel sementara.
2. **Satu kontrak skema tanggal sejak awal:** Menetapkan satu nama tabel waktu dan rentang kalender baku yang dipakai bersama oleh lingkungan lokal maupun server produksi agar tidak ada perbedaan kecil antar-dump.
3. **Otomatisasi uji regresi & CI sejak tahap ETL:** Menjalankan pengujian sintaks (`php -l`, `node --check`), uji keamanan kredensial (*secret scan*), dan validasi rekonsiliasi angka otomatis pada setiap *push* GitHub agar perubahan antar-anggota tidak saling menimpa.

## 11. Kesimpulan Pekan 15

Seluruh komponen proyek — Data Warehouse `adventureworks_dw` / `adventureworks_dw_haura_bersih`, ETL Pentaho, Backend PHP read-only, aplikasi 4 laman (Dashboard, Analysis, Eksplorasi Sankey, dan OLAP View dengan 17 kontrol JPivot native + panel MDX/SQL), deployment online permanen LXC Proxmox + Vercel, audit keamanan & 320+ tes otomatis, serta uji coba dari nol oleh anggota non-penulis README (Siti Annisa Safitri, 40 screenshot) — telah selesai dan terverifikasi.

Status akhir: **Siap untuk pengumpulan final proyek (ILMU2) dan pembaruan tag rilis `v1.0`.**
