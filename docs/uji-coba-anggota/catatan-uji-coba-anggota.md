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

> **Catatan nama database:** `adventureworks_dw` kosong pada laptop ini. Database berisi data yang diuji adalah `adventureworks_dw_clean`; jumlah fakta 60.398 dan pesanan unik 27.659.

## 3. Bukti Screenshot

Tambahkan screenshot di folder ini setelah pengambilan:

1. **Dashboard:** `1_dashboard.png` — belum ditambahkan.
2. **Analysis:** `2_analysis.png` — belum ditambahkan.
3. **JPivot / OLAP View:** `3_jpivot.png` — belum ditambahkan.

Screenshot biasa menggunakan Snipping Tool (`Win+Shift+S`) sudah cukup. Pastikan nama halaman/URL dan hasilnya terlihat:

* Dashboard: judul halaman, status MySQL Live, KPI, dan grafik utama.
* Analysis: judul halaman, ringkasan, serta angka analisis yang sudah termuat.
* JPivot: badge Mondrian Live, toolbar JPivot, dan tabel pivot beserta angkanya.

Jika isi halaman terlalu panjang untuk satu gambar, tambahkan screenshot detail dengan nama tambahan, misalnya `2_analysis_detail.png`. Untuk membuktikan setiap query JPivot secara terpisah, simpan gambar tambahan dengan nama query, misalnya `3_jpivot_aw_produk.png`.

## 4. Evaluasi & Kendala Selama Mengikuti README

* Dashboard berhasil dibuka melalui `http://127.0.0.1:3333/wireframe-dashboard.html` setelah menjalankan:

  ```powershell
  php -S 127.0.0.1:3333 -t dashboard
  ```

  API KPI merespons HTTP 200. Dashboard menampilkan 60.398 baris fakta dan 27.659 pesanan unik.

* Analysis berhasil dibuka melalui `http://127.0.0.1:3333/analysis.html`. API Analysis merespons HTTP 200 dan data tampil tanpa error.

* Tujuh query JPivot berikut telah diuji. Semuanya menghasilkan HTTP 200, HTML lengkap, dan tidak menampilkan error JSP/JDBC:
  `adventureworks`, `aw_waktu`, `aw_produk`, `aw_wilayah`, `aw_promosi`, `aw_kurs`, dan `aw_kirim`.

* Pada percobaan awal, Dashboard yang dibuka melalui `file://` tidak dapat mengambil data API. Menjalankan PHP server lokal dan membuka halaman melalui `127.0.0.1:3333` menyelesaikan masalah tersebut.

* JPivot pada awalnya menampilkan error karena file query belum di-deploy dan driver JDBC belum tersedia. File OLAP dan Connector/J kemudian dipasang secara lokal, lalu Tomcat dijalankan ulang. JPivot berhasil setelah konfigurasi JDBC diarahkan ke `adventureworks_dw_clean`.

* Petunjuk path Tomcat perlu disesuaikan dari default `C:\xampp\tomcat` menjadi `C:\xampp4\tomcat`. Tomcat lokal yang diuji adalah versi 8.5.96, bukan Tomcat 9; tujuh query tetap berhasil pada instalasi ini.

* Petunjuk database perlu disesuaikan untuk laptop ini: `adventureworks_dw` kosong, sedangkan data yang digunakan berada di `adventureworks_dw_clean`.

* **Catatan khusus laptop penguji:** tabel izin MariaDB lokal `mysql.db` sempat korup dan diperbaiki. Tiga entri izin yang rusak terhapus dan tidak dapat dipulihkan dari backup. Data penjualan tidak berubah dan kejadian ini hanya memengaruhi XAMPP lokal penguji, bukan komputer anggota lain. Backup lokal tersimpan di `C:\xampp4\mysql\backup\mysql-db-pre-repair-20261219-210808`.
