#!/usr/bin/env bash
# Kelompok 02 - update ONLY the running Caddy configuration (no reinstall of
# runtime, database, Tomcat or the release). Used when the Cloudflare Tunnel
# has a connector on another host: Caddy must also listen on the LXC private
# IP (port 8081) instead of the loopback only.
#
# Usage: sudo bash UPDATE-CADDY.sh --lan-address <lxc-private-ip>
#          [--public-host <h>] [--yes]
#
# Steps: backup the current Caddyfile -> render a candidate from the active
# release template -> `caddy validate` -> apply & restart ONLY kel02-web.service
# (Admin API port 2019 stays disabled with `admin off`) -> readiness check with
# retry up to 30s using Host: <public-host>; on any failure the backup is
# restored and kel02-web.service restarted with the previous config.
# Tomcat, MySQL, Apache, PostgreSQL, cloudflared, DNS and firewall are untouched.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
CONF="$APP_ROOT/config/caddy/Caddyfile"
CADDY="$APP_ROOT/runtime/caddy/caddy"
LAN_ADDRESS=""
LAN_ADDRESS_SET=no
PUBLIC_HOST="${KEL02_PUBLIC_HOST:-}"
ASSUME_YES=no

log()  { printf '[CADDY] %s\n' "$*"; }
ok()   { printf '[CADDY] OK    %s\n' "$*"; }
warn() { printf '[CADDY] WARN  %s\n' "$*"; }
die()  { printf '[CADDY] FAIL  %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --lan-address) LAN_ADDRESS="${2:-}"; LAN_ADDRESS_SET=yes; shift ;;
    --public-host) PUBLIC_HOST="${2:-}"; shift ;;
    --yes) ASSUME_YES=yes ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) die "Opsi tidak dikenal: $1" ;;
  esac
  shift
done

[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root (sudo -i)."
[ -x "$CADDY" ] || die "Caddy runtime tidak ditemukan: $CADDY"
[ -f "$CONF" ] || die "Caddyfile aktif tidak ditemukan: $CONF"
systemctl cat kel02-web.service >/dev/null 2>&1 || die "Unit kel02-web.service tidak ada."

# Previous values from the rendered env so an update keeps them.
prev() { [ -f "$APP_ROOT/config/kel02.env" ] && sed -n "s/^$1=//p" "$APP_ROOT/config/kel02.env" | head -1; }
PUBLIC_HOST="${PUBLIC_HOST:-$(prev KEL02_ALLOWED_HOST)}"
[ "$LAN_ADDRESS_SET" = yes ] || LAN_ADDRESS="$(prev KEL02_LAN_ADDRESS)"

# Interactive when the address is not given and nothing was rendered before.
if [ -z "$LAN_ADDRESS" ]; then
  DEF_LAN="$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1)"
  LAN_ADDRESS="$(read -r -p "IP privat LXC untuk connector Cloudflare Tunnel [$DEF_LAN]: " x; printf '%s' "${x:-$DEF_LAN}")"
fi
printf '%s' "$LAN_ADDRESS" | grep -Eq '^(10\.[0-9]{1,3}(\.[0-9]{1,3}){2}|192\.168\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3})$' \
  || die "IP LAN harus alamat privat RFC1918: '$LAN_ADDRESS'"
[ "$LAN_ADDRESS" != "127.0.0.1" ] || die "IP LAN tidak boleh loopback."
case "$PUBLIC_HOST" in ''|*[!a-zA-Z0-9.-]*) die "Hostname publik tidak valid: '$PUBLIC_HOST'" ;; esac

CURRENT="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
[ -n "$CURRENT" ] && [ -d "$CURRENT" ] || die "Release aktif (current/) tidak ditemukan."
TPL="$CURRENT/config/Caddyfile.template"
[ -f "$TPL" ] || die "Template Caddyfile tidak ditemukan di release aktif: $TPL"

if [ "$ASSUME_YES" != yes ]; then
  log "Caddy akan listen di 127.0.0.1:8081 dan $LAN_ADDRESS:8081 (host publik: $PUBLIC_HOST)."
  read -r -p "Lanjutkan? [y/N] " a; case "$a" in y|Y) ;; *) die "Dibatalkan." ;; esac
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BK="$APP_ROOT/backups/caddy-$STAMP"
install -d -m 700 -o root -g root "$BK"
install -m 640 -o root -g kel02-web "$CONF" "$BK/Caddyfile"
[ -f "$APP_ROOT/config/kel02.env" ] && install -m 640 -o root -g kel02-web "$APP_ROOT/config/kel02.env" "$BK/kel02.env"
ok "Backup: $BK"

apply_service() {
  # Admin API (port 2019) stays disabled (`admin off`). Use reload only if an
  # Admin API is explicitly reachable; otherwise restart kel02-web.service.
  if ! grep -Eq '^[[:space:]]*admin[[:space:]]+off\b' "$CONF" \
     && "$CADDY" reload --config "$CONF" --adapter caddyfile >/dev/null 2>&1; then
    return 0
  fi
  systemctl restart kel02-web.service
}

