#!/usr/bin/env bash
# Kelompok 02 - uninstall the kel02 services and (optionally) data.
# Usage: sudo bash scripts/uninstall.sh [--purge-data] [--yes]
# Default: stop+disable the four kel02-* units and remove the systemd unit
# files and service accounts. It NEVER touches Apache2, PostgreSQL, cloudflared
# or /opt/kel02-dwo itself (releases/backups stay for manual review).
# --purge-data additionally removes /var/lib/kel02-mysql and the runtime dirs
# after explicit confirmation.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
PURGE=no
ASSUME_YES=no
while [ $# -gt 0 ]; do
  case "$1" in
    --purge-data) PURGE=yes ;;
    --yes) ASSUME_YES=yes ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
log() { printf '[UNINSTALL] %s\n' "$*"; }

if [ "$PURGE" = yes ] && [ "$ASSUME_YES" != yes ]; then
  echo "PERINGATAN: --purge-data menghapus database kel02 dan runtime."
  read -r -p "Ketik 'ya' untuk lanjut: " a
  [ "$a" = ya ] || { echo "Dibatalkan."; exit 1; }
fi

for u in kel02-web.service kel02-tomcat.service kel02-php.service kel02-mysql.service; do
  systemctl stop "$u" 2>/dev/null || true
  systemctl disable "$u" 2>/dev/null || true
  rm -f "/etc/systemd/system/$u"
  log "$u dihentikan dan unit dihapus"
done
systemctl daemon-reload

if [ "$PURGE" = yes ]; then
  log "Menghapus data & runtime kel02 (--purge-data)..."
  rm -rf /var/lib/kel02-mysql "$APP_ROOT/runtime" "$APP_ROOT/current"
  log "Data dan runtime dihapus. Release, backup dan evidence TETAP di $APP_ROOT untuk ditinjau."
else
  log "Data dan release dipertahankan di $APP_ROOT (gunakan --purge-data untuk menghapus)."
fi

for u in kel02-web kel02-olap kel02-db; do
  if id -u "$u" >/dev/null 2>&1; then userdel "$u" 2>/dev/null || true; log "user $u dihapus"; fi
  getent group "$u" >/dev/null && groupdel "$u" 2>/dev/null || true
done
log "Uninstall selesai (layanan lain tidak disentuh)."
