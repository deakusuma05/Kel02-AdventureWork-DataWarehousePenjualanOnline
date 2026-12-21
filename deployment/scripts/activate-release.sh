#!/usr/bin/env bash
# Kelompok 02 - atomically activate a release.
# Usage: sudo bash scripts/activate-release.sh --release-id <id>
# Points /opt/kel02-dwo/current at releases/<id> and records the previous
# target for rollback. Never deletes anything.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
RELEASE_ID=""
while [ $# -gt 0 ]; do
  case "$1" in
    --release-id) RELEASE_ID="${2:-}"; shift ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
[ -n "$RELEASE_ID" ] || { echo "--release-id wajib." >&2; exit 1; }

REL="$APP_ROOT/releases/$RELEASE_ID"
[ -d "$REL" ] || { echo "Release tidak ditemukan: $REL" >&2; exit 1; }
for f in INSTALL-KEL02.sh scripts/start.sh app/index.html; do
  [ -e "$REL/$f" ] || { echo "Release tidak lengkap: $f hilang" >&2; exit 1; }
done

log() { printf '[ACTIVATE] %s\n' "$*"; }
PREV="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
[ -n "$PREV" ] && [ -d "$PREV" ] && echo "$PREV" > "$APP_ROOT/rollback/previous-release"
TMP="$APP_ROOT/.current.tmp.$$"
ln -sfn "$REL" "$TMP"
mv -Tf "$TMP" "$APP_ROOT/current"
log "Release aktif: $REL"
[ -n "$PREV" ] && log "Release sebelumnya (rollback): $PREV" || true
