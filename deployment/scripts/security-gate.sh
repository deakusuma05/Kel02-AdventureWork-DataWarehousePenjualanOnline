#!/usr/bin/env bash
# Kelompok 02 - security gate. Must pass before any public exposure.
# Usage: bash scripts/security-gate.sh [--json <file>]
# Checks: loopback-only bindings, no public Tomcat/MySQL, FORM auth enforced,
# no reachable MDX editor/XMLA endpoints, file permissions on secrets, no
# world-writable app files, no sample DB, no credentials in readable config,
# hardened JSPs, security headers.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
JSON_OUT=""
[ "${1:-}" = "--json" ] && JSON_OUT="${2:-}"
FAIL=0
pass() { printf '[SEC-GATE] PASS  %s\n' "$*"; }
fail() { printf '[SEC-GATE] FAIL  %s\n' "$*"; FAIL=1; }

# Bind addresses. IPv4-mapped IPv6 loopback ([::ffff:127.0.0.1]) is loopback.
is_loopback_addr() {
  case "$1" in
    127.0.0.1*|\[::1\]*|::1*|\[::ffff:127.0.0.1\]*) return 0 ;;
    *) return 1 ;;
  esac
}
listen_addrs() { ss -lnt 2>/dev/null | awk -v p=":$1" '$4 ~ p"$" {print $4}'; }
loopback_only() {
  local port="$1" addrs any a
  addrs="$(listen_addrs "$port")"
  [ -n "$addrs" ] || { fail "port $port tidak listen"; return; }
  any=""
  for a in $addrs; do is_loopback_addr "$a" || any="$any $a"; done
  if [ -z "$any" ]; then pass "port $port hanya loopback ($(printf '%s ' $addrs))"
  else fail "port $port terbuka non-loopback:$any"; fi
}
DB_MODE=local
if [ -f "$APP_ROOT/config/kel02.env" ]; then
  DB_MODE="$(sed -n 's/^KEL02_DB_MODE=//p' "$APP_ROOT/config/kel02.env" | head -1)"
  DB_MODE="${DB_MODE:-local}"
fi
if [ "$DB_MODE" = existing ]; then
  pass "mode database existing: port 3306 milik server MySQL yang sudah ada (bukan layanan kel02)"
else
  loopback_only 3306
fi
loopback_only 8080
LAN_ADDR=""
if [ -f "$APP_ROOT/config/kel02.env" ]; then
  LAN_ADDR="$(sed -n 's/^KEL02_LAN_ADDRESS=//p' "$APP_ROOT/config/kel02.env" | head -1)"
fi
is_rfc1918_ip() {
  printf '%s' "$1" | grep -Eq '^(10\.[0-9]{1,3}(\.[0-9]{1,3}){2}|192\.168\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3})$'
}
if [ -n "$LAN_ADDR" ]; then
  if ! is_rfc1918_ip "$LAN_ADDR"; then
    fail "KEL02_LAN_ADDRESS bukan alamat privat RFC1918 yang valid: $LAN_ADDR"
  else
    addrs_8081="$(listen_addrs 8081)"
    if [ -z "$addrs_8081" ]; then
      fail "port 8081 tidak listen"
    else
      bad_8081=""
      for a in $addrs_8081; do
        case "$a" in
          0.0.0.0:8081|\*:8081|\[::\]:8081|:::8081) bad_8081="$bad_8081 $a"; continue ;;
        esac
        if is_loopback_addr "$a"; then continue; fi
        case "$a" in
          "$LAN_ADDR:8081"|"[::ffff:$LAN_ADDR]:8081") continue ;;
          *) bad_8081="$bad_8081 $a" ;;
        esac
      done
      if [ -z "$bad_8081" ]; then pass "port 8081 hanya loopback + LAN privat eksplisit ($LAN_ADDR)"
      else fail "port 8081 terbuka wildcard/non-privat/tidak terkonfigurasi:$bad_8081"; fi
    fi
  fi
else
  loopback_only 8081
fi

