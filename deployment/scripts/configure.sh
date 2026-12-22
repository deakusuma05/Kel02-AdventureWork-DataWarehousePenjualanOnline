#!/usr/bin/env bash
# Kelompok 02 - generate runtime configuration for the current release.
# Usage: sudo bash scripts/configure.sh --olap-password-file <f> --db-password-file <f>
#        [--public-host <h>] [--root-password-file <f>]
#        [--db-host <h> --db-port <p> --db-mode local|existing]
# Renders templates in config/ into /opt/kel02-dwo/config/ with restrictive
# permissions and installs the systemd units (not started here). In
# --db-mode existing the dedicated kel02-mysql unit is not installed because
# the data warehouse lives on an already running MySQL server.
# Passwords come ONLY from files and are never echoed.
# Apache2, PostgreSQL and cloudflared are never touched.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
OLAP_PW_FILE=""
DB_PW_FILE=""
ROOT_PW_FILE=""
PUBLIC_HOST=""
LAN_ADDRESS=""
DB_HOST=""
DB_PORT=""
DB_MODE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --olap-password-file) OLAP_PW_FILE="${2:-}"; shift ;;
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --root-password-file) ROOT_PW_FILE="${2:-}"; shift ;;
    --public-host) PUBLIC_HOST="${2:-}"; shift ;;
    --lan-address) LAN_ADDRESS="${2:-}"; shift ;;
    --db-host) DB_HOST="${2:-}"; shift ;;
    --db-port) DB_PORT="${2:-}"; shift ;;
    --db-mode) DB_MODE="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
[ -f "$OLAP_PW_FILE" ] || { echo "--olap-password-file wajib dan harus ada." >&2; exit 1; }
[ -f "$DB_PW_FILE" ] || { echo "--db-password-file wajib dan harus ada." >&2; exit 1; }

# Keep the previous target when an option is omitted (UPDATE mode re-renders
# configuration too): read the active kel02.env if it exists.
PREV_ENV="$APP_ROOT/config/kel02.env"
prev() { [ -f "$PREV_ENV" ] && sed -n "s/^$1=//p" "$PREV_ENV" | head -1; }
DB_MODE="${DB_MODE:-$(prev KEL02_DB_MODE)}"; DB_MODE="${DB_MODE:-local}"
DB_HOST="${DB_HOST:-$(prev DW_HOST)}"; DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-$(prev DW_PORT)}"; DB_PORT="${DB_PORT:-3306}"
# Keep the previous LAN address & public host when omitted (update re-renders config).
PUBLIC_HOST="${PUBLIC_HOST:-$(prev KEL02_ALLOWED_HOST)}"
LAN_ADDRESS="${LAN_ADDRESS:-$(prev KEL02_LAN_ADDRESS)}"
LAN_BIND=""
if [ -n "$LAN_ADDRESS" ]; then
  case "$LAN_ADDRESS" in
    ''|*[!0-9.]*) echo "IP LAN tidak valid: $LAN_ADDRESS" >&2; exit 2 ;;
  esac
  # Only RFC1918 private addresses may be bound (never a public IP or 0.0.0.0).
  if printf '%s' "$LAN_ADDRESS" | grep -Eq '^(10\.[0-9]{1,3}(\.[0-9]{1,3}){2}|192\.168\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3})$'; then
    LAN_BIND=" $LAN_ADDRESS"
  else
    echo "IP LAN harus alamat privat RFC1918 (diterima: $LAN_ADDRESS)" >&2; exit 2
  fi
fi
case "$DB_MODE" in local|existing) ;; *) echo "Mode database tidak dikenal: $DB_MODE" >&2; exit 2 ;; esac
case "$DB_HOST" in *[!A-Za-z0-9.:-]*) echo "Host database tidak valid: $DB_HOST" >&2; exit 2 ;; esac
case "$DB_PORT" in ''|*[!0-9]*) echo "Port database tidak valid: $DB_PORT" >&2; exit 2 ;; esac

log() { printf '[CONFIGURE] %s\n' "$*"; }
die() { printf '[CONFIGURE] FAIL: %s\n' "$*" >&2; exit 1; }

CURRENT="$APP_ROOT/current"
[ -d "$CURRENT" ] || CURRENT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CFG="$CURRENT/config"
[ -d "$CFG" ] || die "config/ tidak ditemukan di $CURRENT"

for f in "$OLAP_PW_FILE" "$DB_PW_FILE" ${ROOT_PW_FILE:+"$ROOT_PW_FILE"}; do
  perms="$(stat -c '%a' "$f")"
  case "$perms" in 400|600) ;; *) die "Permission $f harus 400/600 (sekarang $perms)." ;; esac
