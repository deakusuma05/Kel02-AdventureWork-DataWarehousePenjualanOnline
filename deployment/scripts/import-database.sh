#!/usr/bin/env bash
# Kelompok 02 - initialize the dedicated MySQL instance and import the DW,
# or prepare an EXISTING database that was imported separately.
# Usage: sudo bash scripts/import-database.sh [--dump <file>] [--db-password-file <f>]
#        [--root-password-file <f>] [--schema <name>] [--existing-db]
#
# - Uses ONLY the isolated MySQL runtime in /opt/kel02-dwo/runtime/mysql and the
#   kel02-mysql.service instance (loopback 127.0.0.1:3306). Never touches a
#   system MySQL/MariaDB/PostgreSQL.
# - Imports the private base-table dump, then creates the INVOKER analytical
#   views and the closed read-only account (explicitly authorized by running
#   this installer as root).
# - With --existing-db (or KEL02_DB_MODE=existing) it does NOT start a local
#   instance and does NOT import anything: the database already exists (e.g.
#   imported through phpMyAdmin). Only views, read-only grants and the 12
#   baseline validations are applied via scripts/prepare-database.sh.
# - The MySQL root password is read from --root-password-file, else from
#   /opt/kel02-dwo/private/mysql-root.pw, else generated and stored there.
# - Passwords are never printed.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
RUNTIME="$APP_ROOT/runtime"
MYSQL_BIN="$RUNTIME/mysql"
DATA_DIR=/var/lib/kel02-mysql
SOCK="$DATA_DIR/mysql.sock"
DUMP=""
DB_PW_FILE=""
ROOT_PW_FILE=""
ADMIN_USER="root"
SCHEMA=adventureworks_dw_fp_final
RO_USER=kel02_local_olap_ro
EXISTING_DB="${KEL02_DB_MODE:-local}"

while [ $# -gt 0 ]; do
  case "$1" in
    --dump) DUMP="${2:-}"; shift ;;
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --root-password-file) ROOT_PW_FILE="${2:-}"; shift ;;
    --admin-user) ADMIN_USER="${2:-}"; shift ;;
    --schema) SCHEMA="${2:-}"; shift ;;
    --existing-db) EXISTING_DB=existing ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root (otorisasi pemilik)." >&2; exit 1; }
[ "$SCHEMA" != adventureworks_dw_haura_bersih ] || { echo "Database rollback historis adventureworks_dw_haura_bersih tidak boleh disentuh." >&2; exit 1; }
[ -f "$DB_PW_FILE" ] || { echo "--db-password-file wajib." >&2; exit 1; }

# --- existing database mode: never create/drop/re-import ------------------
if [ "$EXISTING_DB" = existing ]; then
  CURRENT="$APP_ROOT/current"
  [ -d "$CURRENT" ] || CURRENT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  ARGS=(--db-password-file "$DB_PW_FILE" --schema "$SCHEMA" --admin-user "$ADMIN_USER")
  [ -n "$ROOT_PW_FILE" ] && ARGS+=(--admin-password-file "$ROOT_PW_FILE")
  exec bash "$CURRENT/scripts/prepare-database.sh" "${ARGS[@]}"
fi

[ -f "$DUMP" ] || { echo "--dump wajib dan harus ada (atau gunakan --existing-db)." >&2; exit 1; }
[ -x "$MYSQL_BIN/bin/mysqld" ] || { echo "Runtime MySQL tidak ada: $MYSQL_BIN (jalankan install.sh --fetch-runtime)." >&2; exit 1; }

log() { printf '[DB-IMPORT] %s\n' "$*"; }
die() { printf '[DB-IMPORT] FAIL: %s\n' "$*" >&2; exit 1; }

CURRENT="$APP_ROOT/current"
[ -d "$CURRENT" ] || CURRENT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TPL_DIR="$CURRENT/database"
[ -f "$TPL_DIR/views-invoker.sql.template" ] || die "Template view tidak ditemukan di $TPL_DIR"

CLIENT="$MYSQL_BIN/bin/mysql"
MYSQLD="$MYSQL_BIN/bin/mysqld"
RO_PW="$(tr -d '\r\n' < "$DB_PW_FILE")"
[ -n "$RO_PW" ] || die "Password file kosong."
[ "$(stat -c '%a' "$DB_PW_FILE")" = 600 ] || [ "$(stat -c '%a' "$DB_PW_FILE")" = 400 ] || die "Permission password file harus 400/600."

# --- root password --------------------------------------------------------
ROOT_PW=""
if [ -n "$ROOT_PW_FILE" ]; then
  [ -f "$ROOT_PW_FILE" ] || die "--root-password-file tidak ada."
  ROOT_PW="$(tr -d '\r\n' < "$ROOT_PW_FILE")"
elif [ -f "$APP_ROOT/private/mysql-root.pw" ]; then
  ROOT_PW="$(tr -d '\r\n' < "$APP_ROOT/private/mysql-root.pw")"
fi
GENERATED_ROOT_PW=no
if [ -z "$ROOT_PW" ]; then
  ROOT_PW="$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-28)"
  printf '%s\n' "$ROOT_PW" > "$APP_ROOT/private/mysql-root.pw"
  chown root:root "$APP_ROOT/private/mysql-root.pw"; chmod 600 "$APP_ROOT/private/mysql-root.pw"
  GENERATED_ROOT_PW=yes
  log "Password root MySQL dibuat dan disimpan di private/mysql-root.pw (tidak ditampilkan)."
fi
ROOT_SQL_PW="${ROOT_PW//\'/\'\'}"

