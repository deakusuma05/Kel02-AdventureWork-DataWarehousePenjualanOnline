#!/usr/bin/env bash
# Kelompok 02 - Cloudflare readiness check (read-only).
# Usage: bash scripts/verify-cloudflare-readiness.sh --public-host <host>
# Verifies the LOCAL prerequisites for exposing the dashboard through the
# EXISTING Cloudflare Tunnel: web origin healthy, Tomcat not exposed, security
# gate passed. It does NOT modify DNS, tunnel or Access configuration, and it
# does not require network access to Cloudflare.
set -euo pipefail
IFS=$'\n\t'
umask 077

PUBLIC_HOST=""
while [ $# -gt 0 ]; do
  case "$1" in
    --public-host) PUBLIC_HOST="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ -n "$PUBLIC_HOST" ] || { echo "--public-host wajib." >&2; exit 1; }
case "$PUBLIC_HOST" in
  *[!a-z0-9.-]*|.*|*..*|*.) echo "Hostname tidak valid: $PUBLIC_HOST" >&2; exit 1 ;;
esac
case "$PUBLIC_HOST" in *.*) ;; *) echo "Hostname harus FQDN: $PUBLIC_HOST" >&2; exit 1 ;; esac
printf '%s' "$PUBLIC_HOST" | grep -Eq '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$' \
  || { echo "Hostname tidak valid (huruf kecil saja): $PUBLIC_HOST" >&2; exit 1; }

APP_ROOT=/opt/kel02-dwo
FAIL=0
pass() { printf '[CF-READY] PASS  %s\n' "$*"; }
fail() { printf '[CF-READY] FAIL  %s\n' "$*"; FAIL=1; }

# 1. web origin up
CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8081/ || echo 000)"
[ "$CODE" = 200 ] && pass "origin web 127.0.0.1:8081 -> 200" || fail "origin web -> $CODE"
# 2. security gate must pass
if bash "$APP_ROOT/current/scripts/security-gate.sh" >/dev/null 2>&1; then pass "security gate lulus"; else fail "security gate belum lulus"; fi
# 3. Tomcat/MySQL not directly exposed
for port in 8080 3306; do
  any="$(ss -lnt 2>/dev/null | awk -v p=":$port" '$4 ~ p"$" {print $4}' | grep -vE '^(127\.0\.0\.1|\[::1\]|::1):' || true)"
  [ -z "$any" ] && pass "port $port loopback-only" || fail "port $port terekspos: $any"
done
# 4. cloudflared existing service untouched and running
if systemctl is-active --quiet cloudflared 2>/dev/null; then pass "cloudflared existing aktif (tidak diubah)"; else fail "cloudflared tidak aktif (periksa, jangan restart tanpa izin)"; fi
# 5. allowed host configured for the public hostname
ENVFILE="$APP_ROOT/config/kel02.env"
[ -f "$ENVFILE" ] || ENVFILE="$APP_ROOT/shared/kel02.env"
[ -f "$ENVFILE" ] || ENVFILE="$APP_ROOT/current/config/kel02.env"
if [ -f "$ENVFILE" ] && grep -q "KEL02_ALLOWED_HOST=$PUBLIC_HOST" "$ENVFILE" 2>/dev/null; then
  pass "KEL02_ALLOWED_HOST=$PUBLIC_HOST dikonfigurasi"
else
  fail "KEL02_ALLOWED_HOST belum diset ke $PUBLIC_HOST (jalankan configure.sh --public-host)"
fi
# 6. Cloudflare Access in front (owner-provided evidence requirement)
if [ -f "$APP_ROOT/evidence/cloudflare-access-configured.txt" ]; then pass "bukti Cloudflare Access ada"; else fail "bukti Cloudflare Access belum ada (owner harus mengaktifkan Access lebih dulu)"; fi

echo ""
echo "Langkah owner di Cloudflare (tidak dijalankan otomatis):"
echo "  Tunnel (dashboard Zero Trust / config.yml): tambahkan ingress"
echo "    - hostname: $PUBLIC_HOST"
echo "      service: http://127.0.0.1:8081"
echo "  lalu route DNS CNAME $PUBLIC_HOST ke <tunnel-id>.cfargotunnel.com"
echo "  dan lindungi $PUBLIC_HOST dengan Cloudflare Access (policy email/SSO KEL02)."
echo "  Setelah Access aktif: touch $APP_ROOT/evidence/cloudflare-access-configured.txt"

[ "$FAIL" -eq 0 ] && { echo '[CF-READY] HASIL: PASS'; exit 0; }
echo '[CF-READY] HASIL: BLOCKED (lihat FAIL di atas)' >&2; exit 1
