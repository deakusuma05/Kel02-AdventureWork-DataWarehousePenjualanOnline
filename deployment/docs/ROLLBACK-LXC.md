# Rollback: Kelompok 02

Dua jenis rollback yang terpisah:

## Aplikasi (aman, default)

Mengembalikan symlink `/opt/kel02-dwo/current` ke release sebelumnya dan me-restart layanan.
Database tidak disentuh.

```bash
sudo bash ROLLBACK-KEL02.sh --app-only
# atau pilih release tertentu:
sudo bash ROLLBACK-KEL02.sh --app-only --release-id 20261219T163511Z
```

## Database (destruktif, butuh konfirmasi)

Memulihkan database dari backup yang sudah diverifikasi. Menimpa data saat ini.

```bash
sudo bash ROLLBACK-KEL02.sh --database
```

## Setelah rollback

```bash
bash /opt/kel02-dwo/current/scripts/healthcheck.sh
bash /opt/kel02-dwo/current/scripts/regression-test.sh
```

Release lama, backup dan evidence tetap disimpan di `/opt/kel02-dwo` untuk ditinjau.
