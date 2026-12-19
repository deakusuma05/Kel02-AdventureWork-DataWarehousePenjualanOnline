#!/usr/bin/env bash
# Kelompok 02 - update an existing installation from a new Git checkout.
# Usage: sudo bash UPDATE-KEL02.sh [--dry-run] [--yes]
# Runs from the cloned repository (after `git pull --ff-only`). It stages a new
# release, activates it, restarts the services and verifies health. The
# database is NOT re-imported (use INSTALL-KEL02.sh --full or restore a backup
# for data changes). Rollback: ROLLBACK-KEL02.sh.
set -euo pipefail
IFS=$'\n\t'
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT=/opt/kel02-dwo
DRY_RUN=no
ASSUME_YES=no
RELEASE_ID="$(date -u +%Y%m%dT%H%M%SZ)"
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=yes ;;
    --yes) ASSUME_YES=yes ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
log() { printf '[UPDATE] %s\n' "$*"; }
die() { printf '[UPDATE] FAIL: %s\n' "$*" >&2; exit 1; }

[ -d "$APP_ROOT/current" ] || die "Belum ada instalasi aktif di $APP_ROOT/current (gunakan INSTALL-KEL02.sh)."
bash "$SCRIPT_DIR/scripts/verify-package.sh" || die "Verifikasi paket gagal."
if [ "$DRY_RUN" = yes ]; then
  log "Dry-run: akan distage release $RELEASE_ID, aktivasi, restart layanan kel02, healthcheck."
  log "Jalankan tanpa --dry-run untuk eksekusi (root)."
  exit 0
fi
[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root."
if [ "$ASSUME_YES" != yes ]; then
  log "Update akan membuat release $RELEASE_ID dan me-restart layanan kel02 (database tidak diimpor ulang)."
  read -r -p "Lanjutkan? [y/N] " a
  [ "$a" = y ] || [ "$a" = Y ] || die "Dibatalkan."
fi
bash "$SCRIPT_DIR/scripts/install.sh" --release-id "$RELEASE_ID" || die "install.sh gagal."
bash "$SCRIPT_DIR/scripts/activate-release.sh" --release-id "$RELEASE_ID" || die "activate-release gagal."
bash "$APP_ROOT/current/scripts/stop.sh" --keep-mysql || true
bash "$APP_ROOT/current/scripts/start.sh" || die "start.sh gagal setelah update."
bash "$APP_ROOT/current/scripts/healthcheck.sh" || die "Healthcheck gagal - gunakan ROLLBACK-KEL02.sh."
bash "$APP_ROOT/current/scripts/security-gate.sh" || die "Security gate gagal - gunakan ROLLBACK-KEL02.sh."
log "Update selesai: release $RELEASE_ID aktif."
log "Rollback bila perlu: sudo bash ROLLBACK-KEL02.sh"
