# Instalasi OLAP Mondrian (Tomcat 9) — Kelompok 2

Seluruh file `.jsp` di folder ini sudah menggunakan path relatif `catalogUri="/WEB-INF/queries/adventureworks_schema.xml"`, sehingga **tidak perlu mengedit path folder `C:/...`** di laptop masing-masing.

## Cara Pasang ke Apache Tomcat XAMPP (1 Perintah)

Jalankan dari **root folder proyek** di PowerShell:

```powershell
Copy-Item "olap\tomcat\testpage.jsp" "C:\xampp\tomcat\webapps\mondrian\testpage.jsp" -Force
Copy-Item "olap\tomcat\WEB-INF\queries\*" "C:\xampp\tomcat\webapps\mondrian\WEB-INF\queries\" -Force
```

## Uji di Browser

Pastikan **MySQL** dan **Tomcat** di XAMPP Control Panel menyala, lalu buka:

* `http://localhost:8080/mondrian/testpage.jsp?query=aw_waktu` *(Dimensi Waktu · PB-01)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_produk` *(Dimensi Produk · PB-02)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_wilayah` *(Dimensi Wilayah · PB-04)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_promosi` *(Dimensi Promosi · PB-05)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_kurs` *(Dimensi Mata Uang/Kurs · PB-06)*
* `http://localhost:8080/mondrian/testpage.jsp?query=aw_kirim` *(Dimensi Metode Kirim · PB-07)*
* `http://localhost:8080/mondrian/testpage.jsp?query=adventureworks` *(Ringkasan Waktu × Produk)*