done

CONF="$APP_ROOT/config"
install -d -m 751 -o root -g root "$CONF"
install -d -m 750 -o root -g kel02-web  "$CONF/php" "$CONF/caddy"
install -d -m 750 -o root -g kel02-olap "$CONF/tomcat"
install -d -m 750 -o root -g kel02-db   "$CONF/mysql"
install -d -m 700 -o root -g root "$APP_ROOT/private"

# --- secrets --------------------------------------------------------------
# private/ is traversable by the service groups but each secret is only
# readable by the account that needs it (group 640 / 600 root).
install -d -m 751 -o root -g root "$APP_ROOT/private"
install -d -m 750 -o root -g kel02-web  "$APP_ROOT/private/web"
install -d -m 750 -o root -g kel02-olap "$APP_ROOT/private/olap"

# install_secret <mode> <owner> <group> <source> <destination>
# Idempotent: on an existing installation the LXC commonly passes the already
# installed file (e.g. /opt/kel02-dwo/private/mysql-root.pw) as the source.
# `install` refuses to copy a file onto itself ("are the same file"), which
# aborted configure.sh after the Git pull/backup/staging steps. When source and
# destination are the same file (same inode - also through the private/*.pw
# symlinks) only the ownership and permission are enforced; content is never
# re-read or rewritten.
install_secret() {
  local mode="$1" owner="$2" group="$3" src="$4" dst="$5"
  if [ -e "$dst" ] && [ "$src" -ef "$dst" ]; then
    chown "$owner:$group" "$dst"
    chmod "$mode" "$dst"
    log "Secret $(basename "$dst") sudah terpasang (source = destination); permission $mode dipastikan"
    return 0
  fi
  install -m "$mode" -o "$owner" -g "$group" "$src" "$dst"
}

install_secret 400 kel02-web  kel02-web  "$DB_PW_FILE"   "$APP_ROOT/private/web/mysql-ro.pw"
install_secret 400 kel02-olap kel02-olap "$OLAP_PW_FILE" "$APP_ROOT/private/olap/tomcat-olap.pw"
install_secret 400 kel02-olap kel02-olap "$DB_PW_FILE"   "$APP_ROOT/private/olap/mysql-ro.pw"
ln -sfn "$APP_ROOT/private/web/mysql-ro.pw" "$APP_ROOT/private/mysql-ro.pw"
ln -sfn "$APP_ROOT/private/olap/tomcat-olap.pw" "$APP_ROOT/private/tomcat-olap.pw"
[ -n "$ROOT_PW_FILE" ] && install_secret 600 root root "$ROOT_PW_FILE" "$APP_ROOT/private/mysql-root.pw"
log "Secret file dipasang (tidak ditampilkan)"

# --- tomcat-users.xml with salted SHA-256 digest ---------------------------
# Tomcat's stored format is  <salt>$<iterations>$<hex digest>  (see
# org.apache.catalina.realm.MessageDigestCredentialHandler.matchesSaltIterationsEncoded).
SALT="$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
ITER=1000
OLAP_PW="$(tr -d '\r\n' < "$OLAP_PW_FILE")"
HASH="$(python3 - "$SALT" "$OLAP_PW" "$ITER" <<'PY'
import hashlib, sys
# Must match Tomcat MessageDigestCredentialHandler (verified against the
# handler itself with a dummy password, see tests):
#   digest = SHA-256(salt + password)
#   repeated (iterations-1) times as SHA-256(previous digest)
salt = bytes.fromhex(sys.argv[1])
pw = sys.argv[2].encode()
h = hashlib.sha256(salt + pw).digest()
for _ in range(int(sys.argv[3]) - 1):
    h = hashlib.sha256(h).digest()
print(h.hex())
PY
)"
[ -n "$HASH" ] || die "Gagal membuat hash password."
cat > "$CONF/tomcat/tomcat-users.xml" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!-- Kelompok 02 - satu peran kel02-olap; password disimpan sebagai digest. -->
<tomcat-users xmlns="http://tomcat.apache.org/xml" version="1.0">
  <role rolename="kel02-olap"/>
  <user username="kel02-olap" password="$SALT\$$ITER\$$HASH" roles="kel02-olap"/>
</tomcat-users>
EOF
chown root:kel02-olap "$CONF/tomcat/tomcat-users.xml"; chmod 640 "$CONF/tomcat/tomcat-users.xml"

