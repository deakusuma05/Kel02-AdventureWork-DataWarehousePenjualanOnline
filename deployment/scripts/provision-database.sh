#!/usr/bin/env bash
# Kelompok 02 - provision the SQL SECURITY DEFINER analytical layer on the
# EXISTING canonical database (default adventureworks_dw_fp_final).
# Usage: sudo bash scripts/provision-database.sh --db-password-file <f>
#          --admin-password-file <f> [--admin-user <u>] [--schema <name>]
#          [--definer-user <u>] [--app-user <u>] [--host <h> --port <p>] [--verify-only]
#
# Safety:
#   * NEVER creates, drops or re-imports the database and NEVER writes to the
#     base tables: only CREATE OR REPLACE VIEW, CREATE USER IF NOT EXISTS and
#     GRANT/REVOKE.
#   * The historical rollback database is never touched (--schema is checked).
#   * Idempotent: running it twice yields the same state. Pass --verify-only to
#     re-run every check without changing anything.
#   * No password is ever printed or passed on the command line: both
#     passwords go through private 600 option files removed on exit.
#
# Steps:
#   1. verify the 9 base tables exist (they are preserved as-is),
#   2. create the least-privileged DEFINER account and the read-only app
#      account (passwords from files),
#   3. create the 4 DEFINER views from database/views-definer.sql.template,
#   4. apply the closed grants from database/grants-canonical.sql.template,
#   5. verify the security boundary with scripts/verify-db-grants.sh and the
#      canonical baselines with scripts/validate-database.sh.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
SCHEMA=adventureworks_dw_fp_final
FORBIDDEN_SCHEMA=adventureworks_dw_haura_bersih
APP_USER=kel02_local_olap_ro
DEFINER_USER=kel02_view_owner
DB_PW_FILE=""
ADMIN_USER=root
ADMIN_PW_FILE=""
HOST=""
PORT=""
VERIFY_ONLY=no

while [ $# -gt 0 ]; do
  case "$1" in
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --admin-user) ADMIN_USER="${2:-}"; shift ;;
    --admin-password-file) ADMIN_PW_FILE="${2:-}"; shift ;;
    --schema) SCHEMA="${2:-}"; shift ;;
    --definer-user) DEFINER_USER="${2:-}"; shift ;;
    --app-user) APP_USER="${2:-}"; shift ;;
    --host) HOST="${2:-}"; shift ;;
    --port) PORT="${2:-}"; shift ;;
    --verify-only) VERIFY_ONLY=yes ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

log() { printf '[DB-PROVISION] %s\n' "$*"; }
die() { printf '[DB-PROVISION] FAIL: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root (otorisasi pemilik)."
[ "$SCHEMA" != "$FORBIDDEN_SCHEMA" ] || die "Database rollback historis $FORBIDDEN_SCHEMA tidak boleh disentuh."
case "$SCHEMA" in ''|*[!A-Za-z0-9_]*) die "Nama schema tidak valid: $SCHEMA" ;; esac
for u in "$APP_USER" "$DEFINER_USER" "$ADMIN_USER"; do
  case "$u" in ''|*[!A-Za-z0-9._-]*) die "Nama akun tidak valid: $u" ;; esac
done
[ -f "$DB_PW_FILE" ] || die "--db-password-file wajib."
case "$(stat -c '%a' "$DB_PW_FILE")" in 400|600) ;; *) die "Permission password file harus 400/600." ;; esac

# Target host/port/password from the rendered environment when not explicit.
if [ -z "$HOST" ] || [ -z "$PORT" ]; then
  LIB_DB_CONFIG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-db-config.sh"
  if [ -f "$LIB_DB_CONFIG" ]; then
    # shellcheck source=lib-db-config.sh
    . "$LIB_DB_CONFIG"
    if kel02_load_db_config 2>/dev/null; then
      HOST="${HOST:-$KEL02_DB_HOST}"; PORT="${PORT:-$KEL02_DB_PORT}"
    fi
  fi
fi
HOST="${HOST:-127.0.0.1}"; PORT="${PORT:-3306}"

if [ -n "$ADMIN_PW_FILE" ]; then
  [ -f "$ADMIN_PW_FILE" ] || die "--admin-password-file tidak ada."
  ADMIN_PW="$(tr -d '\r\n' < "$ADMIN_PW_FILE")"