ro_sql() {
  if [ -n "$ROOT_PW" ]; then "$CLIENT" --protocol=socket --socket="$SOCK" --user=root --password="$ROOT_PW" "$@"
  else "$CLIENT" --protocol=socket --socket="$SOCK" --user=root "$@"; fi
}
root_reachable() { ro_sql -N -e 'SELECT 1' >/dev/null 2>&1; }

# --- datadir --------------------------------------------------------------
install -d -m 750 -o kel02-db -g kel02-db "$DATA_DIR"
if [ ! -d "$DATA_DIR/mysql" ]; then
  log "Inisialisasi datadir MySQL ($DATA_DIR)..."
  "$MYSQLD" --no-defaults --initialize-insecure --user=kel02-db \
    --datadir="$DATA_DIR" --basedir="$MYSQL_BIN" --log-error="$APP_ROOT/logs/mysql/mysqld-init.err" \
    || die "Inisialisasi MySQL gagal (lihat $APP_ROOT/logs/mysql/mysqld-init.err)."
  log "Datadir diinisialisasi."
fi

# --- start the dedicated instance ----------------------------------------
# Preferred: the kel02-mysql.service unit (systemd). Fallback: a temporary
# mysqld for hosts without systemd.
START_KIND=none
if [ -S "$SOCK" ] && root_reachable; then
  START_KIND=existing
elif [ -f /etc/systemd/system/kel02-mysql.service ] && command -v systemctl >/dev/null 2>&1; then
  log "Menjalankan kel02-mysql.service ..."
  systemctl start kel02-mysql.service || die "kel02-mysql.service gagal start: $(journalctl -u kel02-mysql.service -n 10 --no-pager 2>/dev/null | tail -5)"
  START_KIND=service
else
  log "Menjalankan instance MySQL sementara (socket $SOCK)..."
  "$MYSQLD" --no-defaults --daemonize --user=kel02-db --datadir="$DATA_DIR" --basedir="$MYSQL_BIN" \
    --socket="$SOCK" --pid-file="$DATA_DIR/mysqld.pid" --log-error="$APP_ROOT/logs/mysql/mysqld-import.err" \
    --bind-address=127.0.0.1 --port=3306 --mysqlx=OFF \
    || die "MySQL gagal start (lihat $APP_ROOT/logs/mysql/mysqld-import.err)."
  START_KIND=temp
fi
for i in $(seq 1 45); do [ -S "$SOCK" ] && break; sleep 1; done
[ -S "$SOCK" ] || die "Socket MySQL tidak muncul."

# Set the root password when the fresh datadir still has an empty password.
if ! root_reachable; then
  "$CLIENT" --protocol=socket --socket="$SOCK" --user=root -e "ALTER USER 'root'@'localhost' IDENTIFIED BY '$ROOT_SQL_PW';" \
    || die "Tidak dapat mengatur password root MySQL (password lama tidak cocok?)."
  root_reachable || die "Root MySQL tidak dapat terhubung setelah password diatur."
  log "Password root MySQL diatur."
fi

# --- import dump ----------------------------------------------------------
log "Mengimpor dump base table..."
ro_sql -e "CREATE DATABASE IF NOT EXISTS \`$SCHEMA\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
ro_sql "$SCHEMA" < "$DUMP" || die "Impor dump gagal."

# --- backup (before views/grants are changed) ------------------------------
TS="$(date -u +%Y%m%dT%H%M%SZ)"
BK="$APP_ROOT/backups/pre-import-${SCHEMA}-${TS}.sql.gz"
log "Backup database: $BK"
"$MYSQL_BIN/bin/mysqldump" --protocol=socket --socket="$SOCK" --user=root --password="$ROOT_PW" \
  --single-transaction --routines=false --events=false --databases "$SCHEMA" 2>/dev/null | gzip -9 > "$BK" \
  || { log "PERINGATAN: backup gagal (bukan penghalang impor)."; rm -f "$BK"; }
if [ -f "$BK" ]; then ( cd "$APP_ROOT/backups" && sha256sum "$(basename "$BK")" > "$(basename "$BK").sha256" ); fi

# --- views (INVOKER) ------------------------------------------------------
log "Membuat view analitik INVOKER..."
sed "s/{{SCHEMA}}/$SCHEMA/g" "$TPL_DIR/views-invoker.sql.template" | ro_sql "$SCHEMA" || die "Pembuatan view gagal."

# --- read-only accounts ---------------------------------------------------
log "Menyiapkan akun read-only $RO_USER (password dari file, tidak dicetak)..."
for host in localhost 127.0.0.1; do
  ro_sql -e "CREATE USER IF NOT EXISTS '$RO_USER'@'$host' IDENTIFIED BY '$RO_PW';"
  ro_sql -e "ALTER USER '$RO_USER'@'$host' IDENTIFIED BY '$RO_PW';"
  ro_sql -e "REVOKE ALL PRIVILEGES, GRANT OPTION FROM '$RO_USER'@'$host';" || true
  sed -e "s/{{SCHEMA}}/$SCHEMA/g" -e "s/{{ACCOUNT}}/'$RO_USER'@'$host'/g" \
    "$TPL_DIR/grants-readonly.sql.template" | ro_sql || die "Grant gagal untuk $host."
done

# The temporary instance must not keep port 3306 once systemd owns it.
if [ "$START_KIND" = temp ]; then
  log "Menghentikan instance sementara (kel02-mysql.service akan menjalankannya)."
  ro_sql -e 'SHUTDOWN' 2>/dev/null || "$MYSQL_BIN/bin/mysqladmin" --protocol=socket --socket="$SOCK" -u root ${ROOT_PW:+--password="$ROOT_PW"} shutdown 2>/dev/null || true
elif [ "$START_KIND" = service ]; then
  log "kel02-mysql.service tetap berjalan untuk validasi."
fi

log "Impor selesai. Langkah berikutnya: scripts/validate-database.sh"
