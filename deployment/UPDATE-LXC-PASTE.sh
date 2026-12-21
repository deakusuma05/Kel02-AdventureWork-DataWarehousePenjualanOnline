#!/usr/bin/env bash
# Kelompok 02 - update the existing deployment on LXC `ildsrv` to the latest
# release/kel02-production (unified with OpenCode + public OLAP + Caddy LAN bind).
#
# Jalankan DI DALAM konsol LXC ildsrv sebagai root:
#   sudo -i
#   bash /opt/kel02-dwo/repository/deployment/UPDATE-LXC-PASTE.sh
#
# Mengasumsikan instalasi sudah ada di /opt/kel02-dwo (dibuat oleh INSTALL-KEL02.sh).
# Database TIDAK diimpor ulang. Rollback: ROLLBACK-KEL02.sh.
set -euo pipefail

PUBLIC_HOST="${PUBLIC_HOST:-kel02-dwo.islab.web.id}"
LAN_IP="${LAN_IP:-$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1)}"
LAN_IP="${LAN_IP:-10.2.4.1}"
APP_ROOT=/opt/kel02-dwo
REPO="$APP_ROOT/repository"
BRANCH=release/kel02-production
REMOTE=https://github.com/deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline.git

log() { printf '\n[KEL02-UPDATE] %s\n' "$*"; }

[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root (sudo -i)." >&2; exit 1; }
[ -d "$APP_ROOT/current" ] || { echo "Belum ada instalasi aktif di $APP_ROOT/current." >&2; exit 1; }

# 1) Ambil kode terbaru (fast-forward saja, tanpa force).
if [ -d "$REPO/.git" ]; then
  log "Menarik update dari cabang $BRANCH ..."
  git -C "$REPO" fetch origin "$BRANCH"
  git -C "$REPO" checkout "$BRANCH"
  git -C "$REPO" pull --ff-only origin "$BRANCH"
else
  log "Clone repository ke $REPO ..."
  mkdir -p "$APP_ROOT"
  git clone --branch "$BRANCH" "$REMOTE" "$REPO"
fi
log "Commit aktif: $(git -C "$REPO" rev-parse --short HEAD)"

# 2) Verifikasi paket sebelum apply (read-only).
cd "$REPO/deployment"
log "Verifikasi paket ..."
bash scripts/verify-package.sh

# 3) Staging + aktivasi release + rebuild webapp OLAP + restart layanan + health/security gate.
log "Menjalankan update (release baru, webapp OLAP baru, restart layanan kel02) ..."
bash UPDATE-KEL02.sh --yes

# 4) Aktifkan bind LAN Caddy (127.0.0.1:8081 + $LAN_IP:8081) agar semua konektor Cloudflare Tunnel bisa menjangkau origin.
log "Mengaktifkan Caddy bind LAN ($LAN_IP:8081) untuk host publik $PUBLIC_HOST ..."
bash UPDATE-CADDY.sh --lan-address "$LAN_IP" --public-host "$PUBLIC_HOST" --yes

# 5) Cek endpoint lokal, LAN, LXC publik, dan proxy Vercel.
log "Cek endpoint lokal, LAN, publik https://$PUBLIC_HOST, & Vercel ..."
for url in \
  "http://127.0.0.1:8080/olap/view.jsp" \
  "http://127.0.0.1:8080/olap/view.jsp?query=mondrian" \
  "http://127.0.0.1:8080/olap/kel02-theme.css" \
  "http://127.0.0.1:8081/olap/view.jsp?query=mondrian" \
  "http://$LAN_IP:8081/olap/view.jsp?query=mondrian" \
  "https://$PUBLIC_HOST/" \
  "https://$PUBLIC_HOST/analysis" \
  "https://$PUBLIC_HOST/eksplorasi" \
  "https://$PUBLIC_HOST/olap/view.jsp?query=mondrian" \
  "https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian"
do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 25 "$url" || true)"
  printf '  HTTP %-4s  %s\n' "${code:-ERR}" "$url"
done

log "Selesai. Bila ada yang gagal: sudo bash $REPO/deployment/ROLLBACK-KEL02.sh"
