#!/usr/bin/env bash
# Kelompok 02 - one entrypoint to deploy/update the EXISTING LXC (ildsrv)
# from the current Git checkout, without reinstalling anything.
#
# Jalankan DI DALAM konsol LXC ildsrv sebagai root:
#   cd /opt/kel02-dwo/repository && git pull --ff-only && \
#     bash deployment/DEPLOY-EXISTING-LXC.sh
#
# What it does (idempotent - safe to run again):
#   1. detects where the installation really lives (/opt/kel02-dwo/current or
#      an older layout outside it, e.g. a Tomcat webapp deployed by hand)
#   2. detects the EXISTING MySQL/MariaDB server and database
#      adventureworks_dw_haura_bersih from the rendered config or common
#      local defaults (it never assumes the database is absent just because
#      the mysql client is missing from PATH)
#   3. installs only the missing pieces: mysql client (existing server),
#      PHP + pdo_mysql, Java/Tomcat 9/Mondrian/JPivot/MySQL JDBC runtime
#   4. backs up the current configuration/database metadata (private, 600)
#   5. stages a new release, renders configuration, prepares the EXISTING
#      database (views + closed read-only account; NO re-import)
#   6. starts the kel02 services, runs the health check and security gate
#   7. rolls back to the previous release if the health check fails
#
# It NEVER: reinstalls/imports the database, resets passwords, creates
# duplicate services, changes DNS/firewall/Cloudflare Tunnel, or restarts
# Apache/PostgreSQL. Never prints a credential.
#
# Options:
#   --preflight          read-only detection report only (default is --full)
#   --dry-run            show the plan without changing the host
#   --non-interactive    no prompts (requires the *_FILE env values below)
#   --yes                skip the final confirmation
#   --db-host H --db-port P      MySQL target (default: detected)
#   --admin-user U               MySQL admin account for provisioning (default root)
#   --admin-password-file F      MySQL admin password (default: detect)
#   --olap-password-file F       Tomcat kel02-olap password (default: existing private file)
#   --db-password-file F         kel02_local_olap_ro password (default: existing private file)
#   --public-host H              Cloudflare/Access hostname (no scheme)
#   --lan-address IP             LXC private IP the tunnel connector reaches
#                                (Caddy also listens there on 8081; asked
#                                interactively when omitted)
#   --fetch-runtime              download the pinned runtimes over HTTPS
#   --install-missing-packages   apt-get install ONLY the missing system pieces
#                                (Java, mysql-client, PHP extension); default: report only
#
# Environment fallbacks: KEL02_DB_HOST, KEL02_DB_PORT, KEL02_ADMIN_USER,
# KEL02_ADMIN_PW_FILE, KEL02_OLAP_PW_FILE, KEL02_DB_PW_FILE, KEL02_PUBLIC_HOST,
# KEL02_LAN_ADDRESS.
set -euo pipefail
IFS=$'\n\t'
umask 077

APP_ROOT=/opt/kel02-dwo
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_DIR="$REPO_ROOT/deployment"
SCHEMA=adventureworks_dw_haura_bersih

MODE=full
NON_INTERACTIVE=no
ASSUME_YES=no
DB_HOST="${KEL02_DB_HOST:-}"
DB_PORT="${KEL02_DB_PORT:-}"
ADMIN_USER="${KEL02_ADMIN_USER:-root}"
ADMIN_USER_SET=no
[ -n "${KEL02_ADMIN_USER:-}" ] && ADMIN_USER_SET=yes
ADMIN_PW_FILE="${KEL02_ADMIN_PW_FILE:-}"
OLAP_PW_FILE="${KEL02_OLAP_PW_FILE:-}"
DB_PW_FILE="${KEL02_DB_PW_FILE:-}"
PUBLIC_HOST="${KEL02_PUBLIC_HOST:-}"
LAN_ADDRESS="${KEL02_LAN_ADDRESS:-}"
LAN_ADDRESS_SET=no
[ -n "${KEL02_LAN_ADDRESS:-}" ] && LAN_ADDRESS_SET=yes
FETCH_RUNTIME=no
INSTALL_PKGS=no

