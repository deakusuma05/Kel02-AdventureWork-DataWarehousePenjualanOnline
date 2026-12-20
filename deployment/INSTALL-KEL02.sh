#!/usr/bin/env bash
# Kelompok 02 - GitHub-based installer for the EXISTING LXC (ildsrv).
# Run from the cloned repository: sudo bash INSTALL-KEL02.sh [--preflight|--dry-run|--full] [options]
#
# Modes:
#   --preflight   read-only checks only (platform, ports, runtime archives).
#   --dry-run     plan only: shows every step that --full would perform.
#   --full        authorized installation (owner authorization REQUIRED; the
#                 installer confirms it explicitly). This is the default only
#                 when --authorized is also given.
# Options for --full:
#   --authorized                 owner authorization confirmed (REQUIRED)
#   --db-dump <file>             private base-table dump (never in Git)
#   --existing-db                the database already exists (e.g. imported via
#                                phpMyAdmin): no local MySQL instance, no
#                                re-import; only views, read-only account and
#                                the 12 baseline validations are applied
#   --db-host <host>             MySQL host (existing DB; default 127.0.0.1)
#   --db-port <port>             MySQL port (default 3306)
#   --db-root-password-file <f>  optional admin MySQL password file (400/600)
#   --db-admin-user <u>         admin MySQL account for provisioning (default root)
#   --olap-password-file <f>     kel02-olap Tomcat password file (400/600)
#   --db-password-file <f>       kel02_local_olap_ro password file (400/600)
#   --public-host <name>         Cloudflare/Access hostname (no scheme)
#   --fetch-runtime              download the pinned runtimes over HTTPS
#   --non-interactive            no prompts (all values provided)
#   --yes                        skip the final confirmation prompt
#
# The installer never prints secrets, never uses curl|bash, never installs
# Docker, never upgrades the system PHP and never modifies Apache2,
# PostgreSQL or cloudflared.
set -euo pipefail
IFS=$'\n\t'
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT=/opt/kel02-dwo
RELEASE_ID="$(date -u +%Y%m%dT%H%M%SZ)"
MODE=""
AUTHORIZED="${KEL02_AUTHORIZED:-no}"
DB_DUMP=""
DB_ROOT_PW_FILE=""
DB_ADMIN_USER="root"
OLAP_PW_FILE=""
DB_PW_FILE=""
PUBLIC_HOST=""
DB_MODE=""
DB_HOST=""
DB_PORT=""
FETCH_RUNTIME=no
NON_INTERACTIVE=no
ASSUME_YES=no

log() { printf '[KEL02] %s\n' "$*"; }
die() { printf '[KEL02] FAIL: %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --preflight) MODE=preflight ;;
    --dry-run) MODE=dry-run ;;
    --full) MODE=full ;;
    --authorized) AUTHORIZED=yes ;;
    --db-dump) DB_DUMP="${2:-}"; shift ;;
    --existing-db) DB_MODE=existing ;;
    --db-host) DB_HOST="${2:-}"; shift ;;
    --db-port) DB_PORT="${2:-}"; shift ;;
    --db-root-password-file) DB_ROOT_PW_FILE="${2:-}"; shift ;;
    --db-admin-user) DB_ADMIN_USER="${2:-}"; shift ;;
    --olap-password-file) OLAP_PW_FILE="${2:-}"; shift ;;
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --public-host) PUBLIC_HOST="${2:-}"; shift ;;
    --fetch-runtime) FETCH_RUNTIME=yes ;;
    --non-interactive) NON_INTERACTIVE=yes ;;
    --yes) ASSUME_YES=yes ;;
    -h|--help) sed -n '2,30p' "$0"; exit 0 ;;
    *) die "Opsi tidak dikenal: $1" ;;
  esac
  shift
done

[ -d "$SCRIPT_DIR/scripts" ] || die "Struktur paket tidak lengkap: scripts/ tidak ditemukan."

case "$MODE" in
  preflight)
    log "Mode preflight (read-only). Akar paket: $SCRIPT_DIR"
    PF_OPT=(); [ "$FETCH_RUNTIME" = yes ] && PF_OPT+=(--fetch-runtime)
    bash "$SCRIPT_DIR/scripts/preflight.sh" "${PF_OPT[@]}"
    exit 0
    ;;
  dry-run)
    log "Mode dry-run: rencana instalasi (tidak ada perubahan)."
    PF_OPT=(); [ "$FETCH_RUNTIME" = yes ] && PF_OPT+=(--fetch-runtime)
    bash "$SCRIPT_DIR/scripts/preflight.sh" --dry-run "${PF_OPT[@]}" || die "Preflight gagal."
    bash "$SCRIPT_DIR/scripts/verify-package.sh" || die "Verifikasi paket gagal."
    cat <<'PLAN'
