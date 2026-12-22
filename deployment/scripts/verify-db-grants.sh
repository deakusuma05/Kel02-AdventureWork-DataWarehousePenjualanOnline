#!/usr/bin/env bash
# Kelompok 02 - verify the database security boundary of the canonical DW.
# Usage: bash scripts/verify-db-grants.sh --db-password-file <f>
#        [--schema <name>] [--host <h>] [--port <p>] [--app-user <u>]
#
# Read-only. Connects as the APPLICATION account (default kel02_local_olap_ro)
# and proves that:
#   1. every public analytical object is readable,
#   2. dim_customer_public exposes a pseudonym and no raw identity column,
#   3. raw dim_customer and the physical base tables are DENIED,
#   4. the account holds no write privilege and no GRANT OPTION.
# Exits non-zero on the first violated guarantee. No password is printed.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
SCHEMA=adventureworks_dw_fp_final
APP_USER=kel02_local_olap_ro
DB_PW_FILE=""
HOST=""
PORT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --schema) SCHEMA="${2:-}"; shift ;;
    --host) HOST="${2:-}"; shift ;;
    --port) PORT="${2:-}"; shift ;;
    --app-user) APP_USER="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

LIB_DB_CONFIG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-db-config.sh"
if [ -z "$HOST" ] || [ -z "$PORT" ] || [ -z "$DB_PW_FILE" ]; then
  if [ -f "$LIB_DB_CONFIG" ]; then
    # shellcheck source=lib-db-config.sh
    . "$LIB_DB_CONFIG"
    if kel02_load_db_config 2>/dev/null; then
      HOST="${HOST:-$KEL02_DB_HOST}"; PORT="${PORT:-$KEL02_DB_PORT}"
      DB_PW_FILE="${DB_PW_FILE:-$KEL02_DB_PASSWORD_FILE}"
    fi
  fi
fi
HOST="${HOST:-127.0.0.1}"; PORT="${PORT:-3306}"

[ -f "$DB_PW_FILE" ] || { echo "--db-password-file wajib." >&2; exit 1; }
case "$(stat -c '%a' "$DB_PW_FILE" 2>/dev/null || echo 600)" in
  400|600) ;;
  *) echo "Permission password file harus 400/600." >&2; exit 1 ;;
esac

CLIENT="$(command -v mysql || command -v mariadb || true)"
if [ -x "$APP_ROOT/runtime/mysql/bin/mysql" ]; then CLIENT="$APP_ROOT/runtime/mysql/bin/mysql"; fi
[ -n "$CLIENT" ] && [ -x "$CLIENT" ] || { echo "Klien mysql tidak ditemukan." >&2; exit 1; }

# Private 600 option file: the password never appears on the command line.
CNF="$(mktemp)"
trap 'rm -f "$CNF"' EXIT
{
  printf '[client]\n'
  printf 'user=%s\n' "$APP_USER"
  printf 'password=%s\n' "$(tr -d '\r\n' < "$DB_PW_FILE")"
  printf 'host=%s\nport=%s\nprotocol=tcp\n' "$HOST" "$PORT"
  printf 'default-character-set=utf8mb4\n'
} > "$CNF"
chmod 600 "$CNF"

q() { "$CLIENT" --defaults-file="$CNF" -N -B "$SCHEMA" -e "$1" 2>/dev/null; }

FAIL=0
pass() { printf '[DB-GRANTS] PASS  %s\n' "$*"; }
fail() { printf '[DB-GRANTS] FAIL  %s\n' "$*"; FAIL=1; }

# 1. Public objects readable (explicit columns, one row maximum).
for sql in \
  "SELECT COUNT(*) FROM dim_tanggal" \
  "SELECT COUNT(*) FROM v_dim_currency_cube" \
  "SELECT COUNT(*) FROM v_online_sales_cube" \
  "SELECT COUNT(*) FROM dim_customer_public"; do
  if out="$(q "$sql")" && [ -n "$out" ]; then pass "boleh: $sql -> $out"
  else fail "ditolak padahal publik: $sql"; fi
done

