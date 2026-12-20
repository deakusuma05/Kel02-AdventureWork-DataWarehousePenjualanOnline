#!/usr/bin/env bash
# Kelompok 02 - status overview (read-only).
# Usage: bash scripts/status.sh [--json]
set -euo pipefail
IFS=$'\n\t'

APP_ROOT=/opt/kel02-dwo
JSON=no
[ "${1:-}" = "--json" ] && JSON=yes
have() { command -v "$1" >/dev/null 2>&1; }

port_owner() {
  local port="$1"
  if have ss; then
    ss -lntp 2>/dev/null | awk -v p=":$port" '$4 ~ p"$"' | head -1 | sed -E 's/.*users:\(\("([^"]+)".*/\1/' || true
  fi
}

ACTIVATED="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"; ACTIVATED="${ACTIVATED:-none}"
DB_MODE=local
[ -f "$APP_ROOT/config/kel02.env" ] && DB_MODE="$(sed -n 's/^KEL02_DB_MODE=//p' "$APP_ROOT/config/kel02.env" | head -1)"
DB_MODE="${DB_MODE:-local}"
declare -A S
for u in kel02-mysql.service kel02-php.service kel02-tomcat.service kel02-web.service; do
  if systemctl is-active --quiet "$u" 2>/dev/null; then S[$u]=active; else S[$u]="$(systemctl is-active "$u" 2>/dev/null || echo unknown)"; fi
done
P3306="$(port_owner 3306)"; P8080="$(port_owner 8080)"; P8081="$(port_owner 8081)"
if [ "$DB_MODE" = existing ]; then MYSQL_LINE="  database eksternal: ${P3306:-tidak listen} (mode existing, bukan layanan kel02)"
else MYSQL_LINE="  kel02-mysql   : ${S[kel02-mysql.service]}   port 3306: ${P3306:-kosong}"; fi

if [ "$JSON" = yes ]; then
  printf '{\n  "release": "%s",\n' "$ACTIVATED"
  printf '  "services": {"kel02-mysql":"%s","kel02-php":"%s","kel02-tomcat":"%s","kel02-web":"%s"},\n' "${S[kel02-mysql.service]}" "${S[kel02-php.service]}" "${S[kel02-tomcat.service]}" "${S[kel02-web.service]}"
  printf '  "ports": {"3306":"%s","8080":"%s","8081":"%s"}\n}\n' "$P3306" "$P8080" "$P8081"
  exit 0
fi

echo "KEL02 STATUS"
echo "  release aktif : $ACTIVATED"
echo "$MYSQL_LINE"
echo "  kel02-php     : ${S[kel02-php.service]}"
echo "  kel02-tomcat  : ${S[kel02-tomcat.service]}   port 8080: ${P8080:-kosong}"
echo "  kel02-web     : ${S[kel02-web.service]}   port 8081: ${P8081:-kosong}"
echo "  dashboard     : http://127.0.0.1:8081/"
echo "  JPivot        : http://127.0.0.1:8081/olap/ (login FORM)"
echo "  Status deploy : STAGING ONLY - DEPLOYMENT BLOCKED - DO NOT PUBLISH (sampai gate produksi lulus)"
