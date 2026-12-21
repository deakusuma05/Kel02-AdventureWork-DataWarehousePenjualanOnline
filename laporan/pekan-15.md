# Laporan Steering Review Pekan 15 — Audit Akhir dan Pembaruan Implementasi

## 1. Identitas Proyek

| Komponen | Keterangan |
|---|---|
| Proyek | AdventureWorks Online Sales Data Warehouse |
| Database DW | `adventureworks_dw` |
| Dashboard aktif | `dashboard/wireframe-dashboard.html` |
| Analysis aktif | `dashboard/analysis.html` |
| OLAP aktif | `dashboard/olap-view.html` dengan Mondrian + JPivot (Tomcat 8.5.96 / Tomcat 9) |
| URL Demo Online (Cloudflare Workers) | `https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/` |
| Branch | `main` |
| Commit source terbaru yang diaudit | `516b5bd` (pembaruan Pekan 15, Cloudflare Worker proxy, keamanan, & ekspor CSV) |
| Tag rilis | `v1.0` |
| Status dokumen | Finalisasi Pekan 15 — terverifikasi uji anggota non-penulis README & deployment live |

## 2. Tujuan Audit

Audit ini memeriksa implementasi deliverable Pekan 14 dan pembaruan Pekan 15 pada source code serta runtime lokal. Pemeriksaan meliputi backend, Dashboard, Analysis, Mondrian/JPivot, bukti angka, README, tag rilis, uji dari nol, navigasi, loading state, dan pemetaan file yang digunakan.

## 3. Status Checklist Pekan 14

