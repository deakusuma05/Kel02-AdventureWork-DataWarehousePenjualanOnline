#!/usr/bin/env bash
# Kelompok 02 - regression test: PHP PDO API, dashboard assets, native JPivot.
# Usage: bash scripts/regression-test.sh [--json <file>]
# Read-only against the running local stack. Exits non-zero on any failure.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
WEB=http://127.0.0.1:8081
TC=http://127.0.0.1:8080
JSON_OUT=""
[ "${1:-}" = "--json" ] && JSON_OUT="${2:-}"
FAIL=0
TOTAL=0
pass() { TOTAL=$((TOTAL+1)); printf '[REGRESS] PASS  %s\n' "$*"; }
fail() { TOTAL=$((TOTAL+1)); FAIL=$((FAIL+1)); printf '[REGRESS] FAIL  %s\n' "$*"; }
check_contains() { # label haystack needle
  if printf '%s' "$2" | grep -qF -- "$3"; then pass "$1"; else fail "$1 (tidak memuat: $3)"; fi
}
login_page() { printf '%s' "$1" | grep -qi 'j_security_check'; }

# --- dashboard page & assets ----------------------------------------------
CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$WEB/")"; [ "$CODE" = 200 ] && pass "dashboard index 200" || fail "dashboard index $CODE"
HTML="$(curl -s --max-time 5 "$WEB/")"
check_contains "index memuat k02 dashboard" "$HTML" "k02"
for a in k02-enterprise.css dashboard.css dashboard.js k02-pb.js; do
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$WEB/assets/$a")"
  [ "$CODE" = 200 ] && pass "asset $a 200" || fail "asset $a $CODE"
done
for pg in /analysis/ /eksplorasi/; do
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$WEB$pg")"
  [ "$CODE" = 200 ] && pass "halaman $pg 200" || fail "halaman $pg $CODE"
done
PB03="$(curl -s --max-time 10 "$WEB/api/pb.php?q=pelanggan_top")"
check_contains "api pb pelanggan_top pseudonym" "$PB03" 'Pelanggan '

# --- PHP PDO API ----------------------------------------------------------
DASH="$(curl -s --max-time 10 "$WEB/api/dashboard.php")"
check_contains "api dashboard schema_version" "$DASH" '"schema_version":1'
check_contains "api orders 27659" "$DASH" '"orders":27659'
check_contains "api customers 18484" "$DASH" '"active_customers":18484'
check_contains "api details 60398" "$DASH" '"details":60398'
# SUM(line_total) = 29358677.2207 at money_scale 10000 -> scaled integer
check_contains "api revenue_scaled 293586772207" "$DASH" '"revenue_scaled":293586772207'
check_contains "api promo 48530.236564" "$DASH" '"estimated_promo_discount":"48530.2365640000"'
check_contains "api nama pelanggan pseudonym" "$DASH" 'Pelanggan '
if printf '%s' "$DASH" | grep -qiE '"(account_number|email|phone|address)"\s*:\s*"[^"]'; then fail "api membocorkan PII"; else pass "api tanpa field PII"; fi

ORD="$(curl -s --max-time 10 "$WEB/api/orders.php?page=1")"
check_contains "api orders page 1 total" "$ORD" '"total":27659'
check_contains "api orders array" "$ORD" '"orders":['
if printf '%s' "$ORD" | grep -qE '"(customer|pelanggan|account_number)"'; then fail "orders memuat identitas pelanggan"; else pass "orders tanpa identitas pelanggan"; fi
if printf '%s' "$ORD" | grep -qiE '"(account_number|email|phone)"\s*:\s*"[^"]'; then fail "orders membocorkan PII"; else pass "orders tanpa field PII"; fi
BAD_PAGE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$WEB/api/orders.php?page=abc")"
[ "$BAD_PAGE" = 400 ] && pass "orders page invalid -> 400" || fail "orders page invalid -> $BAD_PAGE"

