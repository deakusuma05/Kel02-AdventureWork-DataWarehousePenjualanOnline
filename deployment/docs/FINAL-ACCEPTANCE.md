# Final Acceptance: Kelompok 02

Ringkasan bukti. Setiap status hanya diklaim pada lingkungan tempat bukti benar-benar ada.

| Item | Status | Bukti |
| --- | --- | --- |
| API PDO MySQL (dashboard, orders, live-status) | PASS LOCAL WINDOWS | regression 21/21 |
| API PDO MySQL di Ubuntu 22.04 (systemd, PHP-FPM) | PASS UBUNTU TEST CONTAINER | `api=200 orders=200 live=200`, metrik baseline |
| Database canonical (60.398 detail, 27.659 order, revenue 29.358.677,2207) | PASS UBUNTU TEST CONTAINER | `validate-database.sh` 21/21 |
| Mondrian/JPivot native Q0-Q7 | PASS UBUNTU TEST CONTAINER | query valid, auth matrix, export XLS |
| Security gate | PASS UBUNTU TEST CONTAINER | 22/22 |
| Regression | PASS UBUNTU TEST CONTAINER | 31/31 |
| Healthcheck | PASS UBUNTU TEST CONTAINER | 13/13 |
| Update -> rollback | PASS UBUNTU TEST CONTAINER | update aktif, rollback kembali, health + regression PASS |
| Scan dependensi OSV | PASS (0 vuln pada 21 jar teridentifikasi) | `security/osv-dependency-scan.json` |
| Instalasi di LXC `ildsrv` | PENDING | menunggu eksekusi pemilik via console |
| Cloudflare Tunnel/Access produksi | PENDING | menunggu otorisasi pemilik |
| Vercel produksi | PENDING | menunggu otorisasi pemilik |
| Production acceptance | PENDING | menunggu bukti dari LXC |

Catatan: `PASS ACTUAL LXC` dan `PASS PRODUCTION` HANYA boleh diisi setelah bukti dari
LXC dikembalikan dan diverifikasi. Deployment saat ini `STAGING ONLY - DEPLOYMENT
BLOCKED - DO NOT PUBLISH`.
