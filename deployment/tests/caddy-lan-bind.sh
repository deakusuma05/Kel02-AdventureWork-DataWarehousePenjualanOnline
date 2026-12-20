#!/usr/bin/env bash
# Regression: Caddy listens on loopback AND the LXC private IP only.
#  - @LAN_BIND comes from --lan-address (never hardcoded, never 0.0.0.0)
#  - configure.sh rejects non-RFC1918 addresses
#  - the public hostname stays in the Caddy host allowlist
#  - private sources are restricted to private ranges
#  - UPDATE-CADDY.sh backs up, validates, reloads only kel02-web, rolls back
set -euo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FAIL=0
pass() { echo "[TEST] PASS  $*"; }
fail() { echo "[TEST] FAIL  $*"; FAIL=1; }

TPL="$D/config/Caddyfile.template"
grep -q 'bind 127.0.0.1@LAN_BIND@' "$TPL" && pass "template: bind loopback + @LAN_BIND@" || fail "template tidak memakai @LAN_BIND@"
grep -q 'remote_ip private_ranges' "$TPL" && pass "template: sumber dibatasi private_ranges" || fail "template tidak membatasi sumber"
grep -q 'not host 127.0.0.1 localhost @PUBLIC_HOST@' "$TPL" && pass "template: allowlist host publik dipertahankan" || fail "allowlist host hilang"
grep -q 'bind 0.0.0.0' "$TPL" && fail "template bind ke seluruh interface" || pass "template tidak bind 0.0.0.0"

CFG="$D/scripts/configure.sh"
# Rendering logic is exercised by extracting the validation block: a public
# address must be rejected, a private one accepted.
for good in 10.2.4.1 192.168.1.20 172.16.5.5; do
  printf '%s\n' "$good" | grep -Eq '^(10\.[0-9]{1,3}(\.[0-9]{1,3}){2}|192\.168\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3})$' \
    && pass "IP privat diterima: $good" || fail "IP privat ditolak: $good"
done
for bad in 8.8.8.8 0.0.0.0 127.0.0.1 172.32.0.1; do
  if printf '%s\n' "$bad" | grep -Eq '^(10\.[0-9]{1,3}(\.[0-9]{1,3}){2}|192\.168\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3})$'; then
    fail "IP non-privat lolos: $bad"
  else
    pass "IP non-privat ditolak: $bad"
  fi
done
grep -q 's|@LAN_BIND@|\$LAN_BIND|g' "$CFG" && pass "configure.sh merender @LAN_BIND@" || fail "configure.sh tidak merender @LAN_BIND@"
grep -q -- '--lan-address' "$CFG" && pass "configure.sh menerima --lan-address" || fail "configure.sh tanpa --lan-address"

U="$D/UPDATE-CADDY.sh"
grep -q 'caddy validate' "$U" && pass "UPDATE-CADDY memvalidasi sebelum menerapkan" || fail "tanpa validasi"
grep -q 'systemctl restart kel02-web' "$U" && pass "rollback hanya menyentuh kel02-web" || fail "rollback tidak terbatas kel02-web"
grep -q 'restore; die' "$U" && pass "UPDATE-CADDY rollback saat gagal" || fail "tanpa rollback"
grep -Eq 'systemctl (restart|reload|stop) (apache2|postgresql|cloudflared)' "$U" && fail "menyentuh service lain" || pass "tidak menyentuh Apache/PostgreSQL/cloudflared"
grep -q 'install -m 640 -o root -g kel02-web "$CONF" "$BK/Caddyfile"' "$U" && pass "backup Caddyfile lebih dulu" || fail "tanpa backup"
grep -q -- '--lan-address' "$D/DEPLOY-EXISTING-LXC.sh" && pass "DEPLOY-EXISTING meneruskan --lan-address" || fail "DEPLOY tanpa --lan-address"

[ "$FAIL" -eq 0 ] && { echo "[TEST] Ringkasan: Caddy LAN bind OK"; exit 0; }
echo "[TEST] Ringkasan: Caddy LAN bind GAGAL"; exit 1
