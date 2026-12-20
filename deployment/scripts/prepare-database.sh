#!/usr/bin/env bash
# Kelompok 02 - prepare an EXISTING MySQL database for the application.
# Usage: sudo bash scripts/prepare-database.sh --db-password-file <f>
#        [--admin-user <u>] [--admin-password-file <f>] [--schema <name>]
#        [--host <h> --port <p>]   (optional; default from config/kel02.env)
#
# Use this when the data warehouse was already imported (for example through
# phpMyAdmin) into an existing MySQL server. It NEVER creates, drops or
# re-imports the database and never writes to the base tables. It only:
#   - verifies the 8 base tables exist,
#   - creates the 10 analytical INVOKER views (idempotent CREATE OR REPLACE),
#   - (re)creates the closed read-only account kel02_local_olap_ro with the
#     object-level SELECT grants the application expects,
#   - runs the 12 baseline validations (scripts/validate-database.sh).
# The administrator account (default "root") is used ONLY for provisioning;
# PHP and Mondrian/JPivot always use the read-only account afterwards. The
# admin password comes from --admin-password-file or private/mysql-root.pw
# and is never printed or passed on the command line: it is written to a
# private 600 option file that is removed when the script exits.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
SCHEMA=adventureworks_dw_haura_bersih
RO_USER=kel02_local_olap_ro
DB_PW_FILE=""
ADMIN_USER="root"
ADMIN_PW_FILE=""
HOST=""
PORT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --admin-user) ADMIN_USER="${2:-}"; shift ;;
    --admin-password-file) ADMIN_PW_FILE="${2:-}"; shift ;;
    --schema) SCHEMA="${2:-}"; shift ;;
    --host) HOST="${2:-}"; shift ;;
    --port) PORT="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

log() { printf '[DB-PREP] %s\n' "$*"; }
die() { printf '[DB-PREP] FAIL: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root (otorisasi pemilik)."
[ "$SCHEMA" = adventureworks_dw_haura_bersih ] || die "Schema hanya adventureworks_dw_haura_bersih (canonical)."
[ -f "$DB_PW_FILE" ] || die "--db-password-file wajib."
case "$(stat -c '%a' "$DB_PW_FILE")" in 400|600) ;; *) die "Permission password file harus 400/600." ;; esac
RO_PW="$(tr -d '\r\n' < "$DB_PW_FILE")"
[ -n "$RO_PW" ] || die "Password file kosong."

if [ -n "$ADMIN_PW_FILE" ]; then
  [ -f "$ADMIN_PW_FILE" ] || die "--admin-password-file tidak ada."
  ADMIN_PW="$(tr -d '\r\n' < "$ADMIN_PW_FILE")"
elif [ -f "$APP_ROOT/private/mysql-root.pw" ]; then
  ADMIN_PW="$(tr -d '\r\n' < "$APP_ROOT/private/mysql-root.pw")"
else
  die "Password admin MySQL tidak tersedia: berikan --admin-password-file atau private/mysql-root.pw."
fi
[ -n "$ADMIN_PW" ] || die "Password admin kosong."
case "$ADMIN_USER" in ''|*[!A-Za-z0-9._-]*) die "Nama admin tidak valid: $ADMIN_USER" ;; esac

# Target host/port: explicit option, else config/kel02.env, else loopback.
if [ -z "$HOST" ] || [ -z "$PORT" ]; then
  # shellcheck source=lib-db-config.sh
  . "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-db-config.sh"
  if kel02_load_db_config 2>/dev/null; then
    HOST="${HOST:-$KEL02_DB_HOST}"; PORT="${PORT:-$KEL02_DB_PORT}"
  fi
fi
HOST="${HOST:-127.0.0.1}"; PORT="${PORT:-3306}"
case "$HOST" in *[!A-Za-z0-9.:-]*) die "Host tidak valid: $HOST" ;; esac
case "$PORT" in ''|*[!0-9]*) die "Port tidak valid: $PORT" ;; esac

CLIENT="$(command -v mysql || command -v mariadb || true)"
if [ -x "$APP_ROOT/runtime/mysql/bin/mysql" ]; then CLIENT="$APP_ROOT/runtime/mysql/bin/mysql"; fi
[ -n "$CLIENT" ] && [ -x "$CLIENT" ] || die "Klien mysql tidak ditemukan (pasang mysql-client atau sediakan runtime mysql)."

CURRENT="$APP_ROOT/current"
[ -d "$CURRENT" ] || CURRENT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TPL_DIR="$CURRENT/database"
[ -f "$TPL_DIR/views-invoker.sql.template" ] || die "Template view tidak ditemukan di $TPL_DIR"

