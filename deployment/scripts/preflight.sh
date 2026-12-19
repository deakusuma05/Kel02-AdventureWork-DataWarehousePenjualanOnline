#!/usr/bin/env bash
# Kelompok 02 - preflight for the EXISTING LXC before installation.
# Usage: bash scripts/preflight.sh [--dry-run]
# Read-only: no package install, no service restart, no change on the host.
# It checks the owner-confirmed platform facts, that ports 8080/8081/3306 are
# free, that the isolated runtimes in runtime/vendor are present, and that the
# existing Apache/PostgreSQL/cloudflared services are left alone by design.
set -euo pipefail
IFS=$'\n\t'
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DRY_RUN=no
FETCH_RUNTIME=no
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=yes ;;
    --fetch-runtime) FETCH_RUNTIME=yes ;;
  esac
done

say() { printf '[PREFLIGHT] %s\n' "$*"; }
ok()  { printf '[PREFLIGHT] OK    %s\n' "$*"; }
warn(){ printf '[PREFLIGHT] WARN  %s\n' "$*"; }
die() { printf '[PREFLIGHT] FAIL  %s\n' "$*" >&2; exit 1; }
have(){ command -v "$1" >/dev/null 2>&1; }

FAILED=0
check() {
  local label="$1"; shift
  if "$@"; then ok "$label"; else printf '[PREFLIGHT] FAIL  %s\n' "$label"; FAILED=1; fi
}

say "Host: $(hostname)  User: $(whoami)  UID: $(id -u)"
say "Package root: $SCRIPT_DIR"
[ "$DRY_RUN" = yes ] && say "Dry-run mode: checks only, no changes."

# --- Platform -------------------------------------------------------------
[ -r /etc/os-release ] || die "/etc/os-release tidak ditemukan."
# shellcheck disable=SC1091
. /etc/os-release
say "OS: ${PRETTY_NAME:-unknown}"
case "${ID:-}:${VERSION_ID:-}" in
  ubuntu:22.04) ok "Ubuntu 22.04 (platform yang dikonfirmasi)" ;;
  *) warn "OS ${ID:-?} ${VERSION_ID:-?} - paket diuji pada Ubuntu 22.04; lanjutkan hanya setelah review." ;;
esac
ARCH="$(uname -m)"
case "$ARCH" in x86_64) ok "Arsitektur x86_64" ;; *) die "Arsitektur $ARCH tidak didukung (paket runtime x86_64)." ;; esac
[ -x /usr/sbin/sshd ] || [ -x /usr/sbin/ssh ] || warn "sshd tidak terlihat - tidak diubah oleh installer."

# --- Root -----------------------------------------------------------------
if [ "$(id -u)" -eq 0 ]; then ok "Berjalan sebagai root"; else warn "Bukan root: instalasi nyata butuh sudo; preflight tetap berjalan."; fi

# --- Required commands ----------------------------------------------------
for c in tar gzip xz sha256sum ss awk sed grep hostname date install; do
  have "$c" || die "Perintah wajib tidak ditemukan: $c"
done
ok "Perintah dasar tersedia"

# --- Isolated runtimes in the package -------------------------------------
# Missing archives are only fatal when they cannot be fetched: with
# --fetch-runtime the installer downloads and checksum-verifies them.
V="$SCRIPT_DIR/runtime/vendor"
MISSING_RUNTIME=0
for f in \
  "php-8.4.23-fpm-linux-x86_64.tar.gz" \
  "php-8.4.23-cli-linux-x86_64.tar.gz" \
  "apache-tomcat-9.0.125.tar.gz" \
  "OpenJDK11U-jre_x64_linux_hotspot_11.0.33.1_1.tar.gz" \
  "mysql-8.0.46-linux-glibc2.17-x86_64-minimal.tar.xz" \
  "caddy_2.11.9_linux_amd64.tar.gz"; do
  [ -f "$V/$f" ] || { MISSING_RUNTIME=$((MISSING_RUNTIME + 1)); warn "Runtime tidak ada di paket: runtime/vendor/$f"; }
done
if [ "$MISSING_RUNTIME" -eq 0 ]; then
  ok "Semua runtime terisolasi ada di runtime/vendor"
elif [ "$FETCH_RUNTIME" = yes ]; then
  warn "$MISSING_RUNTIME runtime akan diunduh (--fetch-runtime) dan diverifikasi checksum."
else
  die "$MISSING_RUNTIME runtime tidak ada di runtime/vendor dan --fetch-runtime tidak diberikan."
fi

# --- Ports 8080/8081/3306 must be free -------------------------------------
port_busy() {
  ss -lnt 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]$1\$"
}
for pair in "8081:dashboard/API" "8080:Tomcat/Mondrian" "3306:MySQL kel02"; do
  port="${pair%%:*}"; label="${pair#*:}"
  if port_busy "$port"; then
    printf '[PREFLIGHT] FAIL  Port %s (%s) sudah dipakai:\n' "$port" "$label"
    ss -lntp 2>/dev/null | grep -E "[:.]$port\b" || true
    FAILED=1
  else
    ok "Port $port ($label) kosong"
  fi
done
# Existing services that must be preserved
if port_busy 80; then ok "Apache2 port 80 tetap jalan (tidak diubah)"; else warn "Port 80 tidak listen (Apache mungkin mati - installer tidak mengubahnya)."; fi
if port_busy 5432; then ok "PostgreSQL port 5432 tetap jalan (tidak diubah)"; else warn "Port 5432 tidak listen (PostgreSQL mungkin mati - installer tidak mengubahnya)."; fi

# --- Existing app dir -----------------------------------------------------
if [ -d /opt/kel02-dwo ]; then
  ok "/opt/kel02-dwo sudah ada (installer menambahkan releases/ tanpa menghapus data lama)"
else
  ok "/opt/kel02-dwo akan dibuat oleh installer"
fi

# --- Disk & memory --------------------------------------------------------
AVAIL_KB="$(df -Pk /opt | awk 'NR==2 {print $4}')"
[ "$AVAIL_KB" -ge 8388608 ] && ok "Ruang disk /opt: $((AVAIL_KB/1024)) MB bebas (>= 8 GB)" || warn "Ruang disk /opt hanya $((AVAIL_KB/1024)) MB bebas."
MEM_MB="$(awk '/MemTotal/ {printf "%d", $2/1024}' /proc/meminfo)"
[ "$MEM_MB" -ge 2048 ] && ok "RAM: ${MEM_MB} MB" || warn "RAM ${MEM_MB} MB kurang dari yang disarankan."

# --- Package files --------------------------------------------------------
[ -f "$SCRIPT_DIR/VERSION" ] || die "VERSION tidak ditemukan (paket tidak lengkap)."
[ -f "$SCRIPT_DIR/MANIFEST.json" ] || die "MANIFEST.json tidak ditemukan (paket tidak lengkap)."
[ -f "$SCRIPT_DIR/SHA256SUMS" ] || die "SHA256SUMS tidak ditemukan (paket tidak lengkap)."
ok "Metadata paket lengkap (VERSION, MANIFEST.json, SHA256SUMS)"

if [ "$FAILED" -ne 0 ]; then die "Preflight menemukan masalah (lihat FAIL di atas)."; fi
say "Preflight selesai: tidak ada perubahan pada host."
