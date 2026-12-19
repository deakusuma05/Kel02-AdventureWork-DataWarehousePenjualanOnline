#!/usr/bin/env bash
# Kelompok 02 - stage a new release and prepare the isolated runtime.
# Usage: sudo bash scripts/install.sh --release-id <id> [--fetch-runtime]
#
# Layout (all under /opt/kel02-dwo):
#   repository/  git checkout (the clone the owner updates)
#   releases/<id>  immutable copy of the package
#   current -> releases/<id>
#   runtime/{java,tomcat,php,mysql,caddy}  isolated runtimes (never system PHP)
#   config/ private/ database/ logs/ backups/ evidence/ rollback/
#
# Creates the non-root service accounts (kel02-web, kel02-olap, kel02-db).
# Does NOT touch Apache2, PostgreSQL or cloudflared, and does NOT start services.
set -euo pipefail
IFS=$'\n\t'
umask 077

P="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT=/opt/kel02-dwo
RELEASE_ID=""
FETCH_RUNTIME=no
while [ $# -gt 0 ]; do
  case "$1" in
    --release-id) RELEASE_ID="${2:-}"; shift ;;
    --fetch-runtime) FETCH_RUNTIME=yes ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
[ -n "$RELEASE_ID" ] || { echo "--release-id wajib." >&2; exit 1; }
case "$RELEASE_ID" in *[!A-Za-z0-9T_-]*) echo "release-id tidak valid." >&2; exit 1 ;; esac