# --- render templates -----------------------------------------------------
render() { # render <template> <output> <group>
  local tpl="$1" out="$2" grp="$3"
  [ -f "$tpl" ] || die "Template tidak ditemukan: $tpl"
  sed -e "s|@APP_ROOT@|$APP_ROOT|g" \
      -e "s|@SHARED@|$APP_ROOT|g" \
      -e "s|@PUBLIC_HOST@|${PUBLIC_HOST:-kel02.invalid}|g" \
      -e "s|@LAN_BIND@|$LAN_BIND|g" \
      -e "s|@LAN_ADDRESS@|$LAN_ADDRESS|g" \
      -e "s|@DB_HOST@|$DB_HOST|g" \
      -e "s|@DB_PORT@|$DB_PORT|g" \
      -e "s|@DB_MODE@|$DB_MODE|g" "$tpl" > "$out"
  chown root:"$grp" "$out"; chmod 640 "$out"
}
render "$CFG/php-fpm-pool.conf.template" "$CONF/php/kel02-php-fpm.conf" kel02-web
render "$CFG/php.ini.template"           "$CONF/php/php.ini"            kel02-web
render "$CFG/tomcat-server.xml.template" "$CONF/tomcat/server.xml"     kel02-olap
render "$CFG/tomcat-setenv.sh.template"  "$CONF/tomcat/setenv.sh"      kel02-olap
render "$CFG/mysql-my.cnf.template"      "$CONF/mysql/my.cnf"          kel02-db
render "$CFG/Caddyfile.template"         "$CONF/caddy/Caddyfile"       kel02-web
render "$CFG/kel02-env.template"         "$CONF/kel02.env"             kel02-web
chmod 750 "$CONF/tomcat/setenv.sh" 2>/dev/null || true
# MySQL root client defaults (optional root password)
if [ -f "$APP_ROOT/private/mysql-root.pw" ]; then
  cat > "$CONF/mysql/root-client.cnf" <<EOF
[client]
user=root
password=$(cat "$APP_ROOT/private/mysql-root.pw")
socket=/var/lib/kel02-mysql/mysql.sock
EOF
  chown root:kel02-db "$CONF/mysql/root-client.cnf"; chmod 640 "$CONF/mysql/root-client.cnf"
fi

# --- copy into runtime where units expect them ----------------------------
RT="$APP_ROOT/runtime"
[ -d "$RT/tomcat-base/conf" ] && { cp -f "$CONF/tomcat/server.xml" "$RT/tomcat-base/conf/server.xml"; cp -f "$CONF/tomcat/setenv.sh" "$RT/tomcat/bin/setenv.sh"; cp -f "$CONF/tomcat/tomcat-users.xml" "$RT/tomcat-base/conf/tomcat-users.xml"; chmod 755 "$RT/tomcat/bin/setenv.sh"; chown kel02-olap:kel02-olap "$RT/tomcat-base/conf/server.xml" "$RT/tomcat-base/conf/tomcat-users.xml" "$RT/tomcat/bin/setenv.sh"; }
cp -f "$CONF/php/php.ini" "$RT/php/etc/php.ini" 2>/dev/null || true

# --- systemd units --------------------------------------------------------
UNITS="$CURRENT/systemd"
[ -d "$UNITS" ] || UNITS="$APP_ROOT/systemd"
if [ -d "$UNITS" ]; then
  UNITS_TO_INSTALL="kel02-php.service kel02-tomcat.service kel02-web.service"
  if [ "$DB_MODE" = local ]; then
    UNITS_TO_INSTALL="kel02-mysql.service $UNITS_TO_INSTALL"
  else
    log "Mode database existing: unit kel02-mysql tidak dipasang (server MySQL sudah berjalan di $DB_HOST:$DB_PORT)."
  fi
  mapfile -t UNIT_LIST <<< "$(printf '%s' "$UNITS_TO_INSTALL" | tr ' ' '\n')"
for u in "${UNIT_LIST[@]}"; do
  [ -n "$u" ] || continue
    [ -f "$UNITS/$u" ] || die "Unit $u tidak ada di $UNITS"
    install -m 644 -o root -g root "$UNITS/$u" "/etc/systemd/system/$u"
  done
  systemctl daemon-reload
  log "Unit systemd terpasang ($UNITS_TO_INSTALL), belum dijalankan"
else
  die "systemd/ tidak ditemukan."
fi

log "Konfigurasi dirender ke $CONF (tanpa menampilkan secret)"
log "Langkah berikutnya: scripts/import-database.sh"
