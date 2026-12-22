#!/usr/bin/env bash
# Kelompok 02 - validate the imported DW against the canonical baseline.
# Usage: bash scripts/validate-database.sh [--db-password-file <f>] [--schema <name>]
#        [--host <h> --port <p>]
# Read-only: connects as kel02_local_olap_ro and checks every baseline figure.
# Connection defaults come from config/kel02.env: the isolated local instance
# (legacy) or an existing MySQL server (KEL02_DB_MODE=existing).
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
DB_PW_FILE=""
SCHEMA=adventureworks_dw_fp_final
RO_USER=kel02_local_olap_ro
HOST=""
PORT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --schema) SCHEMA="${2:-}"; shift ;;
    --host) HOST="${2:-}"; shift ;;
    --port) PORT="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
if [ -z "$DB_PW_FILE" ]; then
  # default: secret installed by configure.sh
  DB_PW_FILE="$APP_ROOT/private/mysql-ro.pw"
  [ -f "$DB_PW_FILE" ] || DB_PW_FILE="$APP_ROOT/shared/secrets/mysql-ro.pw"
fi
[ -f "$DB_PW_FILE" ] || { echo "--db-password-file wajib." >&2; exit 1; }

LIB_DB_CONFIG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-db-config.sh"
if [ -z "$HOST" ] || [ -z "$PORT" ]; then
  if [ -f "$LIB_DB_CONFIG" ]; then
    # shellcheck source=lib-db-config.sh
    . "$LIB_DB_CONFIG"
    if kel02_load_db_config 2>/dev/null; then
      HOST="${HOST:-$KEL02_DB_HOST}"; PORT="${PORT:-$KEL02_DB_PORT}"
    fi
  fi
fi
HOST="${HOST:-127.0.0.1}"; PORT="${PORT:-3306}"

# Legacy local instance uses the unix socket; an existing server uses TCP.
if [ "$HOST" = "127.0.0.1" ] || [ "$HOST" = "localhost" ] || [ "$HOST" = "::1" ]; then
  if [ -x "$APP_ROOT/runtime/mysql/bin/mysql" ]; then
    CLIENT="$APP_ROOT/runtime/mysql/bin/mysql"
  else
    CLIENT="$(command -v mysql || command -v mariadb || true)"
  fi
else
  CLIENT="$(command -v mysql || command -v mariadb || true)"
fi
[ -n "$CLIENT" ] && [ -x "$CLIENT" ] || { echo "Klien mysql tidak ditemukan." >&2; exit 1; }

RO_PW="$(tr -d '\r\n' < "$DB_PW_FILE")"
SOCK=/var/lib/kel02-mysql/mysql.sock
if [ -S "$SOCK" ] && { [ "$HOST" = "127.0.0.1" ] || [ "$HOST" = "localhost" ]; }; then
  q() { "$CLIENT" --protocol=socket --socket="$SOCK" -u "$RO_USER" -p"$RO_PW" -N -B "$SCHEMA" -e "$1" 2>/dev/null; }
else
  q() { "$CLIENT" --protocol=tcp --host="$HOST" --port="$PORT" -u "$RO_USER" -p"$RO_PW" -N -B "$SCHEMA" -e "$1" 2>/dev/null; }
fi

FAIL=0
check_eq() { # label expected actual
  if [ "$2" = "$3" ]; then printf '[DB-VALIDATE] OK    %-32s %s\n' "$1" "$3"
  else printf '[DB-VALIDATE] FAIL  %-32s expected=%s actual=%s\n' "$1" "$2" "$3"; FAIL=1; fi
}

FACT_ROWS="$(q 'SELECT COUNT(*) FROM v_online_sales_cube')"
DISTINCT_DETAILS="$(q 'SELECT COUNT(DISTINCT sales_detail_key) FROM v_online_sales_cube')"
ORDERS="$(q 'SELECT COUNT(DISTINCT sales_order_id) FROM v_online_sales_cube')"
UNITS="$(q 'SELECT COALESCE(SUM(order_qty),0) FROM v_online_sales_cube')"
REVENUE="$(q 'SELECT CAST(COALESCE(SUM(line_total),0) AS DECIMAL(20,4)) FROM v_online_sales_cube')"
CUSTOMERS="$(q 'SELECT COUNT(DISTINCT CASE WHEN customer_key <> -1 THEN customer_key END) FROM v_online_sales_cube')"
NO_RATE_ORDERS="$(q "SELECT COUNT(DISTINCT f.sales_order_id) FROM v_online_sales_cube f JOIN v_dim_currency_cube r ON r.currency_key=f.currency_key WHERE r.currency_rate_id=-1")"
NO_RATE_DETAILS="$(q "SELECT COUNT(*) FROM v_online_sales_cube f JOIN v_dim_currency_cube r ON r.currency_key=f.currency_key WHERE r.currency_rate_id=-1")"
PROMO="$(q 'SELECT CAST(COALESCE(SUM(estimated_promo_discount_value),0) AS DECIMAL(20,6)) FROM v_online_sales_cube')"
DUPES="$(q 'SELECT COUNT(*) FROM (SELECT sales_order_id,sales_detail_key,product_key,customer_key,order_qty,unit_price,line_total FROM v_online_sales_cube GROUP BY 1,2,3,4,5,6,7 HAVING COUNT(*)>1) d')"
MIN_DATE="$(q 'SELECT MIN(t.tanggal) FROM v_online_sales_cube f JOIN dim_tanggal t ON t.tanggal_key=f.tanggal_key')"
MAX_DATE="$(q 'SELECT MAX(t.tanggal) FROM v_online_sales_cube f JOIN dim_tanggal t ON t.tanggal_key=f.tanggal_key')"