restore() {
  warn "Rollback: memulihkan Caddyfile sebelumnya dan me-restart kel02-web.service."
  install -m 640 -o root -g kel02-web "$BK/Caddyfile" "$CONF"
  [ -f "$BK/kel02.env" ] && install -m 640 -o root -g kel02-web "$BK/kel02.env" "$APP_ROOT/config/kel02.env"
  systemctl restart kel02-web.service || warn "Restart rollback gagal - periksa journalctl -u kel02-web."
}

set_env_key() {
  local key="$1" val="$2" envf="$APP_ROOT/config/kel02.env"
  [ -f "$envf" ] || return 0
  if grep -q "^${key}=" "$envf"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$envf"
  else
    printf '%s=%s\n' "$key" "$val" >> "$envf"
  fi
}

# --- candidate configuration ------------------------------------------------
CAND="$(mktemp)"; trap 'rm -f "$CAND"' EXIT
sed -e "s|@APP_ROOT@|$APP_ROOT|g" \
    -e "s|@SHARED@|$APP_ROOT|g" \
    -e "s|@PUBLIC_HOST@|${PUBLIC_HOST:-kel02.invalid}|g" \
    -e "s|@LAN_BIND@| $LAN_ADDRESS|g" \
    -e "s|@DB_HOST@|$(prev DW_HOST)|g" \
    -e "s|@DB_PORT@|$(prev DW_PORT)|g" \
    -e "s|@DB_MODE@|$(prev KEL02_DB_MODE)|g" "$TPL" > "$CAND"
chmod 640 "$CAND"
grep -Eq '^[[:space:]]*admin[[:space:]]+off\b' "$CAND" || die "Hasil render harus tetap menonaktifkan Admin API (admin off)."
grep -q "bind 127.0.0.1 $LAN_ADDRESS" "$CAND" || die "Hasil render tidak memuat bind 127.0.0.1 $LAN_ADDRESS."
grep -q "not remote_ip private_ranges" "$CAND" || die "Hasil render tidak memuat pembatasan jaringan privat."
grep -q "$PUBLIC_HOST" "$CAND" || die "Hasil render tidak memuat host publik $PUBLIC_HOST."

log "Validasi konfigurasi kandidat ..."
"$CADDY" validate --config "$CAND" --adapter caddyfile || die "Konfigurasi kandidat tidak valid (Caddyfile aktif tidak diubah)."

# --- apply ------------------------------------------------------------------
install -m 640 -o root -g kel02-web "$CAND" "$CONF"
# Persist LAN address & allowed public host so future release updates keep them.
set_env_key KEL02_LAN_ADDRESS "$LAN_ADDRESS"
set_env_key KEL02_ALLOWED_HOST "$PUBLIC_HOST"

if ! apply_service; then
  restore; die "Gagal menerapkan konfigurasi kel02-web.service - konfigurasi lama dipulihkan."
fi
ok "Konfigurasi diterapkan via kel02-web.service (Admin API port 2019 tetap nonaktif)."

# --- readiness health check (retry up to 30s) -------------------------------
LOCAL_CODE=000
LAN_CODE=000
READY=no
for attempt in $(seq 1 15); do
  if systemctl is-active --quiet kel02-web.service; then
    LOCAL_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 4 -H "Host: $PUBLIC_HOST" "http://127.0.0.1:8081/" || echo 000)"
    LAN_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 4 -H "Host: $PUBLIC_HOST" "http://$LAN_ADDRESS:8081/" || echo 000)"
    if [ "$LOCAL_CODE" = 200 ] && [ "$LAN_CODE" = 200 ]; then
      READY=yes
      break
    fi
  fi
  sleep 2
done

if [ "$READY" != yes ]; then
  restore; die "Readiness gagal setelah 30 detik (loopback=$LOCAL_CODE, $LAN_ADDRESS=$LAN_CODE; konfigurasi lama dipulihkan)."
fi
ok "loopback 127.0.0.1:8081 (Host: $PUBLIC_HOST) -> 200"
ok "$LAN_ADDRESS:8081 (Host: $PUBLIC_HOST) -> 200 (siap dijangkau connector Cloudflare Tunnel)"

API_LAN_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 6 -H "Host: $PUBLIC_HOST" "http://$LAN_ADDRESS:8081/api/dashboard.php?health=1" || echo 000)"
if [ "$API_LAN_CODE" = 200 ]; then
  ok "PHP API via LAN $LAN_ADDRESS:8081/api/dashboard.php?health=1 (Host: $PUBLIC_HOST) -> 200"
else
  warn "PHP API via LAN mengembalikan HTTP $API_LAN_CODE (pastikan kel02-php aktif dan DB terjangkau)"
fi

# Confirm exact sockets (loopback + private LAN only; never wildcard)
if ss -lnt 2>/dev/null | awk '{print $4}' | grep -Eq '^(0\.0\.0\.0|\*|\[::\]|::):8081$'; then
  restore; die "Terdeteksi bind wildcard pada port 8081 - konfigurasi lama dipulihkan."
fi
ok "Bind socket terverifikasi: 127.0.0.1:8081 dan $LAN_ADDRESS:8081 (tanpa wildcard, tanpa port 2019)"

log "Selesai. Cloudflare Tunnel dapat mengarah ke http://$LAN_ADDRESS:8081 (Host: $PUBLIC_HOST)."
