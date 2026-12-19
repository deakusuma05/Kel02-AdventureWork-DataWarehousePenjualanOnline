#!/usr/bin/env bash
# Kelompok 02 - start the four dedicated services (loopback only).
# Usage: sudo bash scripts/start.sh
# Order: mysql -> php -> tomcat -> web. Refuses to start if a required port is
# already owned by another process (never terminates another project's service).
set -euo pipefail
IFS=$'\n\t'
umask 077

[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
log() { printf '[START] %s\n' "$*"; }
die() { printf '[START] FAIL: %s\n' "$*" >&2; exit 1; }

# Port ownership check before starting. A port is acceptable only if it is
# held by our own service (systemd unit loaded from the kel02 runtime) - any
# other process is reported and never terminated.
APP_ROOT=/opt/kel02-dwo
pid_owned_by_service() { # pid_owned_by_service <pid> <unit>
  local pid="$1" unit="$2" exe main
  exe="$(readlink -f "/proc/$pid/exe" 2>/dev/null || true)"
  case "$exe" in "$APP_ROOT"/*) ;; *) return 1 ;; esac
  main="$(systemctl show -p MainPID --value "$unit" 2>/dev/null || echo 0)"
  [ "$main" = "$pid" ]
}
for pair in "3306:kel02-mysql.service" "8080:kel02-tomcat.service" "8081:kel02-web.service"; do
  port="${pair%%:*}"; unit="${pair#*:}"
  line="$(ss -lntp 2>/dev/null | awk -v p=":$port" '$4 ~ p"$"' | head -1 || true)"
  [ -n "$line" ] || continue
  pid="$(printf '%s' "$line" | sed -n 's/.*pid=\([0-9][0-9]*\).*/\1/p')"
  if [ -n "$pid" ] && pid_owned_by_service "$pid" "$unit"; then
    log "Port $port sudah dipegang $unit (proses kel02)."
  else
    die "Port $port dipakai proses lain: $line (tidak dihentikan)."
  fi
done

for u in kel02-mysql.service kel02-php.service kel02-tomcat.service kel02-web.service; do
  systemctl is-enabled "$u" >/dev/null 2>&1 || systemctl enable "$u"
  if systemctl is-active --quiet "$u"; then
    log "$u sudah aktif"
  else
    log "Menjalankan $u ..."
    systemctl start "$u" || { journalctl -u "$u" -n 20 --no-pager || true; die "$u gagal start."; }
  fi
done
log "Semua layanan kel02 aktif (bind 127.0.0.1 saja)."
# Give the services a moment to bind their ports before the status summary.
for _ in $(seq 1 12); do
  if ss -lnt 2>/dev/null | awk '{print $4}' | grep -q ':8081$' \
     && ss -lnt 2>/dev/null | awk '{print $4}' | grep -q ':8080$'; then break; fi
  sleep 5
done
bash "$(dirname "${BASH_SOURCE[0]}")/status.sh" || true
