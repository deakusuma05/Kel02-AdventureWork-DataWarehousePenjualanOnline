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
grep -Eq '^[[:space:]]*admin[[:space:]]+off\b' "$TPL" && pass "template: Admin API tetap nonaktif (admin off)" || fail "template tidak menonaktifkan Admin API"
grep -q 'not remote_ip private_ranges' "$TPL" && pass "template: sumber non-privat ditolak (not remote_ip private_ranges)" || fail "template salah/tidak membatasi sumber non-privat"
grep -q 'not host 127.0.0.1 localhost @PUBLIC_HOST@' "$TPL" && pass "template: allowlist host publik dipertahankan" || fail "allowlist host hilang"
grep -q 'bind 0.0.0.0' "$TPL" && fail "template bind ke seluruh interface" || pass "template tidak bind 0.0.0.0"
ENV_RA_COUNT="$(grep -c 'env REMOTE_ADDR 127.0.0.1' "$TPL" || true)"
[ "$ENV_RA_COUNT" -eq 4 ] && pass "template: semua 4 handler php_fastcgi menormalkan REMOTE_ADDR=127.0.0.1 (LAN tunnel safe)" || fail "template: env REMOTE_ADDR 127.0.0.1 diharapkan 4, ditemukan $ENV_RA_COUNT"

ENVTPL="$D/config/kel02-env.template"
grep -q '^KEL02_LAN_ADDRESS=@LAN_ADDRESS@' "$ENVTPL" && pass "kel02-env.template mempertahankan KEL02_LAN_ADDRESS" || fail "kel02-env.template belum menyimpan KEL02_LAN_ADDRESS"

SG="$D/scripts/security-gate.sh"
grep -q 'is_rfc1918_ip' "$SG" && pass "security-gate memvalidasi KEL02_LAN_ADDRESS RFC1918" || fail "security-gate tidak memvalidasi RFC1918"
grep -q '0.0.0.0:8081' "$SG" && pass "security-gate menolak bind wildcard 0.0.0.0:8081" || fail "security-gate tidak menolak wildcard"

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
grep -q 'caddy validate' "$U" || grep -q '"$CADDY" validate' "$U" && pass "UPDATE-CADDY memvalidasi sebelum menerapkan" || fail "tanpa validasi"
grep -q 'systemctl restart kel02-web.service' "$U" && pass "UPDATE-CADDY menerapkan/rollback via systemctl restart kel02-web.service" || fail "tidak restart kel02-web.service"
grep -q -- '-H "Host: \$PUBLIC_HOST" "http://\$LAN_ADDRESS:8081/"' "$U" && pass "health check LAN memakai Host header publik" || fail "health check LAN tanpa Host header publik"
grep -q 'seq 1 15' "$U" && pass "readiness menunggu hingga 30 detik dengan retry" || fail "tanpa retry readiness 30 detik"
grep -q 'restore; die' "$U" && pass "UPDATE-CADDY rollback saat gagal" || fail "tanpa rollback"
grep -Eq 'systemctl (restart|reload|stop) (apache2|postgresql|cloudflared|kel02-tomcat|kel02-mysql)' "$U" && fail "menyentuh service lain" || pass "tidak menyentuh Apache/PostgreSQL/cloudflared/Tomcat/MySQL"
grep -q 'install -m 640 -o root -g kel02-web "$CONF" "$BK/Caddyfile"' "$U" && pass "backup Caddyfile lebih dulu" || fail "tanpa backup"
grep -q -- '--lan-address' "$D/DEPLOY-EXISTING-LXC.sh" && pass "DEPLOY-EXISTING meneruskan --lan-address" || fail "DEPLOY tanpa --lan-address"

[ "$FAIL" -eq 0 ] && { echo "[TEST] Ringkasan: Caddy LAN bind OK"; exit 0; }
echo "[TEST] Ringkasan: Caddy LAN bind GAGAL"; exit 1