| No. | Checklist | Status | Hasil audit terbaru |
|:---:|---|:---:|---|
| 1 | Backend API, query berparameter, user baca-saja, `config.php` di-ignore, endpoint Analysis dan Explorer | **Selesai** | [`api.php`](../dashboard/api/api.php) memakai PDO dan endpoint terkontrol. Endpoint `analisis` dan `pesanan` tersedia. [`create_readonly_user.sql`](../dashboard/api/create_readonly_user.sql) menyediakan user dengan hak baca. |
| 2 | Dashboard sesuai wireframe, minimal 5 pertanyaan bisnis, label nomor, filter global, cross-filter | **Selesai** | [`wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html) menjawab P1–P7, memiliki filter tahun/wilayah/kategori, cross-filter wilayah, chip filter aktif, pencarian Top 10 Pelanggan, tombol **Unduh CSV aman** (proteksi formula injection + UTF-8 BOM), loading overlay, dan notifikasi API offline. |
| 3 | Analysis mengikuti dimensi schema, temuan/rekomendasi, `data-v`, `data-expect`, Catatan Data, Explorer | **Selesai & teruji lintas laptop** | [`analysis.html`](../dashboard/analysis.html) memiliki temuan dan rekomendasi dinamis, `data-v`, `data-expect`, Catatan Data, Explorer, tautan OLAP, loading untuk seluruh 4 grafik, serta tombol retry ketika API offline. Terverifikasi pada laptop pengembang, laptop anggota penguji, dan live `workers.dev`. |
| 4 | Mondrian + JPivot Tomcat, schema, minimal 5 query, tautan dua arah | **Selesai & teruji lintas laptop** | Query ringkasan dan query Analysis PB-01 sampai PB-07 berjalan pada Tomcat (8.5.96 & 9). PB-03 ditambahkan sebagai [`aw_pelanggan.jsp`](../olap/tomcat/WEB-INF/queries/aw_pelanggan.jsp), memakai driver `com.mysql.jdbc.Driver` dan `catalogUri` `/WEB-INF/queries/schema.xml`. |
| 5 | Dari setiap laman, dua laman lain dapat dibuka dengan satu klik | **Selesai** | Navigasi tiga laman tersedia pada Dashboard, Analysis, dan OLAP View. OLAP kini memiliki halaman standalone [`olap-view.html`](../dashboard/olap-view.html), sehingga tidak lagi terasa seperti berpindah ke halaman terpisah tanpa header aplikasi. |
| 6 | Angka Dashboard/Analysis sama dengan OLAP dan SQL per tahun | **Selesai & terverifikasi** | [`query.mdx`](../olap/query.mdx) berisi MDX dan SQL pembanding PB-01 sampai PB-07. Angka konsisten (`$29.358.677,22`, 27.659 pesanan unik, 60.398 baris/unit, 18.484 pelanggan aktif) pada laptop pengembang, laptop penguji ([catatan-uji-coba-anggota.md](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md)), dan endpoint live `workers.dev`. |
| 7 | README lengkap dan tag `v1.0` | **Selesai pada branch `main`** | [`README.md`](../README.md) berisi langkah instalasi end-to-end (PHP, MySQL, Tomcat), telah diperbarui dengan daftar query `aw_pelanggan` dan catatan evaluasi uji anggota, serta password literal telah diganti placeholder aman. |
| 8 | Uji dari nol oleh anggota yang bukan penulis README | **Selesai & bukti dilengkapi** | Sudah dilakukan oleh **Siti Annisa Safitri** pada 20 Desember 2026 dengan **40 screenshot PNG** di [`docs/uji-coba-anggota/`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md), termasuk PB-03, interaksi Dashboard, respons API, dan output pemeriksaan teknis. |

### Kesimpulan checklist

Seluruh 8 item checklist teknis dan uji coba dari nol oleh anggota non-penulis README telah terlaksana dan terdokumentasi. Sistem juga telah berhasil di-deploy secara online melalui satu domain Cloudflare Workers (`workers.dev`) dengan audit keamanan lolos penuh.

## 4. Jalur Dashboard Aktif

Jalankan dari root repository:

```powershell
php -S 127.0.0.1:3333 -t dashboard
```

Buka:

```text
http://127.0.0.1:3333/wireframe-dashboard.html
```

Komponen runtime utama:

| File | Fungsi |
|---|---|
| `dashboard/wireframe-dashboard.html` | Dashboard utama P1–P7, filter global, chart, cross-filter, loading, dan notifikasi offline API |
| `dashboard/analysis.html` | Temuan, rekomendasi, Catatan Data, 4 grafik, dan Explorer pesanan |
| `dashboard/olap-view.html` | Halaman OLAP standalone dengan header fixed, iframe JPivot, status Tomcat, fallback offline, dan panel query |
| `dashboard/assets/app.css` | CSS bersama, header hologram fixed, layout, dan loading overlay Analysis |
| `dashboard/assets/app.js` | API helper, format angka, navigasi, dan generator tautan OLAP |
| `dashboard/assets/config.js` | URL API, Analysis, OLAP, dan pemetaan query `aw_*` |
| `dashboard/assets/olap-queries.js` | Katalog MDX dan SQL pembanding yang ditampilkan pada OLAP View |
| `dashboard/api/api.php` | Backend Dashboard, Analysis, dan Explorer |
| `dashboard/api/config.php` | Kredensial lokal; tidak boleh masuk Git |
| Tomcat `testpage.jsp` | Renderer Mondrian/JPivot dan navigasi query OLAP |
| Tomcat `WEB-INF/queries/aw_*.jsp` | Query MDX yang dijalankan JPivot |

Alur data:

```text
wireframe-dashboard.html ─┐
                          ├─ assets/app.js ─ api/api.php ─ MySQL adventureworks_dw
analysis.html ────────────┘
                          └─ olap-view.html ─ Tomcat/Mondrian/JPivot
                              └─ panel MDX + SQL pembanding
```

## 5. Pembaruan UI dan Perilaku Offline

### 5.1 Header dan navigasi

- Header utama Dashboard, Analysis, dan OLAP View memakai gaya hologram/soft geometric blue.
- Header pada halaman standalone dibuat `position: fixed`, sehingga tetap berada di atas ketika halaman discroll.
- Header di dalam halaman JPivot Tomcat dibuat sticky agar toolbar dan navigasi internal tetap mudah ditemukan.
- Menu Dashboard, Analysis, dan OLAP View dapat dibuka langsung dengan satu klik.
- Query OLAP diberi tombol yang jelas dan aktif sesuai query yang sedang dipilih.

### 5.2 Loading grafik

Loading overlay diterapkan pada:

- tiga grafik utama Dashboard;
- empat grafik Analysis: PB-01 Waktu, PB-02 Produk, PB-04 Wilayah, dan PB-07 Pengiriman;
- iframe JPivot pada OLAP View.

Overlay ditampilkan saat aplikasi menunggu API/Tomcat, lalu disembunyikan setelah data berhasil diterima.

### 5.3 Solusi ketika offline

| Laman | Perilaku ketika service offline |
|---|---|
| Dashboard | Banner notifikasi menjelaskan API offline dan menyediakan aksi retry. Grafik tidak diisi angka palsu. |
| Analysis | Overlay berubah menjadi pesan `API offline`, error ditampilkan, dan tombol `Muat ulang data Analysis` tersedia. |
| OLAP View | Status berubah menjadi Offline setelah timeout koneksi Tomcat dan link `Gunakan Snapshot Offline` ditampilkan. |

Service yang harus hidup bersamaan:

1. PHP server Dashboard/Analysis pada port `3333`.
2. Tomcat 9 Mondrian/JPivot pada port `8080`.
3. MySQL/MariaDB pada port `3306`.

## 6. Query OLAP dan Panel MDX/SQL

OLAP View non-fullscreen sekarang menampilkan katalog query berikut:

| Pilihan | File/runtime | Isi panel |
|---|---|---|
| Ringkasan | `adventureworks` | MDX ringkasan dan SQL agregasi pembanding |
| 1. Waktu (PB-01) | `aw_waktu.jsp` | Tren tahunan, pesanan, unit, sales amount, dan AOV |
| 2. Produk (PB-02) | `aw_produk.jsp` | Kategori produk berdasarkan penjualan dan harga unit |
| 3. Pelanggan (PB-03) | `aw_pelanggan.jsp` | Top 10 pelanggan berdasarkan Sales Amount |
| 4. Wilayah (PB-04) | `aw_wilayah.jsp` | Grup wilayah berdasarkan penjualan |
| 5. Promosi (PB-05) | `aw_promosi.jsp` | Distribusi program promosi |
| 6. Kurs (PB-06) | `aw_kurs.jsp` | Status dan distribusi mata uang/kurs |
| 7. Kirim (PB-07) | `aw_kirim.jsp` | Distribusi metode pengiriman |

Panel query memiliki dua tab:

- **MDX OLAP**: query yang menjadi dasar JPivot/Mondrian.
- **SQL Pembanding**: query SQL pada `query.mdx` yang digunakan untuk rekonsiliasi angka.

Saat pengguna memilih PB, iframe JPivot, judul query, kode MDX, SQL pembanding, dan link fullscreen ikut berubah. Tombol `Salin query` menyalin kode pada tab yang sedang aktif.

## 7. File Dashboard yang Tidak Dipakai Jalur Aktif

File berikut tidak dipakai oleh jalur demo utama, tetapi tidak dihapus karena masih berguna sebagai dokumentasi, snapshot, atau alternatif:

| File/folder | Status | Penjelasan |
|---|---|---|
| `dashboard/index.html` | Jalur alternatif | Snapshot modern yang memakai `dashboard.js`/`dashboard.css`, bukan entry point wireframe aktif. |
| `dashboard/assets/dashboard.js` | Tidak dipakai wireframe aktif | Helper jalur `index.html` dan snapshot. |
| `dashboard/assets/dashboard.css` | Tidak dipakai wireframe aktif | CSS khusus jalur snapshot. |
| `dashboard/assets/data/snapshot.json` | Jalur snapshot | Data fallback/alternatif, bukan sumber live utama. |
| `dashboard/api/dashboard.php` | Backend alternatif | Bukan endpoint utama yang dipakai wireframe aktif. |
| `dashboard/olap-cube-modern.html` | Prototipe alternatif | Tidak menjadi tujuan navigasi OLAP utama. |
| `dashboard/README-dashboard.md` | Dokumentasi alternatif | README root adalah prosedur instalasi resmi. |
| `dashboard/*.png` | Bukti visual/historis | Tidak dipanggil sebagai runtime Dashboard. |
| `dashboard/api/config.example.php` | Template setup | Disalin menjadi `config.php` saat instalasi. |
| `dashboard/api/create_readonly_user.sql` | Script setup | Dijalankan administrator database, bukan dipanggil browser. |
| `dashboard/api/config.php` | Runtime lokal rahasia | Dibutuhkan API lokal, tetapi harus di-ignore dari GitHub. |
| `dashboard/.htaccess` | Khusus Apache | Tidak diperlukan PHP built-in server. |

Rekomendasi: tetapkan [`wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html) sebagai entry point resmi. Jangan menghapus jalur alternatif sebelum seluruh anggota menyetujui pemisahannya dari jalur demo.

## 8. Bukti Runtime, Deployment Online, dan Audit Keamanan

### 8.1 Dashboard, Analysis, dan Fitur Terbaru

- PHP server aktif pada `127.0.0.1:3333` dan terhubung ke `adventureworks_dw` (60.398 baris fakta, 27.659 pesanan unik, `$29.358.677,22`).
- Fitur baru yang diadopsi ke [`wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html):
  - **Unduh CSV aman (`#btn-export-csv`)** sesuai filter aktif dengan sanitasi *spreadsheet formula injection* (`csvCell`) dan UTF-8 BOM.
  - **Chip indikator filter aktif (`#active-filter-chip`)** untuk menampilkan irisan Tahun/Wilayah/Kategori secara transparan.
  - **Pencarian cepat Top 10 Pelanggan Aktif (`#cust-search-live`)** berdasarkan nama atau ID pelanggan.
- Seluruh halaman aktif bebas tautan `localhost:8080` dan mendukung navigasi relatif `/mondrian/testpage.jsp`.

### 8.2 Deployment Online Cloudflare Workers (`workers.dev`) & Audit Keamanan

- **URL publik demo:** `https://kel02-adventurework-datawarehousepenjualanonline.deakuzuma24.workers.dev/`
- **Arsitektur:** [`worker.js`](../worker.js) + [`wrangler.jsonc`](../wrangler.jsonc) menyajikan static assets `dashboard/` sekaligus bertindak sebagai reverse proxy ke 2 Cloudflare Quick Tunnel lokal (`/api/api.php` → PHP `:3333`, `/mondrian/*` → Tomcat `:8080`).
- **Hasil pengujian live endpoint (`workers.dev`):**
  - Dashboard (`/` & `/wireframe-dashboard.html`), `analysis.html`, `olap-view.html` → **HTTP 200**.
  - Seluruh 12 endpoint API (`tahun`, `kpi`, `kpi` terfilter, `tren`, `produk_top`, `kategori`, `wilayah`, `pelanggan_top`, `promosi`, `kurs`, `kirim`, `pesanan`, `analisis`) → **HTTP 200** dengan angka cocok 100% terhadap DW.
  - Mondrian JPivot (`/mondrian/testpage.jsp?query=adventureworks` & `&embed=1`) → **HTTP 200**, cookie `JSESSIONID` (`Path=/mondrian; HttpOnly`) diteruskan dan dipertahankan antar-request.
- **Audit keamanan (lolos penuh):**
  - Strict allowlist `/api/api.php` hanya metode `GET`/`HEAD` (`POST` ditolak **405**).
  - Akses publik ke `/api/create_readonly_user.sql` dan `/api/config.php` diblokir **403**, serta dikecualikan lewat [`dashboard/.assetsignore`](../dashboard/.assetsignore).
  - Saat Quick Tunnel mati (Cloudflare HTTP 530), Worker mengembalikan respons **502** JSON/HTML yang ramah pengguna.
  - Password literal telah dihapus dari file terlacak di GitHub ([`README.md`](../README.md) & [`create_readonly_user.sql`](../dashboard/api/create_readonly_user.sql)) dan diganti placeholder aman.

### 8.3 Mondrian/JPivot

Query yang tersedia dan diuji:

- `adventureworks` — Ringkasan.
- `aw_waktu` — PB-01.
- `aw_produk` — PB-02.
- `aw_pelanggan` — PB-03.
- `aw_wilayah` — PB-04.
- `aw_promosi` — PB-05.
- `aw_kurs` — PB-06.
- `aw_kirim` — PB-07.

PB-03 diuji langsung pada:

```text
http://localhost:8080/mondrian/testpage.jsp?query=aw_pelanggan
```

Hasil uji: HTTP 200, judul PB-03 muncul, menu pelanggan tampil, tabel Top 10 Pelanggan berisi data, dan tidak ditemukan `JasperException`, `SQLException`, atau pesan query tidak ditemukan.

## 9. Hasil Uji Dari Nol oleh Anggota Non-Penulis README

Pengujian dari nol telah dilaksanakan pada laptop terpisah oleh anggota non-penulis README dan didokumentasikan secara rinci pada [`docs/uji-coba-anggota/catatan-uji-coba-anggota.md`](../docs/uji-coba-anggota/catatan-uji-coba-anggota.md).

### Form bukti uji dari nol (Terisi)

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

### Contoh Tangkapan Layar Bukti Uji Anggota (Siti Annisa Safitri)

Berikut cuplikan representatif dari 40 bukti screenshot pengujian dari nol pada laptop anggota non-penulis README:

1. **Dashboard Utama — 4 Kartu KPI & Tren Penjualan Bulanan (P1) terhubung MySQL PDO Live:**  
   ![Bukti Uji Anggota — Dashboard KPI dan Tren Bulanan](../docs/uji-coba-anggota/1_Dashboard/Screenshot%202026-12-20%20132857.png)

2. **Dashboard Bagian Bawah — Product Performance (P2), Cross-Filter Wilayah (P4), Promosi (P5), dan Top 10 Pelanggan Aktif (P3):**  
   ![Bukti Uji Anggota — Produk, Wilayah Cross-Filter, Promosi, dan Top 10 Pelanggan](../docs/uji-coba-anggota/1_Dashboard/Screenshot%202026-12-20%20132926.png)

3. **Laman Analysis — Ringkasan Dinamis (`data-v`) dan 4 Temuan Utama Berbasis Data:**  
   ![Bukti Uji Anggota — Laman Analysis Ringkasan dan Temuan Utama](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135135.png)

4. **Laman Analysis — Penjelajah Pesanan (`sales_order_id` Degenerate Dimension, 27.659 Pesanan):**  
   ![Bukti Uji Anggota — Penjelajah Pesanan Lengkap](../docs/uji-coba-anggota/2_Analysis/Screenshot%202026-12-20%20135332.png)

5. **OLAP View — Tabel Pivot Mondrian JPivot Live (Query Ringkasan & Drill-Down Waktu × Produk):**  
   ![Bukti Uji Anggota — OLAP View JPivot Ringkasan](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135618.png)

6. **OLAP View — Query PB-01 Waktu beserta Panel Kode MDX OLAP & SQL Pembanding:**  
   ![Bukti Uji Anggota — OLAP View PB-01 dan Panel Query MDX/SQL](../docs/uji-coba-anggota/3_jpivot/Screenshot%202026-12-20%20135732.png)

### Pelengkapan verifikasi dokumentasi

1. Versi Git (`2.49.0.windows.1`) dan spesifikasi OS (Windows 11 Home Single Language, 64-bit) sudah dicatat.
2. `aw_pelanggan` (PB-03) sudah diuji pada JPivot bersama tujuh query lainnya; hasilnya ditampilkan di screenshot.
3. Semua 40 screenshot sudah memiliki caption. Hasil `php -l`, kedua `node --check`, dan `git diff --check` dicatat; interaksi filter, cross-filter, pencarian `SO75123`, navigasi, SQL Pembanding, dan Unduh CSV sudah diuji.
4. Respons mentah API `q=tahun` disimpan sebagai screenshot; respons `q=kpi` dan penolakan `DELETE` oleh akun baca-saja dicatat pada catatan pengujian.

## 10. Kesimpulan Pekan 15

Seluruh komponen utama proyek — Backend PHP read-only, Dashboard aktif (beserta fitur ekspor CSV aman & pencarian pelanggan), Analysis, OLAP View dengan Mondrian/JPivot & panel MDX/SQL, deployment online via Cloudflare Workers (`workers.dev`), audit keamanan, serta uji coba dari nol oleh anggota non-penulis README (Siti Annisa Safitri, 40 screenshot) — telah selesai dan terverifikasi.

Status akhir: **Siap untuk presentasi, demonstrasi live, dan pengumpulan final UAS.**
