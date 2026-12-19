# Laporan Steering Review Pekan 15 — Audit Akhir dan Pemetaan Jalur Dashboard

## 1. Identitas

| Komponen | Keterangan |
|---|---|
| Proyek | AdventureWorks Online Sales Data Warehouse |
| Database DW | `adventureworks_dw` |
| Dashboard aktif | `dashboard/wireframe-dashboard.html` |
| Analysis aktif | `dashboard/analysis.html` |
| OLAP aktif | Mondrian + JPivot pada Tomcat 9 |
| Branch | `main` |
| Commit source yang diaudit | `e6c4429` |
| Tag rilis | `v1.0` |
| Status dokumen | Audit akhir Pekan 15 |

---

## 2. Tujuan Audit

Audit ini memeriksa apakah deliverable Pekan 14 tersedia di source code dan dapat dijalankan, bukan hanya tercantum di laporan. Pemeriksaan mencakup backend, Dashboard, Analysis, Mondrian/JPivot, bukti angka, README, tag rilis, uji dari nol, dan file Dashboard yang benar-benar dipakai.

---

## 3. Status 8 Checklist Pekan 14

| No. | Checklist | Status | Hasil audit |
|:---:|---|:---:|---|
| 1 | Backend API, query berparameter, user baca-saja, `config.php` di-ignore, endpoint Analysis dan Explorer | **Selesai** | [`api.php`](../dashboard/api/api.php) memakai PDO prepared statement dan whitelist endpoint. [`create_readonly_user.sql`](../dashboard/api/create_readonly_user.sql) memberi hak `SELECT`. Endpoint `analisis` dan `pesanan` tersedia. |
| 2 | Dashboard sesuai wireframe, minimal 5 pertanyaan bisnis, label nomor, filter global, cross-filter | **Selesai** | [`wireframe-dashboard.html`](../dashboard/wireframe-dashboard.html) memiliki P1–P7, filter tahun/wilayah/kategori, dan cross-filter wilayah. |
| 3 | Analysis mengikuti dimensi schema, minimal 3 temuan/rekomendasi, `data-v`, `data-expect`, Catatan Data, Explorer | **Sebagian besar selesai** | [`analysis.html`](../dashboard/analysis.html) memiliki 5 temuan, 4 rekomendasi, Catatan Data, Explorer, 117 `data-v`, 16 `data-expect`, dan tautan OLAP. Perlu uji manual ulang pada laptop anggota lain. |
| 4 | Mondrian + JPivot Tomcat 9, schema, minimal 5 query, tautan dua arah | **Selesai pada runtime lokal** | Query utama dan enam query Analysis telah diuji HTTP 200 tanpa error JPivot. Deployment tetap perlu diuji ulang pada laptop anggota lain. |
| 5 | Dari setiap laman, dua laman lain dapat dibuka satu klik | **Selesai** | Navigasi memakai [`assets/config.js`](../dashboard/assets/config.js), [`assets/app.js`](../dashboard/assets/app.js), dan tautan pada `testpage.jsp`. |
| 6 | Angka Dashboard/Analysis sama dengan OLAP dan SQL per tahun | **Sebagian besar selesai** | MDX, SQL pembanding, dan screenshot tersedia. Runtime lokal sudah diuji; bukti uji ulang dari anggota lain belum ada. |
| 7 | README lengkap dan tag `v1.0` | **Selesai pada branch `main`** | [`README.md`](../README.md) sudah berisi instalasi end-to-end dan tag `v1.0` tersedia di GitHub. Pembaruan README Pekan 15 berada setelah tag tersebut. |
| 8 | Uji dari nol oleh anggota yang bukan penulis README | **Belum terbukti** | Belum ada catatan dan screenshot uji instalasi dari komputer anggota lain. |

### Kesimpulan status

Implementasi teknis utama sudah selesai dan berjalan pada environment lokal yang dikonfigurasi. **Pekerjaan wajib yang belum memiliki bukti adalah uji instalasi dari nol oleh anggota yang bukan penulis README.** Bukti rekonsiliasi juga sebaiknya direkam ulang untuk video Pekan 15.

---

## 4. Jalur Dashboard Aktif

Jalankan dari root repository:

```powershell
php -S 127.0.0.1:3333 -t dashboard
```

Buka:

```text
http://127.0.0.1:3333/wireframe-dashboard.html
```

Komponen yang dipakai oleh jalur aktif:

| File | Fungsi |
|---|---|
| `dashboard/wireframe-dashboard.html` | Dashboard utama P1–P7 |
| `dashboard/analysis.html` | Temuan, rekomendasi, Catatan Data, dan Explorer |
| `dashboard/assets/app.css` | CSS Dashboard wireframe dan Analysis |
| `dashboard/assets/app.js` | API helper, format angka, navigasi, tautan OLAP |
| `dashboard/assets/config.js` | URL API, Analysis, dan Mondrian |
| `dashboard/api/api.php` | Backend Dashboard/Analysis/Explorer |
| `dashboard/api/config.php` | Kredensial lokal, tidak di-commit |
| Tomcat `testpage.jsp` | OLAP Mondrian/JPivot |

Alur data:

```text
wireframe-dashboard.html ─┐
                          ├─ assets/app.js ─ api/api.php ─ MySQL adventureworks_dw
analysis.html ────────────┘
                          └─ tautan OLAP ─ Tomcat/Mondrian/JPivot
```

