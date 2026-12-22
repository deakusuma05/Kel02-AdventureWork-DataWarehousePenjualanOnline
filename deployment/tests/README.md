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
- `live-smoke.sh` : hanya bila stack aktif (127.0.0.1:8081/8080); tidak
  menyimpan kredensial.
- `REQUIRED-FILES` : daftar file ini; `scripts/verify-package.sh` gagal bila
  salah satu hilang/kosong, sehingga `tests/` kosong tidak bisa lolos diam-diam.
