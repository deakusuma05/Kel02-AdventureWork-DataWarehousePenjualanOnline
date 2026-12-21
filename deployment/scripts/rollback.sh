#!/usr/bin/env bash
# Kelompok 02 - rollback the application or the database.
# Usage: sudo bash scripts/rollback.sh [--app-only] [--database] [--release-id <id>] [--yes]
#   --app-only   (default) switch /opt/kel02-dwo/current back to the previous
#                release (or --release-id). Database untouched.
#   --database   restore the database from the newest verified backup. This
#                REPLACES current data and needs --yes (or interactive y).
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
DB=no
RELEASE_ID=""
ASSUME_YES=no
while [ $# -gt 0 ]; do
  case "$1" in
    --app-only) DB=no ;;
    --database) DB=yes ;;
    --release-id) RELEASE_ID="${2:-}"; shift ;;
    --yes) ASSUME_YES=yes ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
log() { printf '[ROLLBACK] %s\n' "$*"; }
die() { printf '[ROLLBACK] FAIL: %s\n' "$*" >&2; exit 1; }

if [ "$DB" = no ]; then
  TARGET=""
  if [ -n "$RELEASE_ID" ]; then
    TARGET="$APP_ROOT/releases/$RELEASE_ID"
  elif [ -f "$APP_ROOT/rollback/previous-release" ]; then
    TARGET="$(cat "$APP_ROOT/rollback/previous-release")"
  fi
  [ -n "$TARGET" ] && [ -d "$TARGET" ] || die "Tidak ada release target untuk rollback."
  CUR="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
  [ "$TARGET" != "$CUR" ] || die "Release target sama dengan release aktif."
  bash "$TARGET/scripts/stop.sh" --keep-mysql || true
  # The deployed webapp lives outside the release tree: rebuild it from the
  # target release, otherwise the newer JSPs/classes stay active after rollback.
  # Older releases may predate deploy-webapp.sh: fall back to the running one.
  WEBAPP_DEPLOY="$TARGET/scripts/deploy-webapp.sh"
  [ -f "$WEBAPP_DEPLOY" ] || WEBAPP_DEPLOY="$APP_ROOT/current/scripts/deploy-webapp.sh"
  [ -f "$WEBAPP_DEPLOY" ] || die "deploy-webapp.sh tidak ditemukan (release target maupun aktif)."
  bash "$WEBAPP_DEPLOY" "$TARGET" || die "Perakitan webapp release target gagal."
  ln -sfn "$TARGET" "$APP_ROOT/.current.tmp.$$"
  mv -Tf "$APP_ROOT/.current.tmp.$$" "$APP_ROOT/current"
  bash "$TARGET/scripts/start.sh" || die "Layanan gagal start setelah rollback."
  log "Aplikasi di-rollback ke: $TARGET"
  exit 0
fi

# --- database rollback ----------------------------------------------------
# Only the isolated local instance can be restored from the installer's
# backups. An existing database (KEL02_DB_MODE=existing) is never dropped or
# overwritten: restore it from the phpMyAdmin/DBA backup you control.
DB_MODE=local
[ -f "$APP_ROOT/config/kel02.env" ] && DB_MODE="$(sed -n 's/^KEL02_DB_MODE=//p' "$APP_ROOT/config/kel02.env" | head -1)"
if [ "${DB_MODE:-local}" = existing ]; then
  die "Mode database existing: rollback database tidak dilakukan otomatis (pulihkan dari backup phpMyAdmin Anda)."
fi
BK_DIR="$APP_ROOT/backups"
LATEST="$(ls -1t "$BK_DIR"/*.sql.gz 2>/dev/null | head -1 || true)"
[ -n "$LATEST" ] || die "Tidak ada backup database di $BK_DIR."
if [ -f "$LATEST.sha256" ]; then
  ( cd "$BK_DIR" && sha256sum -c "$(basename "$LATEST.sha256")" --quiet ) || die "Checksum backup tidak cocok: $LATEST"
  log "Checksum backup OK: $(basename "$LATEST")"
fi
if [ "$ASSUME_YES" != yes ]; then
  echo "PERINGATAN: restore akan MENGGANTI data database saat ini dengan backup:"
  echo "  $LATEST"
  read -r -p "Ketik 'y' untuk lanjut: " a
  [ "$a" = y ] || die "Dibatalkan."
fi
MYSQL_BIN="$APP_ROOT/runtime/mysql"
SOCK=/var/lib/kel02-mysql/mysql.sock
[ -x "$MYSQL_BIN/bin/mysql" ] || die "Runtime MySQL tidak ada."
systemctl is-active --quiet kel02-mysql.service || systemctl start kel02-mysql.service || die "kel02-mysql gagal start."
ROOT_ARGS=(--socket="$SOCK" --protocol=socket --user=root)
[ -f "$APP_ROOT/private/mysql-root.pw" ] && ROOT_ARGS+=(--password="$(tr -d '\r\n' < "$APP_ROOT/private/mysql-root.pw")")
gzip -dc "$LATEST" | "$MYSQL_BIN/bin/mysql" "${ROOT_ARGS[@]}" || die "Restore database gagal."
systemctl restart kel02-tomcat.service kel02-php.service kel02-web.service || true
log "Database direstore dari $LATEST"
