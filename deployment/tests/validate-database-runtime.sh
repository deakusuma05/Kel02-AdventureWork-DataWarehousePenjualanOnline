#!/usr/bin/env bash
# Regression: validate-database.sh must really RUN the config-loading path.
# `bash -n` missed the original bug (`.lib_hint=` assigned a variable whose
# name started with a dot, then `[ -f "$.lib_hint" ]`), because it is a
# perfectly valid runtime command naming another variable.
#
# A stub mysql client records every invocation and can answer or fail a query,
# so this exercises: source lib-db-config.sh -> kel02_load_db_config -> HOST/
# PORT from kel02.env, the 12 baseline checks and the PASS/FAIL exit code.
set -euo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT="$D/scripts/validate-database.sh"
FAIL=0
pass() { echo "[TEST] PASS  $*"; }
fail() { echo "[TEST] FAIL  $*"; FAIL=1; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/app/config" "$TMP/bin"
# Fake installation root: validate-database.sh defaults to /opt/kel02-dwo, so
# the app root is passed through KEL02_APP_ROOT (honoured by lib-db-config.sh).
printf 'KEL02_DB_MODE=existing\nDW_HOST=10.20.30.40\nDW_PORT=3307\nDW_DATABASE=adventureworks_dw_fp_final\nDW_USER=kel02_local_olap_ro\n' \
  > "$TMP/app/config/kel02.env"
printf 'ro-secret\n' > "$TMP/ro.pw"; chmod 600 "$TMP/ro.pw"

# Stub mysql client: logs "host=.. port=.. sql=.." and returns canned answers.
cat > "$TMP/bin/mysql" <<'STUB'
#!/usr/bin/env bash
host="" port="" sql=""
while [ $# -gt 0 ]; do
  case "$1" in
    --host=*) host="${1#--host=}" ;;
    --port=*) port="${1#--port=}" ;;
    -e) shift; sql="$1" ;;
  esac
  shift
done
printf 'host=%s port=%s sql=%s\n' "$host" "$port" "$sql" >> "$STUB_LOG"
case "$sql" in
  # Order matters: match the most specific query text first (2013 joins,
  # then the currency join), because several queries share a COUNT(...).
  *"COUNT(*) FROM v_online_sales_cube f"*"t.tahun=2013"*) echo 28959 ;;
  *"COUNT(DISTINCT f.sales_order_id)"*"t.tahun=2013"*) echo 12584 ;;
  *"SUM(f.line_total)"*"t.tahun=2013"*) echo 10732127.3300 ;;
  *"COUNT(DISTINCT f.sales_order_id)"*"r.currency_rate_id=-1"*) echo 14860 ;;
  *"COUNT(*)"*"r.currency_rate_id=-1"*) echo 33400 ;;
  *"COUNT(DISTINCT sales_detail_key)"*) echo 60398 ;;
  *"COUNT(DISTINCT sales_order_id) FROM v_online_sales_cube"*) echo 27659 ;;
  *"SUM(order_qty)"*) echo 60398 ;;
  *"SUM(line_total),0) AS DECIMAL(20,4)) FROM v_online_sales_cube"*) echo 29358677.2207 ;;
  *"customer_key <> -1"*) echo 18484 ;;
  *"SUM(estimated_promo_discount_value)"*) echo 48530.236564 ;;
  *"HAVING COUNT(*)>1"*) echo 0 ;;
  *"MIN(t.tanggal)"*) echo 2011-05-31 ;;
  *"MAX(t.tanggal)"*) echo 2014-06-30 ;;
  *"FROM dim_customer_public WHERE customer_pseudonym LIKE"*) echo 92420 ;;
  *"COUNT(*) FROM dim_customer_public"*) echo 92420 ;;
  *"table_name='dim_customer_public' AND column_name IN"*) echo "" ;;
  *"COUNT(*) FROM v_online_sales_cube"*) echo 60398 ;;
  *) exit 1 ;;  # denied objects must fail
esac
STUB
chmod 755 "$TMP/bin/mysql"
export STUB_LOG="$TMP/queries.log"

set +e
PATH="$TMP/bin:$PATH" KEL02_APP_ROOT="$TMP/app" \
  bash "$SCRIPT" --db-password-file "$TMP/ro.pw" > "$TMP/out.txt" 2>&1
rc=$?
set -e

# 1. The config really was loaded: the stub saw the kel02.env host/port, not
#    the 127.0.0.1:3306 default. This is exactly what the old bug broke.
if grep -q 'host=10.20.30.40 port=3307' "$STUB_LOG" 2>/dev/null; then
  pass "lib-db-config.sh di-source: host/port dari kel02.env (10.20.30.40:3307)"
else
  fail "host/port kel02.env tidak dipakai (baris log: $(head -1 "$STUB_LOG" 2>/dev/null))"
fi
# 2. No "No such file or directory" runtime error.
if grep -q 'No such file or directory' "$TMP/out.txt"; then
  fail "masih ada error runtime: $(grep 'No such file or directory' "$TMP/out.txt" | head -1)"
else
  pass "tidak ada error 'No such file or directory'"
fi
# 3. All 12 baseline labels were evaluated (none skipped).
n=0
for label in "fact rows" "distinct details" "orders" "units" "revenue" "active customers" \
             "orders w/o rate" "details w/o rate" "estimated promo" "duplicate rows" \
             "min date" "max date"; do
  grep -q "\[DB-VALIDATE\].*$label" "$TMP/out.txt" && n=$((n+1))
done
[ "$n" -eq 12 ] && pass "12 baseline validasi dieksekusi" || fail "hanya $n/12 baseline yang dieksekusi"
# 4. With matching data + denied objects the script reports PASS and exits 0.
if [ "$rc" -eq 0 ] && grep -q 'HASIL: PASS' "$TMP/out.txt"; then
  pass "data cocok -> HASIL PASS, exit 0"
else
  fail "expected PASS/exit 0, got exit $rc: $(grep -E 'FAIL|HASIL' "$TMP/out.txt" | head -3)"
  echo "--- output validate-database.sh ---"; cat "$TMP/out.txt"; echo "--- akhir ---"
fi
# 5. A wrong baseline is still detected (checks are not bypassed): make the
#    fact count wrong and expect FAIL + non-zero exit.
perl -i -pe 's/echo 60398 ;;/echo 60000 ;;/' "$TMP/bin/mysql"
: > "$STUB_LOG"
set +e
PATH="$TMP/bin:$PATH" KEL02_APP_ROOT="$TMP/app" \
  bash "$SCRIPT" --db-password-file "$TMP/ro.pw" > "$TMP/out2.txt" 2>&1
rc2=$?
set -e
if [ "$rc2" -ne 0 ] && grep -q 'fact rows' "$TMP/out2.txt" && grep -q 'FAIL' "$TMP/out2.txt"; then
  pass "baseline salah -> FAIL, exit $rc2 (validasi tidak dilewati)"
else
  fail "baseline salah tidak terdeteksi (exit $rc2)"
fi

[ "$FAIL" -eq 0 ] && { echo "[TEST] Ringkasan: validate-database runtime OK"; exit 0; }
echo "[TEST] Ringkasan: validate-database runtime GAGAL"; exit 1
