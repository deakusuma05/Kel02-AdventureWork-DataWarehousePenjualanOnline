# Tes paket deployment Kelompok 02

Tes ini adalah bagian dari paket deployment (`deployment/tests`), BUKAN
`/opt/kel02-dwo/tests/origin-smoke` milik instalasi.

```bash
bash tests/run-all.sh            # invarian statis (tanpa server)
bash tests/run-all.sh --live     # + smoke terhadap stack yang berjalan
```

- `static-invariants.sh` : memeriksa file paket (web.xml default-deny, query
  Q0-Q7, schema, Caddy/Tomcat loopback, view OLAP wajib, tidak ada rahasia).
- `configure-secrets-idempotent.sh` : regresi `configure.sh` - bila source dan
  destination file password identik (mis. `--root-password-file
  /opt/kel02-dwo/private/mysql-root.pw`), `install` tidak dijalankan ulang dan
  permission 400/600 tetap dipastikan.
- `mdx-schema-consistency.sh` : regresi HTTP 500 OLAP - setiap referensi MDX
  (`[Dim].[Level].[Member]`, all-member, properti) di JSP JPivot, file MDX dan
  JS inspector harus ada di `olap/schema.xml`; properti hanya boleh setelah
  `PROPERTIES`, salinan schema webapp harus identik, dan semua MDX memakai cube
  yang sama. Gagal pada `[Waktu].[Semua Waktu]` versi schema lama dan pada
  `[Mata Uang].[ID Kurs].[Status Kurs].Members`.
- `db-naming-contract.sh` : dua nama DB yang sengaja berbeda peran. Nama FISIK
  `adventureworks_dw_fp_final` dipakai semua koneksi/JDBC/SQL yang dieksekusi
  (schema, MDX+SQL pembanding Q0/PB-01..07, env, inspector, PHP); label TAMPILAN
  publik `adventureworks_dw` dipakai halaman UI/dashboard. Gagal bila label
  dipakai sebagai database (`USE adventureworks_dw;`) atau nama arsip lama
  `adventureworks_dw_haura_bersih` muncul di file aktif.
- `reconcile-mdx-sql.sh` : opsional (butuh DB, tidak masuk `run-all.sh`). Bila
  `KEL02_JDBC` (+ `KEL02_DB_USER`/`KEL02_DB_PASS`) diisi, harness Java
  (`tools/Reconcile.java`) mengeksekusi MDX di Mondrian nyata dan SQL di MySQL
  pada tingkat agregasi yang sama (grand total, tahun, kategori, tahun x
  kategori, grup wilayah, kategori promosi, tipe pelanggan, status kurs, metode
  kirim) untuk Sales Amount, Order Quantity, Distinct Orders, AOV dan Average
  Unit Price. Tanpa DB ia SKIP, bukan PASS.
- `live-smoke.sh` : hanya bila stack aktif (127.0.0.1:8081/8080); tidak
  menyimpan kredensial.
- `REQUIRED-FILES` : daftar file ini; `scripts/verify-package.sh` gagal bila
  salah satu hilang/kosong, sehingga `tests/` kosong tidak bisa lolos diam-diam.
