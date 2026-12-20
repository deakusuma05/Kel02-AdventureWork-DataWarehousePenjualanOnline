#!/usr/bin/env bash
# Kelompok 02 - regression guard for the deployment package contents.
# Fails when a required directory/file disappears from a clean checkout again
# (e.g. tests/ was once silently dropped because of a stale .gitignore rule).
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

# Every directory verify-package.sh requires must exist and be non-empty.
for d in app olap runtime config database security systemd scripts tests evidence docs; do
  if [ -d "$PKG_DIR/$d" ]; then
    if [ -z "$(ls -A "$PKG_DIR/$d")" ]; then fail "direktori wajib kosong: $d/"; else pass "direktori wajib berisi: $d/"; fi
  else
    fail "direktori wajib hilang: $d/"
  fi
done

# tests/ is tracked in Git: a clean clone must carry it (not just a local copy).
# Paths are relative to the repository root, so they include deployment/.
if git -C "$PKG_DIR/.." rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  REL="$(basename "$PKG_DIR")"
  if git -C "$PKG_DIR/.." ls-files --error-unmatch "$REL/tests/README.md" >/dev/null 2>&1; then
    pass "tests/README.md terlacak di Git"
  else
    fail "tests/README.md tidak terlacak di Git (cek .gitignore)"
  fi
  if git -C "$PKG_DIR/.." check-ignore -q "$REL/tests/" 2>/dev/null; then
    fail "tests/ diabaikan oleh .gitignore"
  else
    pass "tests/ tidak diabaikan Git"
  fi
fi

# Scripts referenced by the tests must ship with the package.
for s in scripts/deploy-webapp.sh scripts/verify-package.sh \
         scripts/lib-db-config.sh scripts/prepare-database.sh; do
  check "skrip paket ada: $s" test -s "$PKG_DIR/$s"
done

# The verifier itself must require tests/ (do not weaken it to force PASS).
contains "verify-package.sh mewajibkan tests/" "$PKG_DIR/scripts/verify-package.sh" 'tests evidence docs'

summary
