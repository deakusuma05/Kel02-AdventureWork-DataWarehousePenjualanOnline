# Instalasi memakai database existing (impor via phpMyAdmin)

Dipakai bila `kel02.sql` sudah diimpor ke MySQL yang sudah berjalan (mis. lewat
phpMyAdmin) dan transfer dump ke LXC tidak memungkinkan. Installer **tidak
membuat, menghapus, atau mengimpor ulang** database; hanya menambahkan 10 view
analitik, akun read-only, dan menjalankan 12 baseline validasi.

## Prasyarat

- Database `adventureworks_dw_haura_bersih` sudah berisi 8 tabel dasar
  (`dim_mata_uang`, `dim_metode_kirim`, `dim_pelanggan`, `dim_produk`,
  `dim_promosi`, `dim_tanggal`, `dim_wilayah`, `fact_penjualan_online`).
- File password (mode 400/600, dibuat pemilik, tidak di-commit):
  - `/root/private/olap.pw` - password login Tomcat (kel02-olap)
  - `/root/private/ro.pw` - password akun MySQL read-only `kel02_local_olap_ro`
  - `/root/private/mysql-root.pw` - password akun admin MySQL untuk membuat view/akun

## Perintah

Di console LXC sebagai root (menu interaktif menanyakan host/port database dan
hostname Cloudflare; password tidak pernah ditanyakan karena dibaca dari file):

```bash
cd /opt/kel02-dwo/repository && git pull --ff-only && cd deployment && \
  bash INSTALL-KEL02.sh --full --authorized --fetch-runtime --existing-db \
    --db-host 127.0.0.1 --db-port 3306 \
    --olap-password-file /root/private/olap.pw \
    --db-password-file /root/private/ro.pw \
    --admin-user root1 \
    --db-root-password-file /opt/kel02-dwo/private/mysql-root.pw
```

- `--existing-db` memilih mode database existing (tanpa `--db-dump`).
- `--db-host`/`--db-port`: server MySQL tempat database berada.
- Tanpa `--db-host`/`--db-port`, nilai default 127.0.0.1:3306 dipakai.
- `--public-host` opsional; bila dikosongkan, installer menanyakannya.

## Yang dijalankan installer (mode existing)

1. `preflight.sh --existing-db` - 8080/8081 bebas; 3306 milik MySQL existing.
2. `install.sh --existing-db` - runtime terisolasi (Java, Tomcat, PHP, Caddy)
   tanpa menyiapkan data MySQL lokal.
3. `configure.sh --db-mode existing` - `kel02.env`, `setenv.sh` Tomcat dan
   `php.ini` memakai host/port yang sama untuk PHP API dan Mondrian/JPivot;
   unit `kel02-mysql.service` **tidak** dipasang.
4. `prepare-database.sh` - view INVOKER, akun read-only + grant tertutup,
   lalu 12 baseline validasi (`validate-database.sh`).
5. `activate-release.sh` lalu `start.sh` (kel02-php, kel02-tomcat, kel02-web).
6. `healthcheck.sh`, `security-gate.sh`, `regression-test.sh`.

## Kompatibilitas mode lama (local)

Tanpa `--existing-db`, alur lama tetap berlaku: instance MySQL terisolasi di
LXC + impor dump privat (`--db-dump`). Kedua mode memakai konfigurasi yang sama
(`KEL02_DB_MODE` di `config/kel02.env`).

## Rollback

- Aplikasi: `ROLLBACK-KEL02.sh --app-only`.
- Database existing: pulihkan dari backup phpMyAdmin/DBA Anda sendiri
  (`ROLLBACK-KEL02.sh --database` hanya untuk mode local).
