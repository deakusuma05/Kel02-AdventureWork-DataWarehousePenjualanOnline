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

## 4. Evaluasi & Kendala Selama Mengikuti README

* Validasi ulang Dashboard dan Analysis berhasil: endpoint KPI dan Analysis merespons HTTP 200 dengan JSON valid. Data yang dikembalikan menunjukkan 60.398 baris fakta dan 27.659 pesanan unik. Halaman Dashboard berhasil dibuka melalui `http://127.0.0.1:3333/wireframe-dashboard.html` setelah menjalankan:

  ```powershell
  php -S 127.0.0.1:3333 -t dashboard
  ```

  Analysis berhasil dibuka melalui `http://127.0.0.1:3333/analysis.html` dan data tampil tanpa error.

* Validasi ulang tujuh query JPivot berikut berhasil. Semuanya menghasilkan HTTP 200, HTML lengkap, dan tidak menampilkan error JSP/JDBC:
  `adventureworks`, `aw_waktu`, `aw_produk`, `aw_wilayah`, `aw_promosi`, `aw_kurs`, dan `aw_kirim`.

* Pada percobaan awal, Dashboard yang dibuka melalui `file://` tidak dapat mengambil data API. Menjalankan PHP server lokal dan membuka halaman melalui `127.0.0.1:3333` menyelesaikan masalah tersebut.

* JPivot pada awalnya menampilkan error karena file query belum di-deploy dan driver JDBC belum tersedia. File OLAP dan Connector/J kemudian dipasang secara lokal, lalu Tomcat dijalankan ulang. JPivot berhasil setelah konfigurasi JDBC diarahkan ke `adventureworks_dw_clean`.

* Petunjuk path Tomcat perlu disesuaikan dari default `C:\xampp\tomcat` menjadi `C:\xampp4\tomcat`. Tomcat lokal yang diuji adalah versi 8.5.96, bukan Tomcat 9; tujuh query tetap berhasil pada instalasi ini.

* Petunjuk database perlu disesuaikan untuk laptop ini: `adventureworks_dw` kosong, sedangkan data yang digunakan berada di `adventureworks_dw_clean`. Label database dan versi Tomcat pada halaman OLAP bersifat statis dan tidak mencerminkan konfigurasi aktual; periksa konfigurasi JDBC dan versi server bila ingin memastikan lingkungan yang digunakan.

* **Catatan khusus laptop penguji:** tabel izin MariaDB lokal `mysql.db` sempat korup dan diperbaiki. Tiga entri izin yang rusak terhapus dan tidak dapat dipulihkan dari backup. Data penjualan tidak berubah dan kejadian ini hanya memengaruhi XAMPP lokal penguji, bukan komputer anggota lain. Backup lokal tersimpan di `C:\xampp4\mysql\backup\mysql-db-pre-repair-20261219-210808`.
