#!/usr/bin/env bash
# Kelompok 02 - static invariants of the deployment package (no server needed).
# Read-only: checks the shipped files, never changes them.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

W="$PKG_DIR/webapp-src"
Q="$W/WEB-INF/queries"

# --- Required package content ---------------------------------------------
check "VERSION ada" test -s "$PKG_DIR/VERSION"
check "schema OLAP ada" test -s "$PKG_DIR/olap/schema.xml"
check "query.mdx ada" test -s "$PKG_DIR/olap/query.mdx"
check "Caddyfile template ada" test -s "$PKG_DIR/config/Caddyfile.template"
check "INSTALL-KEL02.sh ada" test -s "$PKG_DIR/INSTALL-KEL02.sh"

# Regression guard: the tests directory itself must be complete. This test
# fails if its own content disappears again. REQUIRED-FILES lists paths
# relative to the deployment package root (e.g. "tests/README.md").
missing=0
while IFS= read -r rel; do
  [ -n "$rel" ] || continue
  [ -s "$PKG_DIR/$rel" ] || { fail "file tes wajib hilang/kosong: $rel"; missing=$((missing + 1)); }
done < "$TEST_DIR/REQUIRED-FILES"
[ "$missing" -eq 0 ] && pass "tests/REQUIRED-FILES lengkap ($(grep -c . "$TEST_DIR/REQUIRED-FILES") file)"

# --- Security descriptor: default-deny + FORM auth ------------------------
contains "web.xml default-deny (/*)" "$W/WEB-INF/web.xml" "<url-pattern>/*</url-pattern>"
contains "web.xml peran kel02-olap" "$W/WEB-INF/web.xml" "<role-name>kel02-olap</role-name>"
contains "web.xml FORM auth" "$W/WEB-INF/web.xml" "<auth-method>FORM</auth-method>"
not_contains "web.xml tanpa servlet MDX bebas" "$W/WEB-INF/web.xml" '<url-pattern>/mdxquery'
not_contains "web.xml tanpa XMLA" "$W/WEB-INF/web.xml" '<url-pattern>/xmla'

# --- Allowlisted query pages ----------------------------------------------
for i in 0 1 2 3 4 5 6 7; do
  f="$Q/kel02-0${i}_query.jsp"
  check "Q$i query page ada" test -s "$f"
  contains "Q$i memakai runtime-config.jspf" "$f" 'runtime-config.jspf'
  contains "Q$i memakai schema rilis" "$f" 'catalogUri="/WEB-INF/queries/adventureworks_online_sales.xml"'
  contains "Q$i tanpa connection pooling" "$f" 'connectionPooling="false"'
  not_contains "Q$i tanpa password literal" "$f" 'jdbcPassword="[^{<]'
done

# --- Cube schema is the single canonical definition ------------------------
check "schema cube OnlineSalesCube" grep -qxF '  <Cube name="OnlineSalesCube" defaultMeasure="Sales Amount" cache="true" enabled="true">' "$PKG_DIR/olap/schema.xml" || grep -q 'Cube name="OnlineSalesCube"' "$PKG_DIR/olap/schema.xml"
check "schema tanpa tabel demo p13" bash -c "! grep -q 'p13' '$PKG_DIR/olap/schema.xml'"
check "schema salinan webapp identik" cmp -s "$PKG_DIR/olap/schema.xml" "$W/WEB-INF/queries/adventureworks_online_sales.xml"

# --- OLAP entry page contract ----------------------------------------------
check "view.jsp ada" test -s "$W/view.jsp"
check "index.jsp daftar cube ada" test -s "$W/index.jsp"
contains "mondrian.jsp id query01" "$W/WEB-INF/queries/mondrian.jsp" 'id="query01"'
contains "view.jsp judul AdventureWorks" "$W/view.jsp" 'AdventureWorks Online Sales - Kelompok 2'
contains "view.jsp query=mondrian default" "$W/view.jsp" 'mondrian'