[KEL02] Rencana --full:
  1. scripts/install.sh      -> releases/<id>, runtime terisolasi, akun layanan
  2. scripts/configure.php   -> config/ + secret file + unit systemd
  3. scripts/import-database.sh -> MySQL kel02 + dump privat + view INVOKER + akun read-only
  4. scripts/validate-database.sh -> baseline 60398/27659/29358677.2207/...
  5. scripts/activate-release.sh  -> current -> releases/<id>
  6. scripts/start.sh            -> kel02-mysql, kel02-php, kel02-tomcat, kel02-web
  7. scripts/healthcheck.sh      -> 8081/8080/3306 kesehatan
  8. scripts/security-gate.sh    -> wajib PASS sebelum publikasi
  9. scripts/regression-test.sh  -> API PDO + JPivot + allowlist
 10. scripts/verify-cloudflare-readiness.sh (jika --public-host)
[KEL02] Tidak ada perubahan pada Apache2, PostgreSQL, cloudflared, atau PHP global.
PLAN
    log "Dry-run selesai. Untuk instalasi nyata:"
    log "  sudo bash INSTALL-KEL02.sh --full --authorized --fetch-runtime --db-dump /root/private/kel02.sql \\"
    log "       --olap-password-file /root/private/olap.pw --db-password-file /root/private/ro.pw \\"
    log "       --public-host kel02.example.com --yes"
    exit 0
    ;;
  full|"") ;;
  *) die "Mode tidak dikenal: $MODE" ;;
esac

# --- full installation ----------------------------------------------------
[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root (sudo bash INSTALL-KEL02.sh --full ...)."
if [ "$MODE" != full ] || [ "$AUTHORIZED" != yes ]; then
  log "Mode --full dengan otorisasi pemilik belum dikonfirmasi; menjalankan DRY-RUN."
  exec bash "$SCRIPT_DIR/INSTALL-KEL02.sh" --dry-run
fi

# Interactive input for values that are not known yet (never for passwords:
# those always come from files). Every prompt has a default or is optional.
ask() { # ask <prompt> <default-or-empty>
  local a
  if [ -n "$2" ]; then read -r -p "$1 [$2]: " a; printf '%s\n' "${a:-$2}"
  else read -r -p "$1: " a; printf '%s\n' "$a"; fi
}
if [ "$NON_INTERACTIVE" != yes ]; then
  if [ -z "$DB_MODE" ]; then
    DB_MODE=local
    if [ -z "$DB_DUMP" ] || [ ! -f "$DB_DUMP" ]; then DB_MODE=existing; fi
    echo
    log "Target database:"
    log "  1) existing  - database sudah ada (mis. diimpor via phpMyAdmin); tanpa re-import"
    log "  2) local     - instance MySQL terisolasi di LXC ini + impor dump privat"
    a="$(ask 'Pilih 1 atau 2' "$([ "$DB_MODE" = existing ] && echo 1 || echo 2)")"
    case "$a" in 1) DB_MODE=existing ;; 2) DB_MODE=local ;; *) die "Pilihan tidak valid: $a" ;; esac
  fi
  if [ "$DB_MODE" = existing ]; then
    DB_HOST="$(ask 'Host MySQL (server database existing)' "${DB_HOST:-127.0.0.1}")"
    DB_PORT="$(ask 'Port MySQL' "${DB_PORT:-3306}")"
  fi
  if [ -z "$PUBLIC_HOST" ]; then PUBLIC_HOST="$(ask 'Hostname Cloudflare publik (FQDN, boleh dikosongkan)' '')"; fi
fi
DB_MODE="${DB_MODE:-local}"
case "$DB_MODE" in local|existing) ;; *) die "Mode database tidak dikenal: $DB_MODE" ;; esac
if [ "$DB_MODE" = existing ]; then
  DB_HOST="${DB_HOST:-127.0.0.1}"; DB_PORT="${DB_PORT:-3306}"
  case "$DB_HOST" in *[!A-Za-z0-9.:-]*) die "Host database tidak valid: $DB_HOST" ;; esac
  case "$DB_PORT" in ''|*[!0-9]*) die "Port database tidak valid: $DB_PORT" ;; esac
  [ -f "$DB_DUMP" ] && log "CATATAN: --db-dump diabaikan pada mode database existing (tidak ada impor ulang)."
  log "Mode database existing: $DB_HOST:$DB_PORT (tidak dibuat/diimpor ulang oleh installer)."
else
  [ -f "$DB_DUMP" ] || die "Dump database privat wajib untuk mode local (--db-dump) atau pilih --existing-db."
fi
[ -f "$OLAP_PW_FILE" ] || die "Password file Tomcat wajib (--olap-password-file)."
[ -f "$DB_PW_FILE" ] || die "Password file database read-only wajib (--db-password-file)."
while IFS= read -r f; do
  [ -f "$f" ] || continue
  perms="$(stat -c '%a' "$f")"
  case "$perms" in 400|600) ;; *) die "Permission $f harus 400/600 (sekarang $perms)." ;; esac
done < <(printf '%s\n' "$OLAP_PW_FILE" "$DB_PW_FILE" "$DB_DUMP" "$DB_ROOT_PW_FILE" | sed '/^$/d')

