# Catatan Uji Coba Anggota (Non-Penulis README)

## 1. Informasi Lingkungan Pengujian

* **Nama Penguji:** Siti Annisa Safitri
* **Tanggal Pengujian:** 20 Desember 2026
* **Versi XAMPP Control Panel:** v3.3.0 (sesuai informasi penguji)
* **Versi PHP:** 8.0.30
* **Versi Java pada PATH:** OpenJDK 25.0.1 LTS
* **Java yang digunakan Tomcat:** Eclipse Temurin JDK 11.0.32.101
* **Versi Tomcat:** Apache Tomcat 8.5.96
* **Versi MariaDB:** 10.4.32
* **Versi Git:** 2.49.0.windows.1
* **Sistem operasi:** Windows 11 Home Single Language (10.0.26300, 64-bit)
* **Path XAMPP:** `C:\xampp4\`
* **Path Tomcat / nilai `$tomcat`:** `C:\xampp4\tomcat`

## 2. Checklist Konfigurasi Laptop Anggota

- [x] Dashboard dan Mondrian memakai database lokal `adventureworks_dw_clean`, yang berisi 60.398 baris fakta.
- [x] Driver JDBC MySQL Connector/J 8.0.33 tersedia di `C:\xampp4\tomcat\webapps\mondrian\WEB-INF\lib\mysql-connector-j-8.0.33.jar`.
- [x] File query OLAP dan schema sudah di-deploy ke `C:\xampp4\tomcat\webapps\mondrian`.
- [x] Nilai `$tomcat` pada langkah deployment disesuaikan ke `C:\xampp4\tomcat`.
- [x] `dashboard/api/config.php` dikonfigurasi lokal dengan akun baca-saja dan diabaikan Git.
- [x] Koneksi JDBC Mondrian diarahkan ke `adventureworks_dw_clean`.

> **Catatan nama database:** `adventureworks_dw` kosong pada laptop ini. Database berisi data yang diuji adalah `adventureworks_dw_clean`; jumlah fakta 60.398 dan pesanan unik 27.659. Label `DW: adventureworks_dw` dan `Tomcat 9` yang terlihat di halaman/screenshot OLAP adalah teks statis, bukan deteksi konfigurasi runtime. API dan file query Mondrian yang diuji mengarah ke `adventureworks_dw_clean`, dan Tomcat yang berjalan adalah 8.5.96.

## 3. Bukti Screenshot

Screenshot sudah tersedia dan dikelompokkan di folder berikut:

1. **Dashboard:** [1_Dashboard/](./1_Dashboard/) — 10 file PNG.
2. **Analysis:** [2_Analysis/](./2_Analysis/) — 9 file PNG.
3. **JPivot / OLAP View:** [3_jpivot/](./3_jpivot/) — 6 file PNG.

Total terdapat 25 screenshot PNG. Screenshot JPivot menjadi bukti tampilan OLAP; hasil pengujian tujuh query dicatat pada bagian evaluasi di bawah.

| Folder | Nama file | Isi tangkapan layar |
|---|---|---|
| Dashboard | `Screenshot 2026-12-20 132857.png` | Tampilan awal Dashboard: filter, KPI, dan tren penjualan bulanan. |
| Dashboard | `Screenshot 2026-12-20 132911.png` | Dialog detail SQL untuk pertanyaan tren bulanan (P1). |
| Dashboard | `Screenshot 2026-12-20 132926.png` | Panel produk, wilayah, promosi, dan bagian awal tabel pelanggan. |
| Dashboard | `Screenshot 2026-12-20 132934.png` | Tabel Top 10 pelanggan pada Dashboard. |
| Dashboard | `Screenshot 2026-12-20 133206.png` | Bagian Shipping & Currency Quality. |
| Dashboard | `Screenshot 2026-12-20 133224.png` | Distribusi metode kirim dan ringkasan kualitas kurs. |
| Dashboard | `Screenshot 2026-12-20 133232.png` | Dialog detail SQL untuk kualitas kurs/mata uang (P6). |
| Dashboard | `Screenshot 2026-12-20 133245.png` | Dialog detail SQL untuk metode pengiriman (P7). |
| Dashboard | `Screenshot 2026-12-20 134725.png` | Bagian atas dokumentasi SQL & API Specification. |
| Dashboard | `Screenshot 2026-12-20 134732.png` | Lanjutan daftar spesifikasi query SQL/API. |
| Analysis | `Screenshot 2026-12-20 135135.png` | Ringkasan Analysis dan temuan utama. |
| Analysis | `Screenshot 2026-12-20 135150.png` | Analisis tren waktu dan grafik bulanan (PB-01). |
| Analysis | `Screenshot 2026-12-20 135201.png` | Grafik serta tabel rincian produk (PB-02). |
| Analysis | `Screenshot 2026-12-20 135209.png` | Lanjutan tabel produk dan awal bagian wilayah/pelanggan. |
| Analysis | `Screenshot 2026-12-20 135221.png` | Grafik dan tabel analisis wilayah/pelanggan (PB-03/PB-04). |
| Analysis | `Screenshot 2026-12-20 135243.png` | Bagian promosi, kurs, dan pengiriman. |
| Analysis | `Screenshot 2026-12-20 135255.png` | Rincian kualitas kurs dan distribusi metode kirim. |
| Analysis | `Screenshot 2026-12-20 135306.png` | Catatan kualitas data dan rekomendasi. |
| Analysis | `Screenshot 2026-12-20 135332.png` | Tabel Penjelajah Pesanan. |
| JPivot | `Screenshot 2026-12-20 135618.png` | Tampilan live JPivot, toolbar, dan tabel pivot ringkasan. |
| JPivot | `Screenshot 2026-12-20 135629.png` | Bagian bawah pivot dan panel query Waktu (PB-01). |
| JPivot | `Screenshot 2026-12-20 135644.png` | Hasil pivot per tahun dan status filter slicer. |
| JPivot | `Screenshot 2026-12-20 135732.png` | Pivot serta panel MDX OLAP untuk Waktu (PB-01). |
| JPivot | `Screenshot 2026-12-20 135818.png` | Tampilan tabel pivot live pada level tahun dan produk. |
| JPivot | `Screenshot 2026-12-20 135828.png` | Tabel pivot dan panel query yang sedang dipilih. |

> Caption di atas menjelaskan isi gambar yang tersedia, bukan bukti bahwa setiap interaksi atau setiap query PB-01 s.d. PB-07 tertangkap. Khususnya, tidak ada screenshot JPivot yang menunjukkan `aw_pelanggan` sedang dipilih.

## 4. Evaluasi & Kendala Selama Mengikuti README

* Validasi ulang Dashboard dan Analysis berhasil: endpoint KPI dan Analysis merespons HTTP 200 dengan JSON valid. Data yang dikembalikan menunjukkan 60.398 baris fakta dan 27.659 pesanan unik. Halaman Dashboard berhasil dibuka melalui `http://127.0.0.1:3333/wireframe-dashboard.html` setelah menjalankan:

  ```powershell
  php -S 127.0.0.1:3333 -t dashboard
  ```

  Analysis berhasil dibuka melalui `http://127.0.0.1:3333/analysis.html` dan data tampil tanpa error.

