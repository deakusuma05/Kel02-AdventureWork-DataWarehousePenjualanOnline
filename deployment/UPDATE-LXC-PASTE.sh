#!/usr/bin/env bash
# Kelompok 02 - update the existing deployment on LXC `ildsrv` to the latest
# release/kel02-production (commit 6e9eacf), then verify it.
#
# Jalankan DI DALAM konsol LXC ildsrv sebagai root:
#   sudo -i
#   bash /root/update-kel02.sh
#
# Mengasumsikan instalasi sudah ada di /opt/kel02-dwo (dibuat oleh INSTALL-KEL02.sh).
# Database TIDAK diimpor ulang. Rollback: ROLLBACK-KEL02.sh.
#
# Ganti PUBLIC_HOST dengan domain Cloudflare Anda sebelum menjalankan.
set -euo pipefail

PUBLIC_HOST="${PUBLIC_HOST:-kel02.example.com}"   # <-- ganti domain Cloudflare Anda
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

# 3) Staging + aktivasi release + restart layanan + health/security gate.
log "Menjalankan update (release baru, restart layanan kel02) ..."
bash UPDATE-KEL02.sh --yes

# 4) Verifikasi menyeluruh (read-only) termasuk kesiapan Cloudflare.
log "Verifikasi pasca-deploy untuk host publik: $PUBLIC_HOST"
bash VERIFY-KEL02.sh --public-host "$PUBLIC_HOST" --json "/opt/kel02-dwo/shared/evidence/verify-$(date -u +%Y%m%dT%H%M%SZ).json"

# 5) Cek cepat endpoint publik via tunnel Cloudflare.
log "Cek endpoint publik https://$PUBLIC_HOST ..."
for path in "/" "/analysis" "/eksplorasi" "/olap/view.jsp?query=mondrian"; do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://$PUBLIC_HOST$path" || true)"
  printf '  %-45s -> %s\n' "$path" "${code:-ERR}"
done

log "Selesai. Bila ada yang gagal: sudo bash $REPO/deployment/ROLLBACK-KEL02.sh"
