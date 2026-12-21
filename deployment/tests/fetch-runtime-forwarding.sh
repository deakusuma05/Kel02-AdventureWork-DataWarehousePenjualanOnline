#!/usr/bin/env bash
# Regression: --fetch-runtime must reach preflight.sh / install.sh as its OWN
# argument. The scripts use IFS=$'\n\t', so a space-joined option string
# ("--fetch-runtime --existing-db") is passed as ONE argument and silently
# ignored by the target's `case` parser - the original LXC failure.
# Functional part: INSTALL-KEL02.sh --preflight with a stub preflight.sh that
# records "$@". Static part: DEPLOY-EXISTING-LXC.sh forwards with arrays.
set -euo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FAIL=0
pass() { echo "[TEST] PASS  $*"; }
fail() { echo "[TEST] FAIL  $*"; FAIL=1; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/pkg/scripts"
cp "$D/INSTALL-KEL02.sh" "$TMP/pkg/"
cat > "$TMP/pkg/scripts/preflight.sh" <<'STUB'
#!/usr/bin/env bash
# Stub: records the exact argument vector it received.
printf '%s\n' "$@" > "$(cd "$(dirname "$0")/.." && pwd)/preflight-args.txt"
STUB
chmod 755 "$TMP/pkg/scripts/preflight.sh"
( cd "$TMP/pkg" && bash INSTALL-KEL02.sh --preflight --fetch-runtime >/dev/null 2>&1 ) || true
if grep -qx -- '--fetch-runtime' "$TMP/pkg/preflight-args.txt" 2>/dev/null; then
  pass "INSTALL-KEL02 --preflight meneruskan --fetch-runtime sebagai argumen terpisah"
else
  fail "INSTALL-KEL02 tidak meneruskan --fetch-runtime (argumen: $(tr '\n' ' ' < "$TMP/pkg/preflight-args.txt" 2>/dev/null))"
fi

# Static: the existing-DB entrypoint builds the option vectors with arrays.
grep -q 'PF_OPT+=(--fetch-runtime)' "$D/DEPLOY-EXISTING-LXC.sh" \
  && pass "DEPLOY membangun PF_OPT sebagai array" || fail "DEPLOY tidak memakai array untuk PF_OPT"
grep -q '"${PF_OPT\[@\]}"' "$D/DEPLOY-EXISTING-LXC.sh" \
  && pass "DEPLOY memanggil preflight dengan \"\${PF_OPT[@]}\"" || fail "DEPLOY memanggil preflight tanpa array"
grep -q 'FETCH_OPT+=(--fetch-runtime)' "$D/DEPLOY-EXISTING-LXC.sh" \
  && pass "DEPLOY membangun FETCH_OPT sebagai array" || fail "DEPLOY tidak memakai array untuk FETCH_OPT"
grep -q '"${FETCH_OPT\[@\]}"' "$D/DEPLOY-EXISTING-LXC.sh" \
  && pass "DEPLOY memanggil install dengan \"\${FETCH_OPT[@]}\"" || fail "DEPLOY memanggil install tanpa array"
grep -Eq 'bash .*\$PF_OPT([^ (]|$)' "$D/DEPLOY-EXISTING-LXC.sh" "$D/INSTALL-KEL02.sh" \
  && fail "masih ada \$PF_OPT tidak di-array (dipecah IFS)" || pass "tidak ada \$PF_OPT tidak di-array"
grep -Eq 'bash .*\$FETCH_OPT([^ (]|$)' "$D/DEPLOY-EXISTING-LXC.sh" "$D/INSTALL-KEL02.sh" \
  && fail "masih ada \$FETCH_OPT tidak di-array (dipecah IFS)" || pass "tidak ada \$FETCH_OPT tidak di-array"
# `cmd ${VAR:+--opt "$VAR"}` expands to ONE word under IFS=$'\n\t' (the separator
# is a space), so the target sees `--opt value` as a single argument.
grep -Eq '\\$\{[A-Z_]+:\+--' "$D/INSTALL-KEL02.sh" "$D/DEPLOY-EXISTING-LXC.sh" \
  && fail "masih ada \${VAR:+--opt ...} (satu argumen di bawah IFS)" || pass "tidak ada \${VAR:+--opt} di path deploy"

# Static: lists iterated under IFS=$'\n\t' must be split explicitly.
for f in scripts/start.sh scripts/healthcheck.sh scripts/preflight.sh scripts/configure.sh scripts/prepare-database.sh; do
  if grep -Eq 'for \w+ in \$(SERVICES|LOCAL_PORTS|UNITS|PORTS|PORT_PAIRS|UNITS_TO_INSTALL|RO_HOSTS)( |;)' "$D/$f"; then
    fail "$f mengiterasi daftar tanpa pemisah eksplisit (IFS)"
  else
    pass "$f mengiterasi daftar dengan benar"
  fi
done

[ "$FAIL" -eq 0 ] && { echo "[TEST] Ringkasan: forwarding --fetch-runtime OK"; exit 0; }
echo "[TEST] Ringkasan: forwarding --fetch-runtime GAGAL"; exit 1
