#!/usr/bin/env bash
# Kelompok 02 - read-only preflight for the EXISTING LXC (ildsrv).
# Usage: sudo bash LXC-PREFLIGHT.sh [--json]
# It changes nothing: no package install, no service restart, no file write
# outside the optional JSON report path given with --json <file>.
set -euo pipefail
IFS=$'\n\t'
umask 077

JSON_OUT=""
if [ "${1:-}" = "--json" ]; then
  JSON_OUT="${2:-}"
  if [ -z "$JSON_OUT" ]; then
    echo "Usage: sudo bash LXC-PREFLIGHT.sh [--json <report-file>]" >&2
    exit 2
  fi
fi

say() { printf '%s\n' "$*"; }
have() { command -v "$1" >/dev/null 2>&1; }
svc() { systemctl "$1" "$2" 2>/dev/null || echo unknown; }
ver_java() { if have java; then java -version 2>&1 | head -1; else echo absent; fi; }

HOSTNAME_V="$(hostname 2>/dev/null || echo unknown)"
WHOAMI_V="$(whoami)"
OS_PRETTY="unknown"; OS_ID="unknown"; OS_VERSION="unknown"
if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  OS_PRETTY="${PRETTY_NAME:-unknown}"; OS_ID="${ID:-unknown}"; OS_VERSION="${VERSION_ID:-unknown}"
fi
ARCH="$(uname -m)"
KERNEL="$(uname -r)"
CPUS="$(nproc 2>/dev/null || echo unknown)"
MEM_MB="$(awk '/MemTotal/ {printf "%d", $2/1024}' /proc/meminfo 2>/dev/null || echo unknown)"
DISK_OPT="$(df -Pk /opt 2>/dev/null | awk 'NR==2 {print $4" KB free on "$6}' || echo unknown)"

CLOUDFLARED_ACTIVE="$(svc is-active cloudflared)"
CLOUDFLARED_ENABLED="$(svc is-enabled cloudflared)"
APACHE_ACTIVE="$(svc is-active apache2)"
POSTGRES_ACTIVE="$(svc is-active postgresql)"
PHP_V="$(php -r 'echo PHP_VERSION;' 2>/dev/null || echo absent)"
PHP_FPM="$(ls /usr/sbin/php-fpm* 2>/dev/null | head -1 || true)"; PHP_FPM="${PHP_FPM:-absent}"
JAVA_V="$(ver_java)"
MYSQL_CLIENT="$(mysql --version 2>/dev/null || echo absent)"

PORT_CHECK() {
  local port="$1" label="$2"
  if have ss; then
    local out
    out="$(ss -lntp "sport = :$port" 2>/dev/null | sed -n '2,$p' || true)"
    if [ -n "$out" ]; then
      say "PORT $port ($label): TERPAKAI -> $out"
    else
      say "PORT $port ($label): KOSONG (aman dipakai)"
    fi
  else
    say "PORT $port ($label): ss tidak tersedia"
  fi
}

EXISTING_DIR="$(ls -ld /opt/kel02-dwo 2>/dev/null || echo absent)"

REPORT="$(cat <<EOF
KEL02 PREFLIGHT
HOSTNAME=$HOSTNAME_V
WHOAMI=$WHOAMI_V
UID=$(id -u)
OS=$OS_PRETTY ($OS_ID $OS_VERSION)
ARCH=$ARCH
KERNEL=$KERNEL
CPUS=$CPUS
MEM_MB=$MEM_MB
DISK_OPT=$DISK_OPT
CLOUDFLARED_ACTIVE=$CLOUDFLARED_ACTIVE
CLOUDFLARED_ENABLED=$CLOUDFLARED_ENABLED
APACHE_ACTIVE=$APACHE_ACTIVE
POSTGRES_ACTIVE=$POSTGRES_ACTIVE
PHP_CLI=$PHP_V
PHP_FPM=$PHP_FPM
JAVA=$JAVA_V
MYSQL_CLIENT=$MYSQL_CLIENT
EXISTING_KEL02_DIR=$EXISTING_DIR
EOF
)"

say "$REPORT"
PORT_CHECK 8081 'dashboard/API'
PORT_CHECK 8080 'Tomcat/Mondrian'
PORT_CHECK 3306 'MySQL (dedicated instance)'
PORT_CHECK 80 'existing Apache'
PORT_CHECK 5432 'existing PostgreSQL'

say ""
say "PHP modules (kel02 needs pdo_mysql, curl, mbstring, json, dom, xml, session, zip):"
if have php; then
  php -m 2>/dev/null | tr '\n' ' '; say ""
  for m in PDO pdo_mysql curl mbstring json dom xml session zip; do
    if php -m 2>/dev/null | grep -qx "$m"; then say "  OK   $m"; else say "  MISS $m"; fi
  done
else
  say "  php CLI tidak ditemukan"
fi

say ""
say "Existing listeners (loopback only matters for 8080/8081/3306):"
if have ss; then ss -lnt | sed -n '1,20p'; else say "ss tidak tersedia"; fi

say ""
say "Safety: this script made no changes."
say "Next: transfer the package with TRANSFER-KEL02-LXC.ps1, then run INSTALL-KEL02.sh in /opt/kel02-dwo/incoming."

if [ -n "$JSON_OUT" ]; then
  mkdir -p "$(dirname "$JSON_OUT")"
  {
    printf '{\n'
    printf '  "generated_at": "%s",\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    printf '  "hostname": "%s", "os": "%s", "arch": "%s", "cpus": "%s", "mem_mb": "%s",\n' "$HOSTNAME_V" "$OS_PRETTY" "$ARCH" "$CPUS" "$MEM_MB"
    printf '  "cloudflared": {"active": "%s", "enabled": "%s"},\n' "$CLOUDFLARED_ACTIVE" "$CLOUDFLARED_ENABLED"
    printf '  "apache2": "%s", "postgresql": "%s", "php": "%s",\n' "$APACHE_ACTIVE" "$POSTGRES_ACTIVE" "$PHP_V"
    printf '  "existing_kel02_dir": "%s"\n' "$(printf '%s' "$EXISTING_DIR" | sed 's/\\/\\\\/g; s/"/\\"/g')"
    printf '}\n'
  } > "$JSON_OUT"
  say "JSON report: $JSON_OUT"
fi
