#!/usr/bin/env bash
# Kelompok 02 - (re)assemble the sanitized JPivot webapp for a release.
# Usage: sudo bash scripts/deploy-webapp.sh <release-dir>
# Used by install.sh and rollback.sh: the deployed webapp under
# runtime/tomcat-webapp/olap must always come from the ACTIVE release,
# otherwise a rollback would leave the newer JSPs in place.
set -euo pipefail
IFS=$'\n\t'
umask 077

[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
REL="${1:-}"
[ -n "$REL" ] && [ -d "$REL" ] || { echo "Usage: deploy-webapp.sh <release-dir>" >&2; exit 1; }
APP_ROOT=/opt/kel02-dwo
RUNTIME="$APP_ROOT/runtime"
log() { printf '[WEBAPP] %s\n' "$*"; }
die() { printf '[WEBAPP] FAIL: %s\n' "$*" >&2; exit 1; }

WEBAPP="$RUNTIME/tomcat-webapp/olap"
[ -d "$REL/webapp-src/WEB-INF" ] || die "webapp-src tidak lengkap di $REL."
[ -d "$REL/runtime/jpivot-webapp/WEB-INF" ] || die "runtime/jpivot-webapp tidak lengkap di $REL."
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
# Legacy context name from earlier releases is no longer served.
rm -rf "$RUNTIME/tomcat-webapp/mondrian"
chown -R kel02-olap:kel02-olap "$RUNTIME/tomcat-webapp"
find "$RUNTIME/tomcat-webapp" -type d -exec chmod 755 {} +
log "Webapp dibangun dari release: $(basename "$REL")"