---

## 5. File Dashboard yang Tidak Dipakai oleh Jalur Aktif

File berikut tidak otomatis dihapus karena beberapa masih berguna sebagai dokumentasi, fallback, atau rancangan alternatif.

| File/folder | Status | Penjelasan |
|---|---|---|
| `dashboard/index.html` | Jalur alternatif | Dashboard snapshot modern yang memakai `dashboard.js` dan `dashboard.css`, bukan jalur wireframe aktif. |
| `dashboard/assets/dashboard.js` | Tidak dipakai wireframe aktif | Hanya dipakai oleh `index.html`; mengarah ke `assets/data/snapshot.json` dan `api/dashboard.php`. |
| `dashboard/assets/dashboard.css` | Tidak dipakai wireframe aktif | CSS khusus `index.html`. |
| `dashboard/assets/data/snapshot.json` | Tidak ditemukan saat audit | Direferensikan oleh jalur snapshot, tetapi tidak dibutuhkan wireframe aktif. |
| `dashboard/api/dashboard.php` | Tidak ditemukan saat audit | Referensi backend alternatif dari `dashboard.js`, bukan API aktif. |
| `dashboard/olap-cube-modern.html` | Halaman alternatif | Prototipe OLAP modern dengan fallback snapshot; tidak menjadi tujuan navigasi utama aktif. |
| `dashboard/README-dashboard.md` | Dokumentasi alternatif | Menjelaskan aplikasi snapshot `index.html`; prosedur terbaru ada di README root. |
| `dashboard/*.png` | Bukti visual/historis | Screenshot dan wireframe, bukan file runtime. Tetap dipertahankan untuk bukti laporan. |
| `dashboard/api/config.example.php` | Template setup | Disalin menjadi `config.php` saat instalasi; tidak dipanggil browser. |
| `dashboard/api/create_readonly_user.sql` | Script setup | Dijalankan administrator database saat instalasi, bukan runtime Dashboard. |
| `dashboard/api/config.php` | Runtime lokal rahasia | Dipakai API lokal, tetapi tidak boleh masuk GitHub. |
| `dashboard/.htaccess` | Khusus Apache | Tidak diperlukan saat memakai PHP built-in server port `3333`. |
| `dashboard/.gitkeep` | Tidak berpengaruh runtime | Penanda folder Git. |

### Rekomendasi

Tetapkan `wireframe-dashboard.html` sebagai entry point resmi. Jangan menghapus file alternatif sebelum persetujuan seluruh anggota; cukup beri keterangan bahwa `index.html` adalah snapshot alternatif dan tidak dipakai untuk demo utama.

---

## 6. Bukti Runtime yang Sudah Diuji

### Dashboard/API

- PHP syntax check pada [`dashboard/api/api.php`](../dashboard/api/api.php): **lulus**.
- Endpoint `tahun`, `kpi`, `tren`, `produk_top`, `kategori`, `wilayah`, `pelanggan_top`, `promosi`, `kurs`, `kirim`, `analisis`, dan `pesanan`: **HTTP 200 pada environment lokal**.
- Query menggunakan user read-only dan prepared statement.

### Mondrian/JPivot

Query yang diuji pada Tomcat lokal:

- `adventureworks`
- `aw_waktu`
- `aw_produk`
- `aw_wilayah`
- `aw_promosi`
- `aw_kurs`
- `aw_kirim`

Hasil: **HTTP 200 dan tidak muncul `JPivot had an error`** setelah driver, schema, dan deployment diperbaiki.

---

## 7. Pekerjaan yang Masih Harus Dilakukan

1. Pilih anggota yang tidak menulis README.
2. Minta anggota tersebut melakukan clone repository dan mengikuti [`README.md`](../README.md) tanpa bantuan langkah tambahan.
3. Catat versi Git, XAMPP, PHP, Java, MySQL/MariaDB, dan Tomcat.
4. Simpan screenshot Dashboard, Analysis, ketujuh URL JPivot, dan hasil API.
5. Catat setiap langkah README yang masih membingungkan.
6. Gunakan hasil uji tersebut untuk video paparan Pekan 15.

### Form bukti uji dari nol

| Item | Hasil |
|---|---|
| Nama penguji | Isi nama anggota |
| Tanggal uji | Isi tanggal |
| Komputer/OS | Isi spesifikasi |
| XAMPP/PHP/Java/Tomcat | Isi versi |
| Import database | Lulus / Gagal |
| API Dashboard | Lulus / Gagal |
| Dashboard aktif | Lulus / Gagal |
| Analysis | Lulus / Gagal |
| Tujuh query JPivot | Lulus / Gagal |
| Screenshot tersimpan | Ya / Tidak |
| Catatan perbaikan README | Isi jika ada |

---

## 8. Kesimpulan Pekan 15

Dashboard, Analysis, backend PHP, navigasi, dan integrasi Mondrian/JPivot telah tersedia serta diuji pada environment pengembang. File alternatif snapshot sudah dipetakan agar tidak tertukar dengan jalur Dashboard aktif.

Status akhir: **siap untuk uji pengguna dari nol dan pembuatan video**, dengan catatan bukti pengujian oleh anggota non-penulis README masih harus dilengkapi.