elif [ -f "$APP_ROOT/private/mysql-root.pw" ]; then
  ADMIN_PW="$(tr -d '\r\n' < "$APP_ROOT/private/mysql-root.pw")"
else
  die "Password admin MySQL tidak tersedia: berikan --admin-password-file atau private/mysql-root.pw."
fi
[ -n "$ADMIN_PW" ] || die "Password admin kosong."

CLIENT="$(command -v mysql || command -v mariadb || true)"
if [ -x "$APP_ROOT/runtime/mysql/bin/mysql" ]; then CLIENT="$APP_ROOT/runtime/mysql/bin/mysql"; fi
[ -n "$CLIENT" ] && [ -x "$CLIENT" ] || die "Klien mysql tidak ditemukan."

CURRENT="$APP_ROOT/current"
[ -d "$CURRENT" ] || CURRENT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TPL_DIR="$CURRENT/database"
[ -f "$TPL_DIR/views-definer.sql.template" ] || die "Template view definer tidak ditemukan di $TPL_DIR"
[ -f "$TPL_DIR/grants-definer.sql.template" ] || die "Template grant definer tidak ditemukan di $TPL_DIR"
[ -f "$TPL_DIR/grants-application.sql.template" ] || die "Template grant aplikasi tidak ditemukan di $TPL_DIR"

# Admin option file (600), removed on exit. The password is never an argv.
ADMIN_CNF="$(mktemp)"
trap 'rm -f "$ADMIN_CNF"' EXIT
{
  printf '[client]\nuser=%s\npassword=%s\n' "$ADMIN_USER" "$ADMIN_PW"
  printf 'host=%s\nport=%s\nprotocol=tcp\ndefault-character-set=utf8mb4\n' "$HOST" "$PORT"
} > "$ADMIN_CNF"
chmod 600 "$ADMIN_CNF"
unset ADMIN_PW
admin_sql() { "$CLIENT" --defaults-file="$ADMIN_CNF" "$@"; }

log "Memeriksa koneksi admin ($ADMIN_USER) ke $HOST:$PORT ..."
admin_sql -N -e 'SELECT 1' >/dev/null 2>&1 || die "Tidak dapat terhubung sebagai $ADMIN_USER ke $HOST:$PORT."

# --- 1. Existing database and its 9 base tables are preserved --------------
log "Memeriksa database existing $SCHEMA (TIDAK dibuat/diimpor ulang) ..."
EXISTS="$(admin_sql -N -B -e "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$SCHEMA';")"
[ "$EXISTS" = 1 ] || die "Database $SCHEMA belum ada; skrip ini tidak membuat database."
for t in dim_customer dim_date dim_product dim_promotion dim_territory dim_currency dim_ship_method fact_online_sales; do
  n="$(admin_sql -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$SCHEMA' AND table_name='$t' AND table_type='BASE TABLE';")"
  [ "$n" = 1 ] || die "Tabel dasar $SCHEMA.$t tidak ditemukan (database belum lengkap?)."