log()  { printf '[DEPLOY] %s\n' "$*"; }
ok()   { printf '[DEPLOY] OK    %s\n' "$*"; }
warn() { printf '[DEPLOY] WARN  %s\n' "$*"; }
die()  { printf '[DEPLOY] FAIL  %s\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --preflight) MODE=preflight ;;
    --dry-run) MODE=dry-run ;;
    --full) MODE=full ;;
    --non-interactive) NON_INTERACTIVE=yes ;;
    --yes) ASSUME_YES=yes ;;
    --db-host) DB_HOST="${2:-}"; shift ;;
    --db-port) DB_PORT="${2:-}"; shift ;;
    --admin-user) ADMIN_USER="${2:-}"; ADMIN_USER_SET=yes; shift ;;
    --admin-password-file) ADMIN_PW_FILE="${2:-}"; shift ;;
    --olap-password-file) OLAP_PW_FILE="${2:-}"; shift ;;
    --db-password-file) DB_PW_FILE="${2:-}"; shift ;;
    --public-host) PUBLIC_HOST="${2:-}"; shift ;;
    --lan-address) LAN_ADDRESS="${2:-}"; LAN_ADDRESS_SET=yes; shift ;;
    --fetch-runtime) FETCH_RUNTIME=yes ;;
    --install-missing-packages) INSTALL_PKGS=yes ;;
    -h|--help) sed -n '2,52p' "$0"; exit 0 ;;
    *) die "Opsi tidak dikenal: $1" ;;
  esac
  shift
done

[ -d "$DEPLOY_DIR/scripts" ] || die "Struktur paket tidak lengkap: deployment/scripts tidak ditemukan."
[ "$(id -u)" -eq 0 ] || die "Jalankan sebagai root di dalam LXC (sudo -i)."

# ---------------------------------------------------------------------------
# 1. Detect the real installation location (current/ or an older layout).
# ---------------------------------------------------------------------------
ACTIVE=""
for d in "$APP_ROOT/current" "$APP_ROOT"; do
  if [ -f "$d/view.jsp" ] || [ -f "$d/olap/view.jsp" ] || [ -f "$d/webapp/view.jsp" ] || [ -d "$d/webapp-src" ]; then
    ACTIVE="$d"; break
  fi
done
if [ -z "$ACTIVE" ]; then
  # Older installs may have the webapp deployed directly into a Tomcat webapps dir.
  for t in /opt/tomcat9 /opt/tomcat /usr/local/tomcat9 /var/lib/tomcat9; do
    if [ -d "$t/webapps/olap" ]; then ACTIVE="$t/webapps/olap"; break; fi
  done
fi
TOMCAT_HOME="$(systemctl show -p ExecStart --value kel02-tomcat 2>/dev/null | sed -n 's|.*\(/[^ ]*/bin/catalina.sh\).*|\1|p' | xargs -r dirname | xargs -r dirname || true)"
[ -n "$TOMCAT_HOME" ] && [ -d "$TOMCAT_HOME/webapps" ] || TOMCAT_HOME=""
if [ -n "$TOMCAT_HOME" ] && [ -d "$TOMCAT_HOME/webapps/olap" ]; then
  [ -n "$ACTIVE" ] || ACTIVE="$TOMCAT_HOME/webapps/olap"
fi
if [ -n "$ACTIVE" ]; then ok "Instalasi aktif terdeteksi: $ACTIVE"; else warn "Instalasi aktif tidak terdeteksi (akan dibuat baru di $APP_ROOT/current)."; fi
[ -n "$TOMCAT_HOME" ] && ok "Tomcat aktif: $TOMCAT_HOME" || warn "Tomcat 9 belum aktif (runtime terisolasi akan dipakai)."

# ---------------------------------------------------------------------------
# 2. Detect the existing MySQL server and database.
# ---------------------------------------------------------------------------
ENV_FILE=""
for f in "$APP_ROOT/config/kel02.env" "$APP_ROOT/current/config/kel02.env" "$APP_ROOT/shared/kel02.env"; do
  if [ -f "$f" ]; then ENV_FILE="$f"; break; fi
done
if [ -n "$ENV_FILE" ]; then
  # Only the non-secret keys are read.
  DB_HOST="${DB_HOST:-$(sed -n 's/^DW_HOST=//p' "$ENV_FILE" | head -1)}"
  DB_PORT="${DB_PORT:-$(sed -n 's/^DW_PORT=//p' "$ENV_FILE" | head -1)}"