check_eq "fact rows"            60398             "$FACT_ROWS"
check_eq "distinct details"     60398             "$DISTINCT_DETAILS"
check_eq "orders"              27659             "$ORDERS"
check_eq "units"               60398             "$UNITS"
check_eq "revenue"             "29358677.2207"   "$REVENUE"
check_eq "active customers"    18484             "$CUSTOMERS"
check_eq "orders w/o rate"     14860             "$NO_RATE_ORDERS"
check_eq "details w/o rate"    33400             "$NO_RATE_DETAILS"
check_eq "estimated promo"     "48530.236564"     "$PROMO"
check_eq "duplicate rows"      0                 "$DUPES"
check_eq "min date"            "2011-05-31"       "$MIN_DATE"
check_eq "max date"            "2014-06-30"       "$MAX_DATE"

# 2013 reference (filter tahun pada hierarki waktu)
Y2013_DETAILS="$(q 'SELECT COUNT(*) FROM v_online_sales_cube f JOIN dim_tanggal t ON t.tanggal_key=f.tanggal_key WHERE t.tahun=2013')"
Y2013_ORDERS="$(q 'SELECT COUNT(DISTINCT f.sales_order_id) FROM v_online_sales_cube f JOIN dim_tanggal t ON t.tanggal_key=f.tanggal_key WHERE t.tahun=2013')"
Y2013_REVENUE="$(q 'SELECT CAST(COALESCE(SUM(f.line_total),0) AS DECIMAL(20,4)) FROM v_online_sales_cube f JOIN dim_tanggal t ON t.tanggal_key=f.tanggal_key WHERE t.tahun=2013')"
check_eq "2013 details"       28959             "$Y2013_DETAILS"
check_eq "2013 orders"        12584             "$Y2013_ORDERS"
check_eq "2013 revenue"       "10732127.3300"   "$Y2013_REVENUE"

# Privacy: the public customer projection exposes pseudonyms only.
PSEUDO_OK="$(q "SELECT COUNT(*) FROM dim_customer_public WHERE customer_pseudonym LIKE 'Pelanggan %' OR customer_pseudonym='Unknown'")"
PUBLIC_ROWS="$(q 'SELECT COUNT(*) FROM dim_customer_public')"
check_eq "dim_customer_public rows" "$PUBLIC_ROWS" "$PSEUDO_OK"
ACS_PII="$(q "SELECT column_name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='dim_customer_public' AND column_name IN ('customer_name','account_number','city','province','country')" || true)"
check_eq "public tanpa PII"    ""    "$ACS_PII"

# Denied objects (expect errors)
deny() {
  local label="$1" sql="$2"
  if q "$sql" >/dev/null 2>&1; then printf '[DB-VALIDATE] FAIL  deny %s (query berhasil!)\n' "$label"; FAIL=1
  else printf '[DB-VALIDATE] OK    deny %-28s ditolak\n' "$label"; fi
}
deny "mysql.user"    'SELECT * FROM mysql.user LIMIT 1'
deny "dim_date"      'SELECT * FROM dim_date LIMIT 1'
deny "dim_customer"  'SELECT customer_name FROM dim_customer LIMIT 1'
deny "fact_online_sales" 'SELECT * FROM fact_online_sales LIMIT 1'
deny "CREATE TABLE"  'CREATE TABLE t_should_fail (x INT)'

if [ "$FAIL" -ne 0 ]; then echo "[DB-VALIDATE] HASIL: FAIL" >&2; exit 1; fi
echo "[DB-VALIDATE] HASIL: PASS - semua baseline cocok dengan database canonical."
