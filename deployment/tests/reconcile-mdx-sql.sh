#!/usr/bin/env bash
# Kelompok 02 - reconcile every shipped MDX against the SQL comparator on the
# SAME aggregation level, using the real Mondrian runtime and MySQL.
#
# Runs only when a database is reachable (it is optional in CI):
#   KEL02_JDBC='jdbc:mysql://127.0.0.1:3306/adventureworks_dw_fp_final?...' \
#   KEL02_DB_USER=root KEL02_DB_PASS='' bash tests/reconcile-mdx-sql.sh
#
# It compiles a small Java harness against the shipped Mondrian jar. Without a
# JDK, the Mondrian jar or KEL02_JDBC it SKIPs (exit 0) instead of pretending a
# PASS: static MDX/schema checks live in mdx-schema-consistency.sh.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

JDBC="${KEL02_JDBC:-}"
USER="${KEL02_DB_USER:-}"
PASS="${KEL02_DB_PASS:-}"
LIB="$PKG_DIR/runtime/jpivot-webapp/WEB-INF/lib"
SCHEMA="$PKG_DIR/olap/schema.xml"

if [ -z "$JDBC" ]; then
  echo "[RECON] dilewati: set KEL02_JDBC (+ KEL02_DB_USER/KEL02_DB_PASS) untuk menguji MDX vs SQL."
  exit 0
fi
if ! command -v javac >/dev/null 2>&1 && [ -z "${JAVA_HOME:-}" ]; then
  echo "[RECON] dilewati: javac tidak tersedia."
  exit 0
fi
[ -d "$LIB" ] && ls "$LIB"/*.jar >/dev/null 2>&1 || { echo "[RECON] dilewati: jar Mondrian tidak ada di $LIB"; exit 0; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/src/kel02verify" "$TMP/classes"
cp "$PKG_DIR/tools/Reconcile.java" "$TMP/src/kel02verify/Reconcile.java"

CP=""
for j in "$LIB"/*.jar; do CP="$CP:$j"; done
CP="${CP#:}"
JAVAC="${JAVA_HOME:+$JAVA_HOME/bin/}javac"
# The shipped Mondrian 3.2 needs Java 11 at runtime (Xerces ElementTraversal),
# even though the bytecode is compiled for Java 8. Run with `java` from PATH.
JAVA="java"
"$JAVAC" -encoding UTF-8 -cp "$CP" -d "$TMP/classes" "$TMP/src/kel02verify/Reconcile.java"
"$JAVA" -cp "$TMP/classes:$CP" kel02verify.Reconcile "$SCHEMA" "$JDBC" "${USER:-root}" "${PASS:--}"