# --- Loopback-only bindings ------------------------------------------------
contains "Tomcat bind 127.0.0.1" "$PKG_DIR/config/tomcat-server.xml.template" 'address="127.0.0.1"'
contains "konteks Tomcat /olap" "$PKG_DIR/config/tomcat-server.xml.template" 'path="/olap"'
contains "Caddy bind 127.0.0.1" "$PKG_DIR/config/Caddyfile.template" 'bind 127.0.0.1'
contains "Caddy proxy /olap/*" "$PKG_DIR/config/Caddyfile.template" 'handle /olap/*'
contains "Caddy host allowlist" "$PKG_DIR/config/Caddyfile.template" '@badHost not host'
# FORM auth only works if the realm can verify the salted digest from
# configure.sh: the credential handler and the user database must be wired.
contains "Tomcat UserDatabase realm" "$PKG_DIR/config/tomcat-server.xml.template" 'resourceName="UserDatabase"'
contains "Tomcat MessageDigest handler SHA-256" "$PKG_DIR/config/tomcat-server.xml.template" 'MessageDigestCredentialHandler'
contains "Tomcat handler 1000 iterasi" "$PKG_DIR/config/tomcat-server.xml.template" 'iterations="1000"'
# encoding= is a charset name, not the output format: setting it to "hex"
# silently disables digest matching (Tomcat logs SEVERE and keeps UTF-8).
not_contains "Tomcat handler tanpa encoding=hex" "$PKG_DIR/config/tomcat-server.xml.template" 'encoding="hex"'
contains "configure.sh hash salt+password" "$PKG_DIR/scripts/configure.sh" 'sha256(salt + pw)'
# Stored format must be salt$iterations$hash; the reverse order silently
# breaks FORM authentication.
contains "configure.sh format salt\$iterasi\$hash" "$PKG_DIR/scripts/configure.sh" 'password="$SALT\$$ITER\$$HASH"'
not_contains "configure.sh bukan hash\$salt\$iterasi" "$PKG_DIR/scripts/configure.sh" 'password="$HASH\$'
not_contains "Caddy tanpa proxy MySQL" "$PKG_DIR/config/Caddyfile.template" 'reverse_proxy[^\n]*3306'
not_contains "Caddy tanpa proxy Tomcat langsung ke browser" "$PKG_DIR/config/Caddyfile.template" 'reverse_proxy 127.0.0.1:8080/\{'

# --- Rollback restores the deployed webapp ---------------------------------
# The webapp lives outside the release tree (runtime/tomcat-webapp/olap), so a
# rollback that only moves /opt/kel02-dwo/current would keep the newer JSPs.
check "deploy-webapp.sh ada" test -s "$PKG_DIR/scripts/deploy-webapp.sh"
contains "install.sh memakai deploy-webapp.sh" "$PKG_DIR/scripts/install.sh" 'deploy-webapp.sh" "$REL"'
contains "rollback.sh membangun ulang webapp" "$PKG_DIR/scripts/rollback.sh" 'WEBAPP_DEPLOY'
contains "rollback.sh memakai deploy-webapp.sh" "$PKG_DIR/scripts/rollback.sh" 'deploy-webapp.sh'

# --- No secrets or private dumps in the package ---------------------------
# Real secret material only: private keys, or an assignment of a literal
# password (option names such as --root-password-file are not secrets).
leaks="$(grep -RIl --exclude-dir=runtime --exclude=SHA256SUMS --exclude=MANIFEST.json \
  -E '(BEGIN (RSA|OPENSSH|EC|PGP) PRIVATE KEY|(^|[^[:alnum:]_-])(password|passwd|pwd)[[:space:]]*=[[:space:]]*["'"'"']?[A-Za-z0-9!@#%^&*_+.-]{12,})' "$PKG_DIR" 2>/dev/null || true)"
if [ -z "$leaks" ]; then pass "tidak ada kunci/password privat"; else fail "kemungkinan rahasia: $leaks"; fi
check "tidak ada dump SQL privat" bash -c "! find '$PKG_DIR' -name '*.sql' | grep -q ."

# --- Read-only database identity ------------------------------------------
contains "akun read-only dipakai API" "$PKG_DIR/app/dashboard/api/dashboard.php" "kel02_local_olap_ro"
contains "akun read-only dipakai JPivot" "$W/WEB-INF/jspf/runtime-config.jspf" 'kel02_local_olap_ro'
not_contains "tanpa password hardcoded di JPivot" "$W/WEB-INF/jspf/runtime-config.jspf" 'jdbcPassword="[A-Za-z0-9]'

summary