fi
DB_HOST="${DB_HOST:-127.0.0.1}"; DB_PORT="${DB_PORT:-3306}"
case "$DB_HOST" in *[!A-Za-z0-9.:-]*) die "Host database tidak valid: $DB_HOST" ;; esac
case "$DB_PORT" in ''|*[!0-9]*) die "Port database tidak valid: $DB_PORT" ;; esac

MYSQL_CLIENT=""
for c in "$APP_ROOT/runtime/mysql/bin/mysql" mysql mariadb; do
  if [ -x "$c" ] || have "$c"; then MYSQL_CLIENT="$(command -v "$c" 2>/dev/null || printf '%s' "$c")"; break; fi
done
if [ -n "$MYSQL_CLIENT" ]; then
  ok "Klien mysql: $MYSQL_CLIENT"
else
  warn "Klien mysql tidak ditemukan di PATH - keberadaan database TIDAK disimpulkan dari ini."
fi
# Server detection: a listening port proves the server is there, even without the client.
if ss -lnt 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]$DB_PORT\$"; then
  ok "Server MySQL/MariaDB listen di $DB_HOST:$DB_PORT (dipertahankan, tidak dihentikan)"
elif [ "$DB_HOST" = 127.0.0.1 ] || [ "$DB_HOST" = localhost ]; then
  warn "Tidak ada listener MySQL di port $DB_PORT - periksa server database existing."
else
  warn "Tidak dapat memastikan listener di $DB_HOST:$DB_PORT dari LXC ini (jarak jauh)."
fi
if [ -n "$MYSQL_CLIENT" ] && [ -f "$APP_ROOT/private/mysql-root.pw" ]; then
  # Admin password via a private 600 option file, never on the command line.
  PROBE_CNF="$(mktemp)"; chmod 600 "$PROBE_CNF"
  printf '[client]\nuser=%s\npassword=%s\nhost=%s\nport=%s\nprotocol=tcp\n' \
    "$ADMIN_USER" "$(tr -d '\r\n' < "$APP_ROOT/private/mysql-root.pw")" "$DB_HOST" "$DB_PORT" > "$PROBE_CNF"
  FOUND="$("$MYSQL_CLIENT" --defaults-file="$PROBE_CNF" -N -B \
      -e "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$SCHEMA';" 2>/dev/null || true)"
  rm -f "$PROBE_CNF"
  if [ "$FOUND" = 1 ]; then
    ok "Database existing $SCHEMA ditemukan di $DB_HOST:$DB_PORT (tidak diimpor ulang)"
  else
    warn "Database $SCHEMA belum bisa diverifikasi (admin user/password / koneksi)."
  fi
fi

# ---------------------------------------------------------------------------
# 3. Detect the missing runtime pieces (report only unless --install-missing-packages).
# ---------------------------------------------------------------------------
JAVA_BIN=""
for j in "$APP_ROOT/runtime/java/bin/java" java; do
  if [ -x "$j" ] || have "$j"; then JAVA_BIN="$j"; break; fi
done
MISSING_PKGS=""
[ -n "$JAVA_BIN" ] && ok "Java: $JAVA_BIN ($("$JAVA_BIN" -version 2>&1 | head -1))" || MISSING_PKGS="$MISSING_PKGS openjdk-17-jre-headless"
[ -n "$MYSQL_CLIENT" ] && ok "Klien mysql tersedia" || MISSING_PKGS="$MISSING_PKGS default-mysql-client"
if have php; then
  if php -m 2>/dev/null | grep -qi '^pdo_mysql$'; then ok "PHP pdo_mysql tersedia ($(php -r 'echo PHP_VERSION;' 2>/dev/null))"
  else MISSING_PKGS="$MISSING_PKGS php-mysql"; fi
else
  MISSING_PKGS="$MISSING_PKGS php-fpm php-mysql"
fi
if [ -d "$APP_ROOT/runtime/tomcat" ] || [ -d "$DEPLOY_DIR/runtime/vendor" ]; then
  ok "Runtime terisolasi Kel02 (Tomcat/Mondrian/JPivot/JDBC) tersedia di paket/runtime."
else
  warn "Runtime terisolasi belum disiapkan - jalankan dengan --fetch-runtime."