* Validasi ulang tujuh query JPivot berikut berhasil. Semuanya menghasilkan HTTP 200, HTML lengkap, dan tidak menampilkan error JSP/JDBC:
  `adventureworks`, `aw_waktu`, `aw_produk`, `aw_wilayah`, `aw_promosi`, `aw_kurs`, dan `aw_kirim`.

* `aw_pelanggan` tersedia sebagai file query di repository, tetapi tidak termasuk dalam tujuh query yang tercatat berhasil di atas. Saat catatan ini diperbarui, endpoint JPivot lokal tidak aktif sehingga query tersebut belum dapat diverifikasi; hasilnya tidak diklaim berhasil.

* Pemeriksaan sintaks saat pembaruan catatan berhasil:

  | Perintah | Hasil |
  |---|---|
  | `php -l dashboard/api/api.php` | `No syntax errors detected in dashboard/api/api.php` |
  | `node --check dashboard/assets/app.js` | Lulus (exit code 0; tanpa output) |
  | `node --check dashboard/assets/dashboard.js` | Lulus (exit code 0; tanpa output) |
  | `git diff --check` | Lulus (exit code 0; tanpa output) |

* Bukti API saat pemeriksaan ulang: `q=kpi` dan `q=tahun` masing-masing HTTP 200 dengan `Content-Type: application/json`. Respons ringkas yang diamati:

  `GET /api/api.php?q=kpi`

  ```json
  {"sekarang":{"nilai_penjualan":29358677.2207,"jumlah_unit":60398,"jumlah_pesanan":27659,"pelanggan_aktif":18484,"estimasi_diskon":48530.236564,"aov":1061.45114504139773,"rata_harga_unit":486.08691050531473}}
  ```

  `GET /api/api.php?q=tahun`

  ```json
  [2011,2012,2013,2014]
  ```

  Endpoint `q=analisis` dan `q=pesanan` juga merespons HTTP 200 saat diperiksa ulang.

