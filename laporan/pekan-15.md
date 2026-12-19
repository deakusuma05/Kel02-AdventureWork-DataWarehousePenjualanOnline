# Laporan Steering Review Pekan 15 — Audit Akhir dan Pembaruan Implementasi

## 1. Identitas Proyek

| Komponen | Keterangan |
|---|---|
| Proyek | AdventureWorks Online Sales Data Warehouse |
| Database DW | `adventureworks_dw` |
| Dashboard aktif | `dashboard/wireframe-dashboard.html` |
| Analysis aktif | `dashboard/analysis.html` |
| OLAP aktif | `dashboard/olap-view.html` dengan Mondrian + JPivot pada Tomcat 9 |
| Branch | `main` |
| Commit source terbaru yang diaudit | `bc6e044` |
| Tag rilis | `v1.0` |
| Status dokumen | Audit akhir Pekan 15, diperbarui setelah implementasi OLAP query panel |

## 2. Tujuan Audit

Audit ini memeriksa implementasi deliverable Pekan 14 dan pembaruan Pekan 15 pada source code serta runtime lokal. Pemeriksaan meliputi backend, Dashboard, Analysis, Mondrian/JPivot, bukti angka, README, tag rilis, uji dari nol, navigasi, loading state, dan pemetaan file yang digunakan.

## 3. Status Checklist Pekan 14

| No. | Checklist | Status | Hasil audit terbaru |
|:---:|---|:---:|---|
| 1 | Backend API, query berparameter, user baca-saja, `config.php` di-ignore, endpoint Analysis dan Explorer | **Selesai** | [`api.php`](../dashboard/api/api.php) memakai PDO dan endpoint terkontrol. Endpoint `analisis` dan `pesanan` tersedia. [`create_readonly_user.sql`](../dashboard/api/create_readonly_user.sql) menyediakan user dengan hak baca. |
| 2 | Dashboard sesuai wireframe, minimal 5 pertanyaan bisnis, label nomor, filter global, cross-filter | **Selesai** | [`wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html) menjawab P1–P7, memiliki filter tahun/wilayah/kategori, cross-filter wilayah, loading overlay, dan notifikasi API offline. |
| 3 | Analysis mengikuti dimensi schema, temuan/rekomendasi, `data-v`, `data-expect`, Catatan Data, Explorer | **Selesai pada runtime lokal** | [`analysis.html`](../dashboard/analysis.html) memiliki temuan dan rekomendasi dinamis, `data-v`, `data-expect`, Catatan Data, Explorer, tautan OLAP, loading untuk seluruh 4 grafik, serta tombol retry ketika API offline. Uji anggota lain tetap diperlukan sebagai bukti uji dari nol. |
| 4 | Mondrian + JPivot Tomcat 9, schema, minimal 5 query, tautan dua arah | **Selesai pada runtime lokal** | Query ringkasan dan query Analysis PB-01 sampai PB-07 berjalan pada Tomcat. PB-03 ditambahkan sebagai [`aw_pelanggan.jsp`](../olap/tomcat/WEB-INF/queries/aw_pelanggan.jsp), memakai driver `com.mysql.jdbc.Driver` dan `catalogUri` `/WEB-INF/queries/schema.xml`. |
| 5 | Dari setiap laman, dua laman lain dapat dibuka dengan satu klik | **Selesai** | Navigasi tiga laman tersedia pada Dashboard, Analysis, dan OLAP View. OLAP kini memiliki halaman standalone [`olap-view.html`](../dashboard/olap-view.html), sehingga tidak lagi terasa seperti berpindah ke halaman terpisah tanpa header aplikasi. |
| 6 | Angka Dashboard/Analysis sama dengan OLAP dan SQL per tahun | **Selesai pada runtime lokal; bukti eksternal belum ada** | [`query.mdx`](../olap/query.mdx) berisi MDX dan SQL pembanding PB-01 sampai PB-07. OLAP View sekarang menampilkan panel query MDX dan SQL pembanding yang dapat dipilih per PB serta disalin. |
| 7 | README lengkap dan tag `v1.0` | **Selesai pada branch `main`** | [`README.md`](../README.md) berisi langkah instalasi end-to-end, termasuk PHP, MySQL, dan Tomcat. Tag `v1.0` tetap tersedia; pembaruan setelah tag dicatat pada commit berikutnya. |
| 8 | Uji dari nol oleh anggota yang bukan penulis README | **Belum terbukti** | Belum tersedia catatan, screenshot, dan identitas anggota non-penulis yang menjalankan instalasi dari nol. Ini adalah pekerjaan wajib terakhir sebelum pengumpulan. |

### Kesimpulan checklist

Implementasi teknis utama sudah selesai dan berjalan pada environment lokal. Satu kekurangan yang masih terbuka adalah **bukti uji instalasi dari nol oleh anggota yang bukan penulis README**. Bukti tersebut harus direkam untuk validasi README dan video paparan Pekan 15.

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

## 8. Bukti Runtime yang Sudah Diuji

### Dashboard dan Analysis

- PHP server aktif pada `127.0.0.1:3333`.
- Endpoint API utama merespons HTTP 200 pada environment lokal.
- Analysis berhasil mengisi narasi dinamis, tabel, Explorer, dan empat grafik.
- Overlay loading hilang setelah respons API diterima.
- Tombol retry tersedia ketika API gagal.
- Header navigasi teruji tetap berada di posisi atas saat halaman discroll.

### Mondrian/JPivot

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

## 9. Pekerjaan yang Masih Harus Dilakukan

1. Pilih satu anggota yang bukan penulis README.
2. Minta anggota tersebut clone repository dan mengikuti [`README.md`](../README.md) tanpa instruksi tambahan.
3. Catat versi Git, XAMPP, PHP, Java, MySQL/MariaDB, dan Tomcat.
4. Simpan screenshot Dashboard, Analysis, OLAP View, panel MDX/SQL, ketujuh query JPivot, dan hasil API.
5. Catat langkah README yang masih membingungkan.
6. Gunakan rekaman tersebut untuk video paparan Pekan 15.

### Form bukti uji dari nol

| Item | Hasil |
|---|---|
| Nama penguji | Isi nama anggota non-penulis README |
| Tanggal uji | Isi tanggal |
| Komputer/OS | Isi spesifikasi |
| XAMPP/PHP/Java/Tomcat | Isi versi |
| Import database | Lulus / Gagal |
| API Dashboard | Lulus / Gagal |
| Dashboard aktif | Lulus / Gagal |
| Analysis | Lulus / Gagal |
| OLAP View dan panel MDX/SQL | Lulus / Gagal |
| Tujuh query JPivot | Lulus / Gagal |
| Screenshot tersimpan | Ya / Tidak |
| Catatan perbaikan README | Isi jika ada |

## 10. Kesimpulan Pekan 15

Dashboard, Analysis, backend PHP, navigasi tiga laman, loading/offline state, Mondrian/JPivot, PB-03, serta panel MDX dan SQL pembanding telah tersedia dan diuji pada environment pengembang lokal. File alternatif snapshot juga sudah dipetakan agar tidak tertukar dengan jalur Dashboard aktif.

Status akhir: **siap untuk uji pengguna dari nol dan pembuatan video**, dengan satu catatan: bukti pengujian oleh anggota non-penulis README masih harus dilengkapi.
