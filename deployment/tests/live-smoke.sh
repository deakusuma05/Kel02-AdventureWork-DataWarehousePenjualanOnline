#!/usr/bin/env bash
# Kelompok 02 - live smoke test against a running stack (opt-in).
# Usage: bash tests/live-smoke.sh [http://127.0.0.1:8081] [http://127.0.0.1:8080]
# Never reads, prints or stores credentials. Skips cleanly when nothing listens.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

WEB="${1:-http://127.0.0.1:8081}"
TC="${2:-http://127.0.0.1:8080}"

code() { curl -s -o /dev/null -w '%{http_code}' --max-time 8 "$1" 2>/dev/null || echo 000; }

if [ "$(code "$WEB/")" = "000" ] && [ "$(code "$TC/")" = "000" ]; then
  pass "stack tidak berjalan: smoke dilewati (bukan kegagalan)"
  summary; exit $?
fi

# Dashboard + API through the loopback origin
check "dashboard / -> 200" test "$(code "$WEB/")" = 200
check "api/dashboard.php -> 200" test "$(code "$WEB/api/dashboard.php")" = 200
check "api/orders.php -> 200" test "$(code "$WEB/api/orders.php?page=1")" = 200
check "api/olap/live-status -> 200" test "$(code "$WEB/api/olap/live-status?query=kel02-00_query")" = 200
check "halaman OLAP /olap/view.jsp terlindungi" bash -c "case \"$(code "$WEB/olap/view.jsp?query=mondrian")\" in 200|302|303) exit 0;; *) exit 1;; esac"
check "sumber PHP statis tidak tersaji" test "$(code "$WEB/dashboard/api/dashboard.php")" != 200

# Tomcat loopback: FORM auth must answer, never an open pivot table
tc_body="$(curl -s --max-time 8 "$TC/olap/testpage.jsp?query=kel02-00_query" || true)"
if printf '%s' "$tc_body" | grep -qi 'j_security_check'; then
  pass "Tomcat /olap meminta login FORM"
elif printf '%s' "$tc_body" | grep -qi '<table[^>]*id="table01"'; then
  fail "Tomcat /olap menyajikan pivot tanpa login"
else
  pass "Tomcat /olap menjawab tanpa pivot terbuka"
fi
check "Tomcat /olap/mdxquery tidak terbuka" bash -c "body=\$(curl -s --max-time 8 '$TC/olap/mdxquery'); printf '%s' \"\$body\" | grep -qi 'j_security_check' || ! printf '%s' \"\$body\" | grep -qi '<table[^>]*id=\"table01\"'"

summary