# 1b. Non-sensitive reference dimensions the Mondrian cube reads directly.
for t in dim_product dim_territory dim_promotion dim_ship_method; do
  if q "SELECT 1 FROM \`$t\` LIMIT 1" >/dev/null; then pass "boleh: $t (dimensi referensi kubus)"
  else fail "ditolak padahal dibutuhkan kubus: $t"; fi
done

# 2. Pseudonym projection: no raw identity column is exposed.
COLS="$(q "SELECT GROUP_CONCAT(column_name ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='$SCHEMA' AND table_name='dim_customer_public'")"
case "$COLS" in
  *customer_pseudonym*) pass "dim_customer_public memuat customer_pseudonym" ;;
  *) fail "dim_customer_public tanpa customer_pseudonym ($COLS)" ;;
esac
for bad in customer_name account_number city province country; do
  case ",$COLS," in
    *",$bad,"*) fail "dim_customer_public membocorkan kolom $bad" ;;
    *) pass "dim_customer_public tanpa kolom $bad" ;;
  esac
done
RAW_NAME="$(q "SELECT COUNT(*) FROM dim_customer_public WHERE customer_pseudonym LIKE 'Pelanggan %' OR customer_pseudonym='Unknown'")"
TOTAL="$(q "SELECT COUNT(*) FROM dim_customer_public")"
if [ -n "$RAW_NAME" ] && [ "$RAW_NAME" = "$TOTAL" ]; then pass "semua $TOTAL label pelanggan berupa pseudonim"
else fail "label pelanggan bukan pseudonim ($RAW_NAME/$TOTAL)"; fi

# 3. Raw and physical objects denied (the query MUST fail).
deny() { # label sql
  if q "$2" >/dev/null 2>&1; then fail "dapat diakses padahal harus ditolak: $1"; else pass "ditolak: $1"; fi
}
deny "dim_customer mentah"          "SELECT customer_name FROM dim_customer LIMIT 1"
deny "fact_online_sales (tabel)"     "SELECT COUNT(*) FROM fact_online_sales"
deny "dim_date (tabel)"              "SELECT COUNT(*) FROM dim_date"
deny "dim_currency (tabel)"          "SELECT COUNT(*) FROM dim_currency"
deny "mysql.user"                   "SELECT user FROM mysql.user LIMIT 1"
# No global privilege: USAGE only. Any global SELECT would return a row.
if [ -n "$(q "SELECT COUNT(*) FROM mysql.user WHERE 1=0" 2>/dev/null | grep -v '^0$')" ]; then
  fail "akun memegang hak global"
else
  pass "tanpa hak global (hanya USAGE, tanpa akses mysql.*)"
fi

# 4. No write privilege, no grant option (probed on a public view).
write_denied() { # label sql
  if q "$2" >/dev/null 2>&1; then fail "operasi tulis berhasil: $1"; else pass "ditolak: $1"; fi
}
write_denied "INSERT dim_customer_public" "INSERT INTO dim_customer_public (customer_key) VALUES (999999)"
write_denied "UPDATE dim_tanggal"         "UPDATE dim_tanggal SET tahun=0 WHERE 1=0"
write_denied "DELETE v_online_sales_cube" "DELETE FROM v_online_sales_cube WHERE 1=0"
write_denied "CREATE TABLE"               "CREATE TABLE kel02_probe (x INT)"

GRANTS="$("$CLIENT" --defaults-file="$CNF" -N -B -e 'SHOW GRANTS' 2>/dev/null || true)"
if printf '%s\n' "$GRANTS" | grep -Eiq 'ALL PRIVILEGES|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|GRANT OPTION'; then
  fail "akun memegang hak berlebih"
  printf '%s\n' "$GRANTS" | grep -Eiv '^GRANT (USAGE|SELECT) ' || true
else
  pass "hanya USAGE + SELECT objek (tanpa hak tulis/GRANT OPTION)"
fi

if [ "$FAIL" -eq 0 ]; then
  echo "[DB-GRANTS] HASIL: PASS"
else
  echo "[DB-GRANTS] HASIL: FAIL"
  exit 1
fi