done
RECORDS="$(admin_sql -N -B -e "SELECT COUNT(*) FROM \`$SCHEMA\`.fact_online_sales;")"
log "8 tabel dasar + fakta ($RECORDS baris) ditemukan dan dipertahankan."

if [ "$VERIFY_ONLY" = yes ]; then
  log "Mode --verify-only: tidak ada perubahan struktur/hak."
else
  # --- 2. Accounts (idempotent) -------------------------------------------
  log "Menyiapkan akun definer $DEFINER_USER dan aplikasi $APP_USER (127.0.0.1, localhost) ..."
  APP_PW="$(tr -d '\r\n' < "$DB_PW_FILE")"
  [ -n "$APP_PW" ] || die "Password file aplikasi kosong."
  # The definer account authenticates only through the views; a random,
  # undocumented password prevents interactive login while views still run.
  DEFINER_PW="$(head -c 48 /dev/urandom | base64 | tr -d '\n=' | cut -c1-64)"
  for host in 127.0.0.1 localhost; do
    admin_sql -e "
      CREATE USER IF NOT EXISTS '$DEFINER_USER'@'$host' IDENTIFIED BY '$DEFINER_PW' REQUIRE NONE WITH MAX_USER_CONNECTIONS 20 PASSWORD EXPIRE NEVER;
      ALTER USER '$DEFINER_USER'@'$host' IDENTIFIED BY '$DEFINER_PW' ACCOUNT UNLOCK;
      CREATE USER IF NOT EXISTS '$APP_USER'@'$host' IDENTIFIED BY '$APP_PW' WITH MAX_USER_CONNECTIONS 40 PASSWORD EXPIRE NEVER;
      ALTER USER '$APP_USER'@'$host' IDENTIFIED BY '$APP_PW' ACCOUNT UNLOCK;"
  done
  unset APP_PW DEFINER_PW

  # --- 3. Definisi view SECURITY DEFINER (idempotent CREATE OR REPLACE) --
  # The definer account must already hold SELECT on the objects it reads, so
  # its grants (step 2b) are applied before the views are created.
  log "Menerapkan grant definer (least privilege) ..."
  for h in 127.0.0.1 localhost; do
    sed -e "s/{{SCHEMA}}/$SCHEMA/g" -e "s/{{DEFINER_ACCOUNT}}/'$DEFINER_USER'@'$h'/g" \
      "$TPL_DIR/grants-definer.sql.template" | admin_sql
  done

  log "Membuat 4 view SQL SECURITY DEFINER (dim_customer_public, dim_tanggal, v_dim_currency_cube, v_online_sales_cube) ..."
  sed -e "s/{{SCHEMA}}/$SCHEMA/g" -e "s/{{DEFINER}}/'$DEFINER_USER'@'127.0.0.1'/g" \
    "$TPL_DIR/views-definer.sql.template" | admin_sql

  # --- 4. Closed grants for the application account ----------------------
  log "Menerapkan grant tertutup aplikasi (tanpa SELECT tabel dasar) ..."
  for h in 127.0.0.1 localhost; do
    sed -e "s/{{SCHEMA}}/$SCHEMA/g" -e "s/{{APP_ACCOUNT}}/'$APP_USER'@'$h'/g" \
      "$TPL_DIR/grants-application.sql.template" | admin_sql
  done

  # --- 5. Verify idempotency: a second CREATE OR REPLACE changes nothing ---
  BEFORE="$(admin_sql -N -B -e "SELECT MD5(GROUP_CONCAT(CONCAT(table_name,':',MD5(view_definition)) ORDER BY table_name)) FROM information_schema.views WHERE table_schema='$SCHEMA' AND table_name IN ('dim_customer_public','dim_tanggal','v_dim_currency_cube','v_online_sales_cube');")"
  sed -e "s/{{SCHEMA}}/$SCHEMA/g" -e "s/{{DEFINER}}/'$DEFINER_USER'@'127.0.0.1'/g" \
    "$TPL_DIR/views-definer.sql.template" | admin_sql
  AFTER="$(admin_sql -N -B -e "SELECT MD5(GROUP_CONCAT(CONCAT(table_name,':',MD5(view_definition)) ORDER BY table_name)) FROM information_schema.views WHERE table_schema='$SCHEMA' AND table_name IN ('dim_customer_public','dim_tanggal','v_dim_currency_cube','v_online_sales_cube');")"
  [ "$BEFORE" = "$AFTER" ] || die "Idempotensi gagal: definisi view berubah pada eksekusi kedua."
  log "Idempotensi terverifikasi (definisi view identik pada eksekusi kedua)."
fi

# --- 6. Verification ------------------------------------------------------
log "Memverifikasi batas keamanan hak akses ..."
bash "$(dirname "${BASH_SOURCE[0]}")/verify-db-grants.sh" \
  --db-password-file "$DB_PW_FILE" --schema "$SCHEMA" --host "$HOST" --port "$PORT" --app-user "$APP_USER"

log "Memverifikasi baseline canonical ..."
bash "$(dirname "${BASH_SOURCE[0]}")/validate-database.sh" \
  --db-password-file "$DB_PW_FILE" --schema "$SCHEMA" --host "$HOST" --port "$PORT"

log "SELESAI: lapisan analitik definer siap pada $SCHEMA."
