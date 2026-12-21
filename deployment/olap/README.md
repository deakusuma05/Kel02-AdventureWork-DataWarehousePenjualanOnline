# olap/ - sumber kanonik kubus OLAP Kelompok 02

Isi direktori ini adalah SATU-SATUNYA sumber definisi kubus untuk rilis ini:

- `schema.xml` - schema Mondrian kanonik (cube `OnlineSalesCube`, 7 dimensi,
  measure + calculated member). `scripts/install.sh` menyalinnya menjadi
  `WEB-INF/queries/adventureworks_online_sales.xml` di webapp Tomcat.
- `query.mdx` dan `mdx/NN_query.mdx` - MDX bernomor untuk pertanyaan bisnis;
  dipetakan ke `webapp-src/WEB-INF/queries/kel02-0N_query.jsp` (Q0-Q7).
- `connection.properties.example` / `mondrian.properties.example` - contoh
  konfigurasi; file asli berisi rahasia TIDAK pernah disimpan di sini.
- `source_contract.json` - kontrak kolom yang dipakai API PDO.

Halaman pivot utama (`webapp-src/olap/view.jsp?query=mondrian`) dan kartu
query (`webapp-src/olap/index.jsp`) membaca file dari `WEB-INF/queries/`,
yang dibangun dari schema di direktori ini saat instalasi.

Jangan mengedit salinan di `runtime/tomcat-webapp` hasil ekstrak: perubahan
akan hilang pada release berikutnya. Edit `schema.xml` di sini, jalankan
`bash tests/run-all.sh`, lalu instal ulang/aktifkan release.