fi
if [ -n "$MISSING_PKGS" ]; then
  if [ "$INSTALL_PKGS" = yes ]; then
    log "Memasang HANYA paket yang belum ada:$MISSING_PKGS"
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    # shellcheck disable=SC2086
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends $MISSING_PKGS
  else
    warn "Paket sistem yang belum ada:$MISSING_PKGS"
    warn "Jalankan ulang dengan --install-missing-packages untuk memasangnya (tanpa menyentuh Apache/PostgreSQL/Tunnel)."
  fi
fi
if have systemctl; then
  for s in apache2 postgresql cloudflared; do
    systemctl is-active --quiet "$s" 2>/dev/null && ok "$s aktif (TIDAK diubah)" || true
  done
fi

[ "$MODE" = preflight ] && { log "Preflight selesai: tidak ada perubahan pada host."; exit 0; }

# ---------------------------------------------------------------------------
# Credentials: always from files with 400/600 permissions, never printed.
# ---------------------------------------------------------------------------
if [ "$NON_INTERACTIVE" != yes ]; then
  if [ -z "$DB_HOST" ]; then
    DB_HOST="$(read -r -p "IP/host server MySQL existing [127.0.0.1]: " x; printf '%s' "${x:-127.0.0.1}")"
  fi
  if [ -z "$DB_PORT" ]; then
    DB_PORT="$(read -r -p "Port MySQL [3306]: " x; printf '%s' "${x:-3306}")"
  fi
  if [ "$ADMIN_USER_SET" != yes ]; then
    ADMIN_USER="$(read -r -p "Akun admin MySQL untuk provisioning [$ADMIN_USER]: " x; printf '%s' "${x:-$ADMIN_USER}")"
  fi
  NEW_ADMIN="$(read -r -p "Admin MySQL password file [$APP_ROOT/private/mysql-root.pw]: " x; printf '%s' "${x:-$APP_ROOT/private/mysql-root.pw}")"
  [ -z "$ADMIN_PW_FILE" ] && ADMIN_PW_FILE="$NEW_ADMIN"
  NEW_OLAP="$(read -r -p "Tomcat olap password file [$APP_ROOT/private/tomcat-olap.pw]: " x; printf '%s' "${x:-$APP_ROOT/private/tomcat-olap.pw}")"
  [ -z "$OLAP_PW_FILE" ] && OLAP_PW_FILE="$NEW_OLAP"
  NEW_RO="$(read -r -p "Read-only DB password file [$APP_ROOT/private/mysql-ro.pw]: " x; printf '%s' "${x:-$APP_ROOT/private/mysql-ro.pw}")"
  [ -z "$DB_PW_FILE" ] && DB_PW_FILE="$NEW_RO"
  [ -z "$PUBLIC_HOST" ] && PUBLIC_HOST="$(read -r -p "Hostname Cloudflare publik (boleh kosong): " x; printf '%s' "$x")"
  if [ "$LAN_ADDRESS_SET" != yes ]; then
    DEF_LAN="$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1)"
    LAN_ADDRESS="$(read -r -p "IP privat LXC untuk connector Cloudflare Tunnel [$DEF_LAN]: " x; printf '%s' "${x:-$DEF_LAN}")"
  fi
  [ "$ASSUME_YES" = yes ] || { read -r -p "Lanjutkan deployment sebagai admin MySQL '$ADMIN_USER'? [y/N] " a; case "$a" in y|Y) ;; *) die "Dibatalkan." ;; esac; }
fi
for f in "$ADMIN_PW_FILE" "$OLAP_PW_FILE" "$DB_PW_FILE"; do
  [ -f "$f" ] || die "File password wajib tidak ditemukan: $f"
  case "$(stat -c '%a' "$f")" in 400|600) ;; *) die "Permission $f harus 400/600." ;; esac
done

if [ "$MODE" = dry-run ]; then
  log "Dry-run: deteksi selesai, tidak ada perubahan."
  log "Rencana: backup privat -> stage release -> render config -> prepare DB existing (tanpa impor) -> start/healthcheck/security-gate -> rollback otomatis bila gagal."
  exit 0
fi

# ---------------------------------------------------------------------------
# 4. Private backup before any change.
# ---------------------------------------------------------------------------
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BK="$APP_ROOT/backups/deploy-$STAMP"
install -d -m 700 -o root -g root "$BK"
for f in "$APP_ROOT/config/kel02.env" "$APP_ROOT/config/tomcat/setenv.sh" "$APP_ROOT/config/tomcat/server.xml" "$APP_ROOT/config/tomcat/tomcat-users.xml"; do
  [ -f "$f" ] && install -m 600 -o root -g root "$f" "$BK/$(basename "$f")"