LIVE="$(curl -s --max-time 12 "$WEB/api/olap/live-status?query=kel02-00_query")"
check_contains "live-status JSON mode" "$LIVE" '"mode"'
XH="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: evil.example.com' "$WEB/api/dashboard.php")"
[ "$XH" = 403 ] && pass "host header asing -> 403" || fail "host header asing -> $XH"
# PHP sources are never served statically
SRC="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$WEB/dashboard/api/dashboard.php")"
[ "$SRC" = 404 ] && pass "sumber PHP tidak disajikan -> 404" || fail "sumber PHP -> $SRC"

# --- native JPivot (real runtime) ----------------------------------------
# anonymous must be denied
ANON="$(curl -s --max-time 5 "$TC/olap/testpage.jsp?query=kel02-00_query")"
login_page "$ANON" && pass "JPivot anonim form login" || fail "JPivot anonim bukan form login"
# every non-allowlisted path falls behind the FORM login (never open content)
for path in mdxquery xmla examples docs manager/html; do
  body="$(curl -s --max-time 5 "$TC/olap/$path" || true)"
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$TC/olap/$path" || echo 000)"
  case "$code" in
    404|403) pass "tomcat /olap/$path -> $code" ;;
    200) login_page "$body" && pass "tomcat /olap/$path dilindungi login" || fail "tomcat /olap/$path -> 200 tanpa login" ;;
    *) fail "tomcat /olap/$path -> $code" ;;
  esac
done
# query allowlist enforcement
if grep -q 'kel02-0\[0-7\]_query' "$APP_ROOT/current/webapp-src/testpage.jsp"; then pass "testpage allowlist Q0-Q7 ada"; else fail "testpage allowlist hilang"; fi

# --- schema/MDX file presence --------------------------------------------
for f in olap/schema.xml olap/query.mdx webapp-src/WEB-INF/queries/adventureworks_online_sales.xml; do
  [ -s "$APP_ROOT/current/$f" ] && pass "file $f ada" || fail "file $f hilang/kosong"
done

# --- the deployed webapp really carries the active release's OLAP files ----
# Tomcat serves runtime/tomcat-webapp/olap, not the release tree. If deployment
# did not refresh it (or Tomcat kept an old copy), the OLD schema/JSP stays
# active even though `current` points at the new release - exactly the state
# that produced "MDX object '[Waktu].[Semua Waktu]' not found".
DEPLOYED="$APP_ROOT/runtime/tomcat-webapp/olap/WEB-INF/queries"
RELQ="$APP_ROOT/current/olap"
if [ -d "$DEPLOYED" ]; then
  if cmp -s "$DEPLOYED/adventureworks_online_sales.xml" "$RELQ/schema.xml"; then
    pass "schema aktif di Tomcat identik dengan release"
  else
    fail "schema aktif di Tomcat BUKAN schema release (deploy-webapp.sh/restart belum dijalankan)"
  fi
  if cmp -s "$DEPLOYED/mondrian.jsp" "$APP_ROOT/current/webapp-src/WEB-INF/queries/mondrian.jsp"; then
    pass "mondrian.jsp aktif identik dengan release"
  else
    fail "mondrian.jsp aktif di Tomcat berbeda dari release"
  fi
else
  fail "webapp Tomcat tidak ditemukan di $DEPLOYED"
fi

TOTAL_NOTE="$TOTAL checks, $FAIL gagal"
if [ -n "$JSON_OUT" ]; then
  mkdir -p "$(dirname "$JSON_OUT")"
  printf '{\n  "generated_at": "%s",\n  "checks": %s,\n  "failed": %s,\n  "overall": "%s"\n}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$TOTAL" "$FAIL" "$([ $FAIL -eq 0 ] && echo PASS || echo FAIL)" > "$JSON_OUT"
fi
[ "$FAIL" -eq 0 ] && { echo "[REGRESS] HASIL: PASS ($TOTAL_NOTE)"; exit 0; }
echo "[REGRESS] HASIL: FAIL ($TOTAL_NOTE)" >&2; exit 1
