# Tes paket deployment Kelompok 02

Tes ini adalah bagian dari paket deployment (`deployment/tests`), BUKAN
`/opt/kel02-dwo/tests/origin-smoke` milik instalasi.

```bash
bash tests/run-all.sh            # invarian statis (tanpa server)
bash tests/run-all.sh --live     # + smoke terhadap stack yang berjalan
```

- `static-invariants.sh` : memeriksa file paket (web.xml default-deny, query
  Q0-Q7, schema, Caddy/Tomcat loopback, view OLAP wajib, tidak ada rahasia).
- `live-smoke.sh` : hanya bila stack aktif (127.0.0.1:8081/8080); tidak
  menyimpan kredensial.
- `REQUIRED-FILES` : daftar file ini; `scripts/verify-package.sh` gagal bila
  salah satu hilang/kosong, sehingga `tests/` kosong tidak bisa lolos diam-diam.
