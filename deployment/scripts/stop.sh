#!/usr/bin/env bash
# Kelompok 02 - stop the four dedicated services in reverse order.
# Usage: sudo bash scripts/stop.sh [--keep-mysql]
# ONLY the kel02-* units are stopped. Apache2, PostgreSQL, cloudflared and any
# other project's services are never touched.
set -euo pipefail
IFS=$'\n\t'
umask 077

[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
KEEP_MYSQL=no
[ "${1:-}" = "--keep-mysql" ] && KEEP_MYSQL=yes
log() { printf '[STOP] %s\n' "$*"; }

# The MySQL unit only exists in local mode; `systemctl is-active` on a missing
# unit simply reports inactive, so no special case is needed here.
for u in kel02-web.service kel02-tomcat.service kel02-php.service kel02-mysql.service; do
  if [ "$KEEP_MYSQL" = yes ] && [ "$u" = kel02-mysql.service ]; then continue; fi
  if systemctl is-active --quiet "$u"; then
    log "Menghentikan $u ..."
    systemctl stop "$u" || log "PERINGATAN: $u gagal berhenti bersih."
  else
    log "$u tidak aktif"
  fi
done
log "Layanan kel02 dihentikan (layanan lain tidak disentuh)."