* Verifikasi hak baca-saja dilakukan menggunakan `DELETE FROM fact_online_sales WHERE 1=0` (predikat selalu salah, sehingga tidak dapat menghapus baris). MariaDB menolak perintah dengan kode 1142 (`DELETE command denied`); tidak ada data yang berubah.

* Interaksi yang berhasil diperiksa ulang di browser: filter tahun dan kategori menerima pilihan lalu dapat di-reset; navigasi satu klik antar-Dashboard, Analysis, dan OLAP View berfungsi; tab `SQL Pembanding` menampilkan query SQL; pencarian Penjelajah Pesanan untuk `SO75123` mengembalikan satu pesanan.

* Interaksi yang belum dapat diklaim lulus: cross-filter klik batang wilayah tidak berhasil diverifikasi karena chart wilayah tidak tersedia pada sesi browser pemeriksaan ulang; tombol `↓ Ekspor CSV` pada Snapshot Offline terlihat dan diklik, tetapi browser pemeriksaan tidak melaporkan event unduhan. Ulangi kedua pemeriksaan tersebut secara manual dan simpan screenshot terminal/browser bila dibutuhkan sebagai bukti.

* Pada percobaan awal, Dashboard yang dibuka melalui `file://` tidak dapat mengambil data API. Menjalankan PHP server lokal dan membuka halaman melalui `127.0.0.1:3333` menyelesaikan masalah tersebut.

* JPivot pada awalnya menampilkan error karena file query belum di-deploy dan driver JDBC belum tersedia. File OLAP dan Connector/J kemudian dipasang secara lokal, lalu Tomcat dijalankan ulang. JPivot berhasil setelah konfigurasi JDBC diarahkan ke `adventureworks_dw_clean`.

* Petunjuk path Tomcat perlu disesuaikan dari default `C:\xampp\tomcat` menjadi `C:\xampp4\tomcat`. Tomcat lokal yang diuji adalah versi 8.5.96, bukan Tomcat 9; tujuh query tetap berhasil pada instalasi ini.

* Petunjuk database perlu disesuaikan untuk laptop ini: `adventureworks_dw` kosong, sedangkan data yang digunakan berada di `adventureworks_dw_clean`. Label database dan versi Tomcat pada halaman OLAP bersifat statis dan tidak mencerminkan konfigurasi aktual; periksa konfigurasi JDBC dan versi server bila ingin memastikan lingkungan yang digunakan.

* **Catatan khusus laptop penguji:** tabel izin MariaDB lokal `mysql.db` sempat korup dan diperbaiki. Tiga entri izin yang rusak terhapus dan tidak dapat dipulihkan dari backup. Data penjualan tidak berubah dan kejadian ini hanya memengaruhi XAMPP lokal penguji, bukan komputer anggota lain. Backup lokal tersimpan di `C:\xampp4\mysql\backup\mysql-db-pre-repair-20261219-210808`.
