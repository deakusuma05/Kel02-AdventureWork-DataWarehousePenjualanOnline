# Deploy ke LXC (ildsrv): Kelompok 02

Panduan instalasi produksi untuk DWO (dashboard + API PHP PDO MySQL + Mondrian/JPivot asli)
di LXC yang SUDAH ADA (`ildsrv`). Instalasi memakai runtime terisolasi di bawah
`/opt/kel02-dwo`; Apache, PostgreSQL dan cloudflared yang sudah berjalan TIDAK diubah.

Status saat ini: `STAGING ONLY - DEPLOYMENT BLOCKED - DO NOT PUBLISH` sampai seluruh
gate produksi lulus dan bukti dari LXC dikembalikan.

## Prasyarat

- Ubuntu 22.04 x86_64 di LXC, akses root (Proxmox console).
- Port 8080, 8081 dan 3306 kosong di LXC.
- Paket deployment (direktori `deployment/` dari repo ini) sudah ada di LXC.
- Otorisasi pemilik untuk instalasi.

## Langkah (jalankan di console LXC)

```bash
# 1. Clone repository (isi <URL-REPO> dengan URL GitHub)
cd /root
git clone <URL-REPO> kel02-repo
cd kel02-repo/deployment

# 2. Cek awal (read-only)
sudo bash INSTALL-KEL02.sh --preflight
sudo bash INSTALL-KEL02.sh --dry-run

# 3. Instalasi penuh (butuh dump database privat dari pemilik)
sudo bash INSTALL-KEL02.sh --full --authorized \
  --db-dump /root/private/kel02.sql \
  --public-host <HOSTNAME-CLOUDFLARE>

# Tanpa dump di LXC: installer membuat kredensial kuat secara lokal;
# impor database kemudian dijalankan dengan dump yang diunggah pemilik:
#   sudo bash /opt/kel02-dwo/current/scripts/import-database.sh --dump <file>
```

Installer tidak pernah menanyakan password di chat, tidak mencetak secret, dan tidak
mengubah Apache/PostgreSQL/cloudflared.

## Setelah instalasi

```bash
bash /opt/kel02-dwo/current/scripts/healthcheck.sh
bash /opt/kel02-dwo/current/scripts/security-gate.sh
bash /opt/kel02-dwo/current/scripts/regression-test.sh
```

Origin lokal:
- Dashboard/Analysis/Eksplorasi/API: `http://127.0.0.1:8081/`
- JPivot OLAP: `http://127.0.0.1:8081/olap/view.jsp?query=mondrian` (login FORM)
- MySQL, Tomcat dan PHP hanya mendengarkan loopback (3306, 8080, 9000).

Cloudflare Tunnel diarahkan ke `http://127.0.0.1:8081` (lihat `CLOUDFLARE.md`).

## Bukti yang harus dikembalikan

Simpan keluaran `--preflight`, `--full`, `healthcheck`, `security-gate` dan
`regression-test` dari LXC ke pemilik untuk verifikasi produksi.
