# Instalasi memakai database existing (impor via phpMyAdmin)

Dipakai bila database canonical `adventureworks_dw_fp_final` sudah tersedia di
MySQL yang sudah berjalan (mis. lewat phpMyAdmin) dan transfer dump ke LXC
tidak memungkinkan. Installer **tidak membuat, menghapus, atau mengimpor ulang**
database; hanya menambahkan 4 view analitik SQL SECURITY DEFINER, akun read-only
aplikasi + akun definer least-privilege, lalu menjalankan pemeriksaan keamanan
dan 12 baseline validasi.

## Prasyarat

- Database `adventureworks_dw_fp_final` sudah berisi 8 tabel dasar
  (`dim_customer`, `dim_date`, `dim_product`, `dim_promotion`,
  `dim_territory`, `dim_currency`, `dim_ship_method`, `fact_online_sales`).
- Database rollback historis `adventureworks_dw_haura_bersih` **tidak boleh**
  diubah; installer menolak schema tersebut.
- File password (mode 400/600, dibuat pemilik, tidak di-commit):
  - `/root/private/olap.pw` - password login Tomcat (kel02-olap)
  - `/root/private/ro.pw` - password akun MySQL read-only `kel02_local_olap_ro`
  - `/opt/kel02-dwo/private/mysql-root.pw` - password akun admin MySQL (mis. `root1`) untuk membuat view/akun

## Perintah

Di console LXC sebagai root:

```bash
cd /opt/kel02-dwo/repository && git fetch origin release/kel02-production && \
git checkout release/kel02-production && git pull --ff-only origin release/kel02-production && \
bash deployment/DEPLOY-EXISTING-LXC.sh --full --yes --fetch-runtime \
  --admin-user root1 \
  --admin-password-file /opt/kel02-dwo/private/mysql-root.pw \
  --olap-password-file /root/private/olap.pw \
  --db-password-file /root/private/ro.pw
```

Saat berjalan, skrip menanyakan **IP/host dan port server MySQL** (interaktif,
tekan Enter untuk nilai terdeteksi), lalu hostname Cloudflare publik, dan
meminta konfirmasi. Password tidak pernah ditanyakan atau dicetak karena
dibaca dari file.

- `--existing-db` memilih mode database existing (tanpa `--db-dump`).
- `--db-host`/`--db-port`: server MySQL tempat database berada (bila tidak
  diberikan, skrip menanyakannya secara interaktif; Enter = 127.0.0.1:3306).
- `--admin-user`: akun admin MySQL untuk provisioning (mis. `root1`). PHP dan
  Mondrian/JPivot selalu memakai akun read-only.
- `--public-host` opsional; bila dikosongkan, installer menanyakannya.

## Yang dijalankan installer (mode existing)

1. `preflight.sh --existing-db` - 8080/8081 bebas; 3306 milik MySQL existing.
2. `install.sh --existing-db` - runtime terisolasi (Java, Tomcat, PHP, Caddy)
   tanpa menyiapkan data MySQL lokal.
3. `configure.sh --db-mode existing` - `kel02.env`, `setenv.sh` Tomcat dan
   `php.ini` memakai host/port yang sama untuk PHP API dan Mondrian/JPivot;
   unit `kel02-mysql.service` **tidak** dipasang.
4. `prepare-database.sh` - mendelegasikan ke `provision-database.sh`:
   akun definer + akun read-only, 4 view DEFINER, grant tertutup,
   `verify-db-grants.sh` (batas keamanan) dan 12 baseline validasi
   (`validate-database.sh`). Idempoten; aman dijalankan ulang.
5. `activate-release.sh` lalu `start.sh` (kel02-php, kel02-tomcat, kel02-web).
6. `healthcheck.sh`, `security-gate.sh`, `regression-test.sh`.

## Keamanan lapisan analitik

- View berjalan sebagai `kel02_view_owner` (SQL SECURITY DEFINER): akun
  aplikasi tidak perlu (dan tidak mendapat) SELECT pada tabel dasar.
- `dim_customer_public` hanya mengekspos pseudonim pelanggan; tanpa nama,
  nomor akun, atau kolom identitas sensitif.
- Akun aplikasi `kel02_local_olap_ro` hanya mendapat SELECT pada 4 view publik
  + 4 dimensi referensi non-sensitif (dibaca Mondrian), tanpa hak tulis.

## Kompatibilitas mode lama (local)

Tanpa `--existing-db`, alur lama tetap berlaku: instance MySQL terisolasi di
LXC + impor dump privat (`--db-dump`). Kedua mode memakai konfigurasi yang sama
(`KEL02_DB_MODE` di `config/kel02.env`).

## Rollback

- Aplikasi: `ROLLBACK-KEL02.sh --app-only`.
- Database existing: pulihkan dari backup phpMyAdmin/DBA Anda sendiri
  (`ROLLBACK-KEL02.sh --database` hanya untuk mode local).
