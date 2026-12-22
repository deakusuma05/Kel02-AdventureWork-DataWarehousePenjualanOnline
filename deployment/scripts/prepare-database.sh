#!/usr/bin/env bash
# Kelompok 02 - prepare an EXISTING MySQL database for the application.
# Usage: sudo bash scripts/prepare-database.sh --db-password-file <f>
#        [--admin-user <u>] [--admin-password-file <f>] [--schema <name>]
#        [--host <h> --port <p>]   (optional; default from config/kel02.env)
#
# Use this when the data warehouse was already imported (for example through
# phpMyAdmin) into an existing MySQL server. It NEVER creates, drops or
# re-imports the database and never writes to the base tables. It delegates to
# scripts/provision-database.sh, which only:
#   - verifies the 8 base tables exist (preserved as-is),
#   - creates the least-privileged DEFINER account and the read-only application
#     account kel02_local_olap_ro (passwords from files, never printed),
#   - creates the 4 SQL SECURITY DEFINER analytical views (idempotent),
#   - applies the closed grants (no SELECT on base tables for the app account),
#   - verifies the security boundary (verify-db-grants.sh) and the canonical
#     baselines (validate-database.sh).
# The administrator account (default "root") is used ONLY for provisioning;
# PHP and Mondrian/JPivot always use the read-only account afterwards. The
# admin password comes from --admin-password-file or private/mysql-root.pw
# and is never printed or passed on the command line: it is written to a
# private 600 option file that is removed when the script exits.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
SCHEMA=adventureworks_dw_fp_final
FORBIDDEN_SCHEMA=adventureworks_dw_haura_bersih
RO_USER=kel02_local_olap_ro
DB_PW_FILE=""
ADMIN_USER="root"
ADMIN_PW_FILE=""
HOST=""
PORT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --admin-user) ADMIN_USER="${2:-}"; shift ;;
    --admin-password-file) ADMIN_PW_FILE="${2:-}"; shift ;;
    --schema) SCHEMA="${2:-}"; shift ;;
    --host) HOST="${2:-}"; shift ;;
    --port) PORT="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

log() { printf '[DB-PREP] %s\n' "$*"; }
die() { printf '[DB-PREP] FAIL: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root (otorisasi pemilik)."
[ "$SCHEMA" != "$FORBIDDEN_SCHEMA" ] || die "Database rollback historis $FORBIDDEN_SCHEMA tidak boleh disentuh."
case "$SCHEMA" in ''|*[!A-Za-z0-9_]*) die "Nama schema tidak valid: $SCHEMA" ;; esac
[ -f "$DB_PW_FILE" ] || die "--db-password-file wajib."
case "$(stat -c '%a' "$DB_PW_FILE")" in 400|600) ;; *) die "Permission password file harus 400/600." ;; esac

CURRENT="$APP_ROOT/current"
[ -d "$CURRENT" ] || CURRENT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROVISION="$CURRENT/scripts/provision-database.sh"
[ -f "$PROVISION" ] || die "Provisioner tidak ditemukan: $PROVISION"

# The admin password is resolved by the provisioner (option file or
# private/mysql-root.pw); here it is only forwarded when given explicitly.
ARGS=(--db-password-file "$DB_PW_FILE" --schema "$SCHEMA" --admin-user "$ADMIN_USER"
      --app-user "$RO_USER")
[ -n "$ADMIN_PW_FILE" ] && ARGS+=(--admin-password-file "$ADMIN_PW_FILE")
[ -n "$HOST" ] && ARGS+=(--host "$HOST")
[ -n "$PORT" ] && ARGS+=(--port "$PORT")

log "Mendelegasikan ke provisioner DEFINER untuk $SCHEMA (tidak ada data yang diimpor ulang) ..."
exec bash "$PROVISION" "${ARGS[@]}"
