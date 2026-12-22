#!/usr/bin/env bash
# Kelompok 02 - healthcheck of the running stack (read-only).
# Usage: bash scripts/healthcheck.sh [--json <file>]
# Exits 0 only if every check passes. No credentials are read or printed.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
JSON_OUT=""
[ "${1:-}" = "--json" ] && JSON_OUT="${2:-}"

DB_MODE=local
if [ -f "$APP_ROOT/config/kel02.env" ]; then
  DB_MODE="$(sed -n 's/^KEL02_DB_MODE=//p' "$APP_ROOT/config/kel02.env" | head -1)"
  DB_MODE="${DB_MODE:-local}"
fi
if [ "$DB_MODE" = existing ]; then
  UNITS="kel02-php.service kel02-tomcat.service kel02-web.service"
  PORTS="8080:java 8081:caddy"
else
  UNITS="kel02-mysql.service kel02-php.service kel02-tomcat.service kel02-web.service"
  PORTS="3306:mysqld 8080:java 8081:caddy"
fi

FAIL=0
declare -A R
ok()  { printf '[HEALTH] OK    %s\n' "$*"; }
bad() { printf '[HEALTH] FAIL  %s\n' "$*"; FAIL=1; }
port_listen() { ss -lnt 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]$1\$"; }
port_proc()   { ss -lntp 2>/dev/null | awk -v p=":$1" '$4 ~ p"$"' | grep -q "$2"; }
wait_port_proc() { # port name - up to 60s (services may still be starting)
  local p="$1" n="$2" i
  for i in $(seq 1 12); do
    if port_proc "$p" "$n"; then return 0; fi
    sleep 5
  done
  return 1
}

mapfile -t UNIT_LIST <<< "$(printf '%s' "$UNITS" | tr ' ' '\n')"
for u in "${UNIT_LIST[@]}"; do
  [ -n "$u" ] || continue
  if systemctl is-active --quiet "$u"; then ok "$u aktif"; R[$u]=active; else bad "$u tidak aktif"; R[$u]=inactive; fi
done
mapfile -t PORT_LIST <<< "$(printf '%s' "$PORTS" | tr ' ' '\n')"
for pair in "${PORT_LIST[@]}"; do
  [ -n "$pair" ] || continue
  p="${pair%%:*}"; n="${pair#*:}"
  if wait_port_proc "$p" "$n"; then ok "port $p milik $n"; else bad "port $p tidak dipegang $n"; fi
done
# Web origin answers locally
WEB_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8081/ 2>/dev/null || echo 000)"
[ "$WEB_CODE" = 200 ] && ok "dashboard http 127.0.0.1:8081 -> 200" || bad "dashboard 127.0.0.1:8081 -> $WEB_CODE"
API_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 http://127.0.0.1:8081/api/dashboard.php 2>/dev/null || echo 000)"
[ "$API_CODE" = 200 ] && ok "api/dashboard.php -> 200" || bad "api/dashboard.php -> $API_CODE"
ORD_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 'http://127.0.0.1:8081/api/orders.php?page=1' 2>/dev/null || echo 000)"
[ "$ORD_CODE" = 200 ] && ok "api/orders.php -> 200" || bad "api/orders.php -> $ORD_CODE"
LIVE_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 'http://127.0.0.1:8081/api/olap/live-status?query=kel02-00_query' 2>/dev/null || echo 000)"
[ "$LIVE_CODE" = 200 ] && ok "api/olap/live-status -> 200" || bad "api/olap/live-status -> $LIVE_CODE"
# Tomcat loopback responds (login page or redirect)
TC_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8080/olap/testpage.jsp?query=kel02-00_query 2>/dev/null || echo 000)"
case "$TC_CODE" in 200|302|303) ok "tomcat /olap -> $TC_CODE" ;; *) bad "tomcat /olap -> $TC_CODE" ;; esac
# The public OLAP pivot must actually render: a Mondrian/schema error returns
# HTTP 500 here (e.g. "MDX object '[Waktu].[Semua Waktu]' not found") even when
# the login-protected testpage above answers 302. Two queries cover the default
# page and a PB page. The login wall is not bypassed: view.jsp is the public page.
for q in mondrian kel02-01_query; do
  PIV="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "http://127.0.0.1:8080/olap/view.jsp?query=$q" 2>/dev/null || echo 000)"
  case "$PIV" in
    200|302|303) ok "olap view.jsp?query=$q -> $PIV (bukan 500)" ;;
    500) bad "olap view.jsp?query=$q -> 500 (error Mondrian/schema - periksa logs/tomcat)" ;;
    *) bad "olap view.jsp?query=$q -> $PIV" ;;
  esac
done
# JPivot chart rendering uses AWT fonts. Without system fonts the chart button
# fails (Fontconfig head is null) while the pivot table still works, so this is
# a WARN, not a FAIL. Install: apt-get install -y --no-install-recommends \
#   fontconfig fonts-dejavu-core   then restart kel02-tomcat.
if command -v fc-list >/dev/null 2>&1 && [ -n "$(fc-list 2>/dev/null | head -1)" ]; then
  ok "font sistem tersedia (grafik JPivot)"
else
  printf '[HEALTH] WARN  font sistem tidak tersedia: tombol grafik JPivot akan gagal (pasang fontconfig + fonts-dejavu-core, lalu restart kel02-tomcat)\n'
  R[fonts]=missing
fi

if [ -n "$JSON_OUT" ]; then
  mkdir -p "$(dirname "$JSON_OUT")"
  printf '{\n  "generated_at": "%s",\n  "hostname": "%s",\n  "overall": "%s",\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(hostname)" "$([ $FAIL -eq 0 ] && echo PASS || echo FAIL)" > "$JSON_OUT"
  printf '  "web": %s, "api_dashboard": %s, "api_orders": %s, "api_olap": %s, "tomcat": %s\n}\n' \
    "$WEB_CODE" "$API_CODE" "$ORD_CODE" "$LIVE_CODE" "$TC_CODE" >> "$JSON_OUT"
  echo "[HEALTH] JSON: $JSON_OUT"
fi
[ "$FAIL" -eq 0 ] && { echo '[HEALTH] HASIL: PASS'; exit 0; }
echo '[HEALTH] HASIL: FAIL' >&2; exit 1
