#!/usr/bin/env bash
# Kelompok 02 - rollback entry point.
# Usage: sudo bash ROLLBACK-KEL02.sh [--app-only] [--database] [--release-id <id>] [--yes]
#
#   --app-only     only switch /opt/kel02-dwo/current to a previous release
#                  (default). The database is never touched.
#   --database     additionally restore the database from a verified backup;
#                  requires explicit confirmation (or --yes) because it
#                  replaces current data.
#   --release-id   target release (default: previous release)
set -euo pipefail
IFS=$'\n\t'
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT=/opt/kel02-dwo
CURRENT="$APP_ROOT/current"
DB_ONLY=no
RELEASE_ID=""
ASSUME_YES=no

while [ $# -gt 0 ]; do
  case "$1" in
    --app-only) DB_ONLY=no ;;
    --database) DB_ONLY=yes ;;
    --release-id) RELEASE_ID="${2:-}"; shift ;;
    --yes) ASSUME_YES=yes ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
[ -d "$CURRENT" ] || { echo "Tidak ada release aktif di $CURRENT" >&2; exit 1; }

if [ -x "$CURRENT/scripts/rollback.sh" ] || [ -f "$CURRENT/scripts/rollback.sh" ]; then
  if [ "$DB_ONLY" = yes ]; then
    args=(--database)
    [ -n "$RELEASE_ID" ] && args+=(--release-id "$RELEASE_ID")
    [ "$ASSUME_YES" = yes ] && args+=(--yes)
    bash "$CURRENT/scripts/rollback.sh" "${args[@]}"
  else
    args=(--app-only)
    [ -n "$RELEASE_ID" ] && args+=(--release-id "$RELEASE_ID")
    bash "$CURRENT/scripts/rollback.sh" "${args[@]}"
  fi
else
  echo "rollback.sh tidak ditemukan pada release aktif; pilih release manual:" >&2
  ls -1 "$APP_ROOT/releases" >&2
  exit 1
fi