done
if [ -d "$APP_ROOT/current" ] || [ -n "$ACTIVE" ]; then
  readlink -f "$APP_ROOT/current" > "$BK/previous-release.txt" 2>/dev/null || printf '%s\n' "$ACTIVE" > "$BK/previous-release.txt"
fi
chmod 600 "$BK"/* 2>/dev/null || true
ok "Backup privat: $BK (mode 700)"

rollback() {
  warn "Health check gagal: rollback ke release sebelumnya."
  local prev; prev="$(cat "$BK/previous-release.txt" 2>/dev/null || true)"
  if [ -n "$prev" ] && [ -d "$prev" ]; then
    bash "$DEPLOY_DIR/scripts/activate-release.sh" --release-id "$(basename "$prev")" || warn "Aktivasi rollback gagal manual diperlukan."
    bash "$APP_ROOT/current/scripts/start.sh" || true
    bash "$APP_ROOT/current/scripts/healthcheck.sh" || warn "Rollback health check juga gagal - periksa log."
  else
    warn "Tidak ada release sebelumnya - konfigurasi lama ada di $BK."
  fi
}

# ---------------------------------------------------------------------------
# 5. Preflight + package verification + install/update.
# ---------------------------------------------------------------------------
PF_OPT=(); [ "$FETCH_RUNTIME" = yes ] && PF_OPT+=(--fetch-runtime); PF_OPT+=(--existing-db)
bash "$DEPLOY_DIR/scripts/preflight.sh" "${PF_OPT[@]}" || die "Preflight gagal."
bash "$DEPLOY_DIR/scripts/verify-package.sh" || die "Verifikasi paket gagal (checksum)."

RELEASE_ID="$STAMP"
FETCH_OPT=(); [ "$FETCH_RUNTIME" = yes ] && FETCH_OPT+=(--fetch-runtime)
bash "$DEPLOY_DIR/scripts/install.sh" --release-id "$RELEASE_ID" "${FETCH_OPT[@]}" --existing-db || die "install.sh gagal."

CFG_OPT=(--olap-password-file "$OLAP_PW_FILE" --db-password-file "$DB_PW_FILE"
         --db-mode existing --db-host "$DB_HOST" --db-port "$DB_PORT"
         --root-password-file "$ADMIN_PW_FILE")
[ -n "$PUBLIC_HOST" ] && CFG_OPT+=(--public-host "$PUBLIC_HOST")
[ -n "$LAN_ADDRESS" ] && CFG_OPT+=(--lan-address "$LAN_ADDRESS")
bash "$DEPLOY_DIR/scripts/configure.sh" "${CFG_OPT[@]}" || die "configure.sh gagal."

bash "$DEPLOY_DIR/scripts/prepare-database.sh" --db-password-file "$DB_PW_FILE" \
  --host "$DB_HOST" --port "$DB_PORT" --admin-user "$ADMIN_USER" \
  --admin-password-file "$ADMIN_PW_FILE" \
  || die "prepare-database.sh gagal (database existing tidak diubah)."

bash "$DEPLOY_DIR/scripts/activate-release.sh" --release-id "$RELEASE_ID" || die "activate-release.sh gagal."
bash "$DEPLOY_DIR/scripts/start.sh" || { rollback; die "start.sh gagal."; }
if ! bash "$DEPLOY_DIR/scripts/healthcheck.sh"; then rollback; die "Health check gagal."; fi
if ! bash "$DEPLOY_DIR/scripts/security-gate.sh"; then rollback; die "Security gate gagal."; fi
bash "$DEPLOY_DIR/scripts/regression-test.sh" || { rollback; die "Regression test gagal."; }

log "Deployment existing LXC selesai: release $RELEASE_ID aktif."
bash "$APP_ROOT/current/scripts/status.sh" || true
if [ -n "$TOMCAT_HOME" ] && [ -d "$TOMCAT_HOME/webapps/olap" ]; then
  log "Tomcat existing tetap dipakai di $TOMCAT_HOME (tidak diinstal ulang)."
fi
log "Rollback manual bila perlu: sudo bash $DEPLOY_DIR/ROLLBACK-KEL02.sh"
