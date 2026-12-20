# Kelompok 02 - Linux Deployment (LXC ildsrv)

Deployment of the Kelompok 02 online-sales dashboard (static frontend + live
PHP PDO API) and native Mondrian/JPivot OLAP on the EXISTING LXC `ildsrv`
(Ubuntu 22.04, x86_64), preserving Apache2:80, PostgreSQL:5432, PHP 8.4.24 and
cloudflared.

## Quick start (inside the LXC console)

```bash
sudo -i
mkdir -p /opt/kel02-dwo && cd /opt/kel02-dwo
git clone --branch release/kel02-production \
  https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline.git repository
cd repository/deployment/linux

bash INSTALL-KEL02.sh --preflight
bash INSTALL-KEL02.sh --dry-run
bash INSTALL-KEL02.sh --full --authorized --fetch-runtime \
  --db-dump /root/private/kel02.sql \
  --olap-password-file /root/private/olap.pw \
  --db-password-file /root/private/ro.pw \
  --public-host kel02.example.com --yes
bash VERIFY-KEL02.sh --public-host kel02.example.com
```

Private files (mode 400/600) are prepared by the owner, never committed:
the base-table dump and the two password files.

### System prerequisites (already true on ildsrv unless noted)

- Ubuntu 22.04 x86_64, `systemd`, `curl`, `ss`, `python3`, `unzip`.
- For the JPivot chart button, AWT needs system fonts. If they are missing
  (`fc-list` empty), the chart fails with "Fontconfig head is null" while the
  pivot table still works. Install once and restart Tomcat:
  `apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core`
  then `systemctl restart kel02-tomcat`. `healthcheck.sh` prints a WARN when
  fonts are missing.
- The OLAP web app is served at the `/olap` context
  (`http://127.0.0.1:8080/olap/`), proxied by Caddy at `/olap/`. The main pivot
  is `/olap/view.jsp?query=mondrian`; `/olap/` redirects there, and
  `/olap/index.jsp` lists the cube and the Q0-Q7 query cards.

## What gets installed

Under `/opt/kel02-dwo` only: releases, isolated runtime (Java 11, Tomcat 9,
PHP-FPM 8.4, MySQL 8.0, Caddy), config, private secrets, database, logs,
backups, evidence, rollback. Four systemd units, all loopback-only:

| Unit | Port | Purpose |
|---|---|---|
| kel02-mysql.service | 127.0.0.1:3306 | dedicated MySQL |
| kel02-php.service | 127.0.0.1:9000 | PHP-FPM |
| kel02-tomcat.service | 127.0.0.1:8080 | JPivot/Mondrian |
| kel02-web.service | 127.0.0.1:8081 | Caddy dashboard/API |

Nothing is bound publicly. The existing Cloudflare Tunnel forwards the public
hostname to 127.0.0.1:8081.

## Operations

- Update: `git pull --ff-only && sudo bash UPDATE-KEL02.sh`
- Rollback: `sudo bash ROLLBACK-KEL02.sh`
- Verify: `sudo bash VERIFY-KEL02.sh`
- Uninstall (keeps data): `sudo bash /opt/kel02-dwo/current/scripts/uninstall.sh`

## Status

STAGING ONLY - DEPLOYMENT BLOCKED - DO NOT PUBLISH until the gates in
DEPLOYMENT-STATUS.md pass.