# The admin password is NEVER passed on the command line (it would be
# visible in `ps`). It is written to a private 600 option file, removed on exit.
ADMIN_CNF="$(mktemp)"
trap 'rm -f "$ADMIN_CNF"' EXIT
{
  printf '[client]\n'
  printf 'user=%s\n' "$ADMIN_USER"
  printf 'password=%s\n' "$ADMIN_PW"
  printf 'host=%s\nport=%s\nprotocol=tcp\n' "$HOST" "$PORT"
  printf 'default-character-set=utf8mb4\n'
} > "$ADMIN_CNF"
chmod 600 "$ADMIN_CNF"
unset ADMIN_PW

admin_sql() {
  "$CLIENT" --defaults-file="$ADMIN_CNF" "$@"
}

log "Memeriksa koneksi admin ($ADMIN_USER) ke $HOST:$PORT ..."
admin_sql -N -e 'SELECT 1' >/dev/null 2>&1 || die "Tidak dapat terhubung sebagai $ADMIN_USER ke $HOST:$PORT."

# --- 1. The database must already exist with its base tables --------------
log "Memeriksa database existing $SCHEMA (TIDAK dibuat/diimpor ulang) ..."
EXISTS="$(admin_sql -N -B -e "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$SCHEMA';")"
[ "$EXISTS" = 1 ] || die "Database $SCHEMA belum ada. Impor kel02.sql melalui phpMyAdmin lebih dulu; skrip ini tidak membuat database."
for t in dim_mata_uang dim_metode_kirim dim_pelanggan dim_produk dim_promosi dim_tanggal dim_wilayah fact_penjualan_online; do
  n="$(admin_sql -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$SCHEMA' AND table_name='$t' AND table_type='BASE TABLE';")"
  [ "$n" = 1 ] || die "Tabel dasar $SCHEMA.$t tidak ditemukan (database belum diimpor lengkap?)."
done
log "8 tabel dasar ditemukan."

# --- 2. Analytical views (INVOKER) ----------------------------------------
log "Membuat 10 view analitik INVOKER (CREATE OR REPLACE, idempotent) ..."
sed "s/{{SCHEMA}}/$SCHEMA/g" "$TPL_DIR/views-invoker.sql.template" | admin_sql || die "Pembuatan view gagal."

# --- 3. Closed read-only account ------------------------------------------
log "Menyiapkan akun read-only $RO_USER (password dari file, tidak dicetak) ..."
RO_SQL_PW="${RO_PW//\'/\'\'}"
# The database may live on another server: besides localhost/127.0.0.1 the
# account is also created for this LXC's own source address, so the PHP API
# and Mondrian JDBC can connect across IP. Still read-only, object allowlist.
RO_HOSTS="localhost 127.0.0.1"
SRC_IP="$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1)"
if [ -n "$SRC_IP" ] && [ "$HOST" != 127.0.0.1 ] && [ "$HOST" != localhost ]; then
  RO_HOSTS="$RO_HOSTS $SRC_IP"
  log "Database di $HOST: akun juga dibuat untuk host sumber $SRC_IP (koneksi lintas IP)."
fi
mapfile -t RO_HOST_LIST <<< "$(printf '%s' "$RO_HOSTS" | tr ' ' '\n')"
for h in "${RO_HOST_LIST[@]}"; do
  [ -n "$h" ] || continue
  admin_sql -e "CREATE USER IF NOT EXISTS '$RO_USER'@'$h' IDENTIFIED BY '$RO_SQL_PW';"
  admin_sql -e "ALTER USER '$RO_USER'@'$h' IDENTIFIED BY '$RO_SQL_PW';"
  admin_sql -e "REVOKE ALL PRIVILEGES, GRANT OPTION FROM '$RO_USER'@'$h';" || true
  sed -e "s/{{SCHEMA}}/$SCHEMA/g" -e "s/{{ACCOUNT}}/'$RO_USER'@'$h'/g" \
    "$TPL_DIR/grants-readonly.sql.template" | admin_sql || die "Grant gagal untuk $h."
done

# --- 4. Baseline validation (12 figures) ---------------------------------
log "Menjalankan 12 baseline validasi ..."
bash "$CURRENT/scripts/validate-database.sh" --db-password-file "$DB_PW_FILE" \
  || die "Baseline validasi gagal (lihat output DB-VALIDATE di atas)."

log "Selesai. Database existing siap dipakai aplikasi (tidak ada data yang diimpor ulang)."
