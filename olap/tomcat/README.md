# Instalasi OLAP Mondrian (Tomcat 8.5.96 / Tomcat 9) — Kelompok 2

Seluruh file `.jsp` di folder ini menggunakan path relatif `catalogUri="/WEB-INF/queries/schema.xml"` serta membaca akun baca-saja (`dashboard_ro` secara bawaan, bukan `root`) dari environment Tomcat (`KEL02_DB_USER` & `KEL02_DB_PASSWORD` atau property `-Dkel02.db.user` & `-Dkel02.db.password`).

## Cara Pasang ke Apache Tomcat XAMPP

Jalankan dari **root folder proyek** di PowerShell (sesuaikan `$tomcat` jika folder instalasi berbeda, misalnya `C:\xampp4\tomcat`):

```powershell
$tomcat = 'C:\xampp\tomcat'
$mondrian = Join-Path $tomcat 'webapps\mondrian'
$queries = Join-Path $mondrian 'WEB-INF\queries'

Copy-Item 'olap/tomcat/testpage.jsp' $mondrian -Force
Copy-Item 'olap/tomcat/WEB-INF/queries/*.jsp' $queries -Force
Copy-Item 'olap/schema.xml' (Join-Path $queries 'schema.xml') -Force
```

Pastikan JAR MySQL Connector/J tersedia di `$mondrian\WEB-INF\lib`, atur `KEL02_DB_PASSWORD` sesuai password akun baca-saja `dashboard_ro`, lalu **Stop** dan **Start** Tomcat.

## Uji 8 Query di Browser

Pastikan **MySQL/MariaDB** dan **Tomcat** menyala, lalu buka:

* `http://localhost:8080/mondrian/testpage.jsp?query=adventureworks` *(Ringkasan Waktu × Produk)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_waktu` *(Dimensi Waktu · PB-01)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_produk` *(Dimensi Produk · PB-02)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_pelanggan` *(Dimensi Pelanggan · PB-03)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_wilayah` *(Dimensi Wilayah · PB-04)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_promosi` *(Dimensi Promosi · PB-05)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_kurs` *(Dimensi Mata Uang/Kurs · PB-06)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_kirim` *(Dimensi Metode Kirim · PB-07)*