if [ "$NON_INTERACTIVE" != yes ] && [ "$ASSUME_YES" != yes ]; then
  log "Host: $(hostname)  OS: $(. /etc/os-release; echo "$PRETTY_NAME")"
  log "Instalasi akan: membuat $APP_ROOT/releases/$RELEASE_ID, menyiapkan runtime terisolasi,"
  if [ "$DB_MODE" = existing ]; then
    log "menyiapkan database existing di $DB_HOST:$DB_PORT (view + akun read-only, TANPA impor ulang),"
    log "dan mengaktifkan unit kel02-{php,tomcat,web} pada port loopback 8080/8081."
  else
    log "mengimpor database, membuat akun sistem non-root, dan mengaktifkan unit kel02-* pada"
    log "port loopback 8080/8081/3306."
  fi
  log "Apache:80, PostgreSQL:5432 dan cloudflared TIDAK diubah."
  read -r -p "Lanjutkan? [y/N] " answer
  [ "$answer" = y ] || [ "$answer" = Y ] || die "Dibatalkan oleh pengguna."
fi

PF_OPT=(); [ "$FETCH_RUNTIME" = yes ] && PF_OPT+=(--fetch-runtime)
[ "$DB_MODE" = existing ] && PF_OPT+=(--existing-db)
bash "$SCRIPT_DIR/scripts/preflight.sh" "${PF_OPT[@]}" || die "Preflight gagal."
bash "$SCRIPT_DIR/scripts/verify-package.sh" || die "Verifikasi paket gagal."

FETCH_OPT=(); [ "$FETCH_RUNTIME" = yes ] && FETCH_OPT+=(--fetch-runtime)
DB_OPT=(); [ "$DB_MODE" = existing ] && DB_OPT+=(--existing-db)
bash "$SCRIPT_DIR/scripts/install.sh" --release-id "$RELEASE_ID" "${FETCH_OPT[@]}" "${DB_OPT[@]}" || die "install.sh gagal."

CFG_OPT=(--olap-password-file "$OLAP_PW_FILE" --db-password-file "$DB_PW_FILE" --db-mode "$DB_MODE")
[ -n "$DB_ROOT_PW_FILE" ] && CFG_OPT+=(--root-password-file "$DB_ROOT_PW_FILE")
[ -n "$DB_HOST" ] && CFG_OPT+=(--db-host "$DB_HOST")
[ -n "$DB_PORT" ] && CFG_OPT+=(--db-port "$DB_PORT")
[ -n "$PUBLIC_HOST" ] && CFG_OPT+=(--public-host "$PUBLIC_HOST")
bash "$SCRIPT_DIR/scripts/configure.sh" "${CFG_OPT[@]}" || die "configure.sh gagal."

if [ "$DB_MODE" = existing ]; then
  PREP_OPT=(--db-password-file "$DB_PW_FILE" --host "$DB_HOST" --port "$DB_PORT" --admin-user "$DB_ADMIN_USER")
  [ -n "$DB_ROOT_PW_FILE" ] && PREP_OPT+=(--admin-password-file "$DB_ROOT_PW_FILE")
  bash "$SCRIPT_DIR/scripts/prepare-database.sh" "${PREP_OPT[@]}" || die "prepare-database.sh gagal."
else
  IMP_OPT=(--dump "$DB_DUMP" --db-password-file "$DB_PW_FILE")
  [ -n "$DB_ROOT_PW_FILE" ] && IMP_OPT+=(--root-password-file "$DB_ROOT_PW_FILE")
  bash "$SCRIPT_DIR/scripts/import-database.sh" "${IMP_OPT[@]}" || die "import-database.sh gagal."
  bash "$SCRIPT_DIR/scripts/validate-database.sh" --db-password-file "$DB_PW_FILE" || die "validate-database.sh gagal."
fi

# Activate only after the database step succeeded, so a later update finds a
# working installation (UPDATE-KEL02.sh requires current/).
bash "$SCRIPT_DIR/scripts/activate-release.sh" --release-id "$RELEASE_ID" || die "activate-release.sh gagal."

bash "$SCRIPT_DIR/scripts/start.sh" || die "start.sh gagal."
bash "$SCRIPT_DIR/scripts/healthcheck.sh" || die "healthcheck.sh gagal."
bash "$SCRIPT_DIR/scripts/security-gate.sh" || die "Security gate gagal - deployment TIDAK diaktifkan untuk publik."
bash "$SCRIPT_DIR/scripts/regression-test.sh" || die "Regression test gagal."
if [ -n "$PUBLIC_HOST" ]; then
  bash "$SCRIPT_DIR/scripts/verify-cloudflare-readiness.sh" --public-host "$PUBLIC_HOST" \
    || log "CATATAN: Origin lokal sudah PASS. Selesaikan route Cloudflare Tunnel/Access lalu jalankan verify-cloudflare-readiness.sh kembali."
fi

log "Instalasi selesai. Status:"
bash "$APP_ROOT/current/scripts/status.sh" || true
log "Evidence: $APP_ROOT/evidence"
log "Status publikasi tetap STAGING ONLY sampai owner mengaktifkan Cloudflare Access dan gate produksi lulus."