# A path is "not exposed" when it 404/403s OR returns the FORM login page
# (never the actual protected content).
login_page() { printf '%s' "$1" | grep -qi 'j_security_check'; }
check_hidden() { # label url
  local label="$1" url="$2" code body
  code="$(curl -s -o /tmp/secgate-body -w '%{http_code}' --max-time 5 "$url" || echo 000)"
  body="$(cat /tmp/secgate-body 2>/dev/null || true)"
  case "$code" in
    404|403) pass "$label -> $code" ;;
    200) if login_page "$body"; then pass "$label -> dilindungi FORM login"; else fail "$label -> 200 tanpa login"; fi ;;
    *) fail "$label -> $code" ;;
  esac
}
# Tomcat must never be reachable through the web origin.
check_hidden "manager via web" "http://127.0.0.1:8081/manager/html"
check_hidden "host-manager via web" "http://127.0.0.1:8081/host-manager/html"
for path in mdxquery xmla examples docs; do
  check_hidden "/olap/$path" "http://127.0.0.1:8081/olap/$path"
done
# Anonymous access must be denied (login form)
ANON="$(curl -s --max-time 5 'http://127.0.0.1:8080/olap/testpage.jsp?query=kel02-00_query' || true)"
if login_page "$ANON"; then pass "testpage anonim -> form login"; else fail "testpage anonim tidak menampilkan form login"; fi
# PHP sources must never be served statically
for p in dashboard/api/dashboard.php dashboard/api/orders.php dashboard/api/olap-status.php; do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:8081/$p" || echo 000)"
  [ "$code" = 404 ] && pass "sumber PHP /$p -> 404" || fail "sumber PHP /$p -> $code"
done

# No sample database
if find "$APP_ROOT/current" -type d -name foodmart 2>/dev/null | grep -q .; then fail "FoodMart masih ada"
else pass "FoodMart tidak ada"; fi

# Secrets permissions: only the owning service account may read them.
if [ -d "$APP_ROOT/private" ]; then
  bad="$(find "$APP_ROOT/private" -type f \( -perm -o=r -o -perm -g=r \) 2>/dev/null | head -5 || true)"
  [ -z "$bad" ] && pass "private/: hanya pemilik yang dapat membaca" || fail "file terbaca group/other di private/: $bad"
fi
# No world-writable files in the release
WW="$(find "$APP_ROOT/current/app" -perm -o=w 2>/dev/null | head -5 || true)"
[ -z "$WW" ] && pass "tidak ada file world-writable di app/" || fail "world-writable: $WW"
# No hardcoded DB password in webapp configs
if grep -RIl --include='*.jsp' --include='*.xml' --include='*.properties' -E 'JdbcPassword=[^ $]' "$APP_ROOT/current/webapp-src" 2>/dev/null | head -1 | grep -q .; then
  fail "password JDBC hardcoded di webapp"
else pass "tidak ada password JDBC hardcoded di webapp"; fi
# JSP sources must not contain a free-form MDX editor or the print servlet
grep -q 'mdxedit' "$APP_ROOT/current/webapp-src/testpage.jsp" 2>/dev/null && fail "MDX editor masih ada di testpage.jsp" || pass "tidak ada MDX editor"
# Only real (non-comment) servlet mappings count.
if grep -v '<!--' "$APP_ROOT/current/webapp-src/WEB-INF/web.xml" 2>/dev/null | grep -qE '<servlet-class>[^<]*PrintServlet|<url-pattern>[^<]*/Print'; then
  fail "PrintServlet/FOP masih terdaftar di web.xml"
else pass "PrintServlet/FOP tidak terdaftar"; fi
[ -e "$APP_ROOT/current/webapp-src/WEB-INF/lib/fop.jar" ] && fail "fop.jar masih ada" || pass "fop.jar tidak ada"

# HTTP security headers on the web origin
HDR="$(curl -s -D - -o /dev/null --max-time 5 http://127.0.0.1:8081/ || true)"
printf '%s' "$HDR" | grep -qi 'x-content-type-options' && pass "X-Content-Type-Options ada" || fail "X-Content-Type-Options tidak ada"
printf '%s' "$HDR" | grep -qi 'content-security-policy' && pass "CSP ada" || fail "CSP tidak ada"

if [ -n "$JSON_OUT" ]; then
  mkdir -p "$(dirname "$JSON_OUT")"
  printf '{\n  "generated_at": "%s",\n  "overall": "%s"\n}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$([ $FAIL -eq 0 ] && echo PASS || echo FAIL)" > "$JSON_OUT"
fi
if [ "$FAIL" -ne 0 ]; then
  echo '[SEC-GATE] HASIL: FAIL - deployment TIDAK boleh dipublikasikan.' >&2
  exit 1
fi
echo '[SEC-GATE] HASIL: PASS'