log() { printf '[INSTALL] %s\n' "$*"; }
die() { printf '[INSTALL] FAIL: %s\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

# --- service accounts (system users, no login) ----------------------------
ensure_user() {
  local u="$1"
  if ! getent group "$u" >/dev/null; then groupadd --system "$u"; log "grup $u dibuat"; fi
  if ! id -u "$u" >/dev/null 2>&1; then
    useradd --system --gid "$u" --home-dir "/var/lib/$u" --no-create-home \
      --shell /usr/sbin/nologin --comment "Kelompok 02 $u" "$u"
    log "user $u dibuat (non-root, nologin)"
  else
    log "user $u sudah ada"
  fi
}
ensure_user kel02-web
ensure_user kel02-olap
ensure_user kel02-db

# --- persistent layout ----------------------------------------------------
install -d -m 755 -o root -g root "$APP_ROOT" \
  "$APP_ROOT/repository" "$APP_ROOT/releases" "$APP_ROOT/runtime" \
  "$APP_ROOT/evidence" "$APP_ROOT/backups" "$APP_ROOT/rollback" "$APP_ROOT/logs"
# logs/ must be traversable by every service group; each subdir stays 750.
chmod 751 "$APP_ROOT/logs"
install -d -m 750 -o root -g root "$APP_ROOT/database"
# private/ must be traversable (751) by the service groups; each service
# subdirectory inside stays 750 and secret files stay 400.
install -d -m 751 -o root -g root "$APP_ROOT/private"
install -d -m 750 -o kel02-web -g kel02-web  "$APP_ROOT/logs/web"
install -d -m 750 -o kel02-olap -g kel02-olap "$APP_ROOT/logs/tomcat"
install -d -m 750 -o kel02-db -g kel02-db   "$APP_ROOT/logs/mysql"
install -d -m 750 -o kel02-db -g kel02-db /var/lib/kel02-mysql
# Runtime config dirs used by the systemd units
install -d -m 750 -o root -g kel02-web  "$APP_ROOT/config/php" "$APP_ROOT/config/caddy"
install -d -m 750 -o root -g kel02-olap "$APP_ROOT/config/tomcat"
install -d -m 750 -o root -g kel02-db   "$APP_ROOT/config/mysql"
# config/ is traversable (751) but not listable by the service accounts.
chmod 751 "$APP_ROOT/config"
install -d -m 750 -o kel02-web -g kel02-web "$APP_ROOT/runtime/php/log" "$APP_ROOT/runtime/php/sessions"
log "Layout /opt/kel02-dwo disiapkan"

# --- release tree ---------------------------------------------------------
REL="$APP_ROOT/releases/$RELEASE_ID"
[ ! -e "$REL" ] || die "Release $RELEASE_ID sudah ada: $REL (gunakan UPDATE-KEL02.sh untuk update)."
install -d -m 750 -o root -g root "$REL"
log "Menyalin paket ke $REL ..."
tar -C "$P" --exclude=./.git --exclude=./*.zip --exclude=./runtime/vendor -cf - . | tar -C "$REL" -xf -
chown -R root:root "$REL"
find "$REL" -type d -exec chmod 755 {} +
find "$REL" -type f -exec chmod 644 {} +
find "$REL" -name '*.sh' -exec chmod 755 {} +
echo "$RELEASE_ID" > "$APP_ROOT/releases/.last-staged"

# --- isolated runtime -----------------------------------------------------
MANIFEST="$REL/runtime/runtime-manifest.json"
[ -f "$MANIFEST" ] || die "runtime-manifest.json tidak ada di paket."
RUNTIME="$APP_ROOT/runtime"

sha_ok() { [ "$(sha256sum "$1" | awk '{print $1}')" = "$2" ]; }
manifest_field() { # manifest_field <file-name> <field>
  python3 - "$MANIFEST" "$1" "$2" <<'PY'
import json, sys
m = json.load(open(sys.argv[1]))
for a in m.get("archives", []):
    if a.get("file") == sys.argv[2]:
        print(a.get(sys.argv[3], "")); break
PY
}

get_archive() {
  # get_archive <file-name> -> echoes a verified archive path (or fails)
  local f="$1" sha url cache
  sha="$(manifest_field "$f" sha256)"
  url="$(manifest_field "$f" url)"
  [ -n "$sha" ] && [ -n "$url" ] || die "Manifest tidak memuat $f"
  for cache in "$P/runtime/vendor/$f" "$APP_ROOT/private/runtime-cache/$f"; do
    if [ -f "$cache" ]; then
      if sha_ok "$cache" "$sha"; then printf '%s\n' "$cache"; return 0; fi
      log "PERINGATAN: $cache checksum tidak cocok; file diabaikan." >&2
    fi
  done
  if [ "$FETCH_RUNTIME" != yes ]; then
    die "Runtime $f tidak ada. Jalankan ulang dengan --fetch-runtime (butuh internet) atau salin archive yang terverifikasi ke $APP_ROOT/private/runtime-cache/."
  fi
  have curl || die "curl diperlukan untuk --fetch-runtime."
  install -d -m 700 "$APP_ROOT/private/runtime-cache"
  log "Mengunduh $f dari sumber resmi (HTTPS)..." >&2
  curl -fsSL --proto '=https' --tlsv1.2 -o "$APP_ROOT/private/runtime-cache/$f.part" "$url" \
    || die "Unduhan gagal: $url"
  mv "$APP_ROOT/private/runtime-cache/$f.part" "$APP_ROOT/private/runtime-cache/$f"
  sha_ok "$APP_ROOT/private/runtime-cache/$f" "$sha" \
    || die "Checksum $f tidak cocok dengan manifest; file ditolak (jangan ganti checksum)."
  printf '%s\n' "$APP_ROOT/private/runtime-cache/$f"
}

if [ "$FETCH_RUNTIME" = yes ] || [ -d "$P/runtime/vendor" ] || [ -d "$APP_ROOT/runtime/java" ]; then
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

  # Java (Temurin JRE 11)
  if [ ! -x "$RUNTIME/java/bin/java" ]; then
    a="$(get_archive OpenJDK11U-jre_x64_linux_hotspot_11.0.33.1_1.tar.gz)"
    tar -C "$TMP" -xzf "$a"
    d="$(find "$TMP" -maxdepth 1 -type d -name 'jdk-*' | head -1)"
    install -d -m 755 "$RUNTIME/java"; cp -a "$d/." "$RUNTIME/java/"
    log "Java: $("$RUNTIME/java/bin/java" -version 2>&1 | head -1)"
  fi

  # Tomcat
  if [ ! -x "$RUNTIME/tomcat/bin/catalina.sh" ]; then
    a="$(get_archive apache-tomcat-9.0.125.tar.gz)"
    tar -C "$TMP" -xzf "$a"
    d="$TMP/apache-tomcat-9.0.125"
    chown -R kel02-olap:kel02-olap "$d"; rm -rf "$d/webapps"/* "$d/webapps/examples" "$d/webapps/docs" "$d/webapps/manager" "$d/webapps/host-manager" "$d/webapps/ROOT" "$d/webapps/sample" 2>/dev/null || true
    install -d -m 755 "$RUNTIME/tomcat"; cp -a "$d/." "$RUNTIME/tomcat/"
    chown -R kel02-olap:kel02-olap "$RUNTIME/tomcat"
    log "Tomcat: $("$RUNTIME/tomcat/bin/version.sh" 2>/dev/null | grep 'Server version' || echo terpasang)"
  fi

  # PHP-FPM + CLI (static builds)
  if [ ! -x "$RUNTIME/php/php-fpm" ]; then
    a="$(get_archive php-8.4.23-fpm-linux-x86_64.tar.gz)"
    install -d -m 755 "$RUNTIME/php"; tar -C "$RUNTIME/php" -xzf "$a"
    a="$(get_archive php-8.4.23-cli-linux-x86_64.tar.gz)"
    tar -C "$TMP" -xzf "$a"; cp -a "$TMP/php" "$RUNTIME/php/php" 2>/dev/null || true
    chmod 755 "$RUNTIME/php/php-fpm" "$RUNTIME/php/php" 2>/dev/null || true
    log "PHP: $("$RUNTIME/php/php-fpm" -v | head -1)"
  fi

  # MySQL server
  if [ ! -x "$RUNTIME/mysql/bin/mysqld" ]; then
    a="$(get_archive mysql-8.0.46-linux-glibc2.17-x86_64-minimal.tar.xz)"
    tar -C "$TMP" -xJf "$a"
    d="$(find "$TMP" -maxdepth 1 -type d -name 'mysql-8.0.46*' | head -1)"
    install -d -m 755 "$RUNTIME/mysql"; cp -a "$d/." "$RUNTIME/mysql/"
    log "MySQL: $("$RUNTIME/mysql/bin/mysqld" --version | head -1)"
  fi

  # Caddy
  if [ ! -x "$RUNTIME/caddy/caddy" ]; then
    a="$(get_archive caddy_2.11.9_linux_amd64.tar.gz)"
    install -d -m 755 "$RUNTIME/caddy"; tar -C "$RUNTIME/caddy" -xzf "$a" caddy
    log "Caddy: $("$RUNTIME/caddy/caddy" version)"
  fi

  # Config layouts used by the systemd units
  install -d -m 750 -o root -g kel02-web  "$RUNTIME/php/etc"
  install -d -m 750 -o kel02-web -g kel02-web "$RUNTIME/php/log"
  install -d -m 750 -o root -g kel02-db   "$RUNTIME/mysql/etc"
  install -d -m 750 -o root -g kel02-web  "$RUNTIME/caddy/etc"
  install -d -m 750 -o kel02-web -g kel02-web "$RUNTIME/php/sessions"
  [ -f "$RUNTIME/php/etc/php.ini" ] || install -m 640 -o root -g kel02-web /dev/null "$RUNTIME/php/etc/php.ini"

  # --- JPivot webapp deployment ---
  # 1) assemble the sanitized webapp: webapp-src overlaid with jpivot-webapp
  WEBAPP="$RUNTIME/tomcat-webapp/mondrian"
  if [ ! -d "$REL/webapp-src/WEB-INF" ]; then die "webapp-src tidak lengkap."; fi
  if [ ! -d "$REL/runtime/jpivot-webapp/WEB-INF" ]; then die "runtime/jpivot-webapp tidak lengkap."; fi
  install -d -m 755 "$RUNTIME/tomcat-webapp"
  rm -rf "$WEBAPP.tmp"; install -d -m 755 "$WEBAPP.tmp"
  cp -a "$REL/webapp-src/." "$WEBAPP.tmp/"
  cp -a "$REL/runtime/jpivot-webapp/classes/." "$WEBAPP.tmp/WEB-INF/classes/" 2>/dev/null || true
  if [ -d "$REL/runtime/jpivot-webapp/WEB-INF/classes" ]; then cp -a "$REL/runtime/jpivot-webapp/WEB-INF/classes/." "$WEBAPP.tmp/WEB-INF/classes/"; fi
  cp -a "$REL/runtime/jpivot-webapp/WEB-INF/lib/." "$WEBAPP.tmp/WEB-INF/lib/" 2>/dev/null || true
  for d in jpivot wcf; do
    [ -d "$REL/runtime/jpivot-webapp/$d" ] && cp -a "$REL/runtime/jpivot-webapp/$d" "$WEBAPP.tmp/"
    [ -d "$REL/runtime/jpivot-webapp/WEB-INF/$d" ] && cp -a "$REL/runtime/jpivot-webapp/WEB-INF/$d" "$WEBAPP.tmp/WEB-INF/"
  done
  # schema + queries come from the release olap/ tree (single canonical source)
  install -d -m 755 "$WEBAPP.tmp/WEB-INF/queries"
  cp -f "$REL/olap/schema.xml" "$WEBAPP.tmp/WEB-INF/queries/adventureworks_online_sales.xml"
  cp -f "$REL/olap/source_contract.json" "$WEBAPP.tmp/WEB-INF/queries/source_contract.json"
  rm -rf "$WEBAPP"; mv "$WEBAPP.tmp" "$WEBAPP"
  chown -R kel02-olap:kel02-olap "$RUNTIME/tomcat-webapp"

  # 2) Tomcat base
  TB="$RUNTIME/tomcat-base"
  if [ ! -d "$TB/conf" ]; then
    install -d -m 750 -o kel02-olap -g kel02-olap "$TB/conf" "$TB/logs" "$TB/temp" "$TB/work" "$TB/webapps" "$TB/bin"
    cp -a "$RUNTIME/tomcat/conf/." "$TB/conf/"
    chown -R kel02-olap:kel02-olap "$TB"
  fi
  # Runtime trees must be traversable by the service accounts (755 dirs, 755 bins).
  for d in "$RUNTIME/java" "$RUNTIME/tomcat" "$RUNTIME/tomcat-base" "$RUNTIME/tomcat-webapp" "$RUNTIME/php" "$RUNTIME/mysql" "$RUNTIME/caddy"; do
    [ -d "$d" ] && { find "$d" -type d -exec chmod 755 {} +; }
  done
  for b in "$RUNTIME/mysql/bin" "$RUNTIME/php" "$RUNTIME/java/bin" "$RUNTIME/caddy"; do
    [ -d "$b" ] && find "$b" -maxdepth 1 -type f -exec chmod 755 {} + || true
  done
  log "Runtime terisolasi siap di $RUNTIME"
else
  log "Runtime dilewati (tidak ada archive lokal). Jalankan dengan --fetch-runtime saat instalasi penuh."
fi

log "Release distage: $REL"
log "Langkah berikutnya: scripts/configure.sh"
