# Update instalasi di LXC: Kelompok 02

Dipakai setelah ada perubahan di repository (tanpa impor ulang database).

```bash
cd /root/kel02-repo
sudo git pull --ff-only
cd deployment
sudo bash UPDATE-KEL02.sh --dry-run
sudo bash UPDATE-KEL02.sh --yes
```

- Update membuat release baru di `/opt/kel02-dwo/releases/<id>`, mengaktifkannya,
  me-restart layanan dan menjalankan healthcheck.
- Database TIDAK diimpor ulang.
- Jika healthcheck gagal, update otomatis berhenti; gunakan rollback.

Rollback aplikasi ke release sebelumnya:

```bash
sudo bash ROLLBACK-KEL02.sh --app-only
```

Rollback database (hanya bila perlu, menimpa data saat ini):

```bash
sudo bash ROLLBACK-KEL02.sh --database
```
