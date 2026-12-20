#!/usr/bin/env bash
# Kelompok 02 - shared helpers for the deployment package tests.
# Pure bash, no secrets, no network access by itself.
set -euo pipefail

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PKG_DIR="$(cd "$TEST_DIR/.." && pwd)"

PASS=0
FAIL=0
FAILED_NAMES=""

pass() { PASS=$((PASS + 1)); printf '[TEST] PASS  %s\n' "$*"; }
fail() { FAIL=$((FAIL + 1)); FAILED_NAMES="$FAILED_NAMES\n  - $*"; printf '[TEST] FAIL  %s\n' "$*" >&2; }

# check <label> <command...>
check() {
  local label="$1"; shift
  if "$@" >/dev/null 2>&1; then pass "$label"; else fail "$label"; fi
}

# contains <label> <file> <literal text>
contains() {
  local label="$1" file="$2" text="$3"
  if [ -f "$file" ] && grep -qF -- "$text" "$file"; then pass "$label"; else fail "$label ($file tidak memuat: $text)"; fi
}

# not_contains <label> <file> <extended regex>
not_contains() {
  local label="$1" file="$2" pattern="$3"
  if [ -f "$file" ] && ! grep -Eq -- "$pattern" "$file"; then pass "$label"; else fail "$label ($file memuat pola terlarang: $pattern)"; fi
}

# matches <label> <file> <extended regex>
matches() {
  local label="$1" file="$2" pattern="$3"
  if [ -f "$file" ] && grep -Eq -- "$pattern" "$file"; then pass "$label"; else fail "$label ($file tidak cocok: $pattern)"; fi
}

summary() {
  printf '\n[TEST] Ringkasan: %d lulus, %d gagal\n' "$PASS" "$FAIL"
  if [ "$FAIL" -ne 0 ]; then
    printf '[TEST] Yang gagal:%b\n' "$FAILED_NAMES" >&2
    return 1
  fi
  return 0
}
