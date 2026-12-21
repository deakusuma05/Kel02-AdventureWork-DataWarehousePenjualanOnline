#!/usr/bin/env bash
# Kelompok 02 - post-deployment verification (read-only).
# Usage: sudo bash VERIFY-KEL02.sh [--public-host <host>] [--json <file>]
# Re-runs health, regression, security gate and Cloudflare readiness checks
# and writes a sanitized machine-readable summary. It changes nothing.
set -euo pipefail
IFS=$'\n\t'
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT=/opt/kel02-dwo
CURRENT="$APP_ROOT/current"
PUBLIC_HOST=""
JSON_OUT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --public-host) PUBLIC_HOST="${2:-}"; shift ;;
    --json) JSON_OUT="${2:-}"; shift ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

[ -d "$CURRENT" ] || { echo "Release aktif tidak ditemukan: $CURRENT" >&2; exit 1; }
[ -d "$CURRENT/scripts" ] || { echo "scripts/ tidak ditemukan pada release aktif" >&2; exit 1; }

declare -A RESULT
overall=0
run() {
  local name="$1"; shift
  if "$@" >"/tmp/kel02-verify-$name.log" 2>&1; then
    RESULT[$name]=PASS
  else
    RESULT[$name]=FAIL
    overall=1
  fi
}

run healthcheck bash "$CURRENT/scripts/healthcheck.sh"
run regression bash "$CURRENT/scripts/regression-test.sh"
run security_gate bash "$CURRENT/scripts/security-gate.sh"
if [ -n "$PUBLIC_HOST" ]; then
  run cloudflare_readiness bash "$CURRENT/scripts/verify-cloudflare-readiness.sh" --public-host "$PUBLIC_HOST"
else
  RESULT[cloudflare_readiness]=SKIPPED_NO_HOST
fi

echo "KEL02 VERIFY SUMMARY"
for k in healthcheck regression security_gate cloudflare_readiness; do
  echo "  $k=${RESULT[$k]:-NOT_RUN}"
done
if [ -n "$JSON_OUT" ]; then
  mkdir -p "$(dirname "$JSON_OUT")"
  {
    printf '{\n  "generated_at": "%s",\n  "hostname": "%s",\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(hostname)"
    printf '  "healthcheck": "%s",\n  "regression": "%s",\n  "security_gate": "%s",\n  "cloudflare_readiness": "%s",\n' \
      "${RESULT[healthcheck]:-NOT_RUN}" "${RESULT[regression]:-NOT_RUN}" "${RESULT[security_gate]:-NOT_RUN}" "${RESULT[cloudflare_readiness]:-NOT_RUN}"
    printf '  "overall": "%s"\n}\n' "$([ $overall -eq 0 ] && echo PASS || echo FAIL)"
  } > "$JSON_OUT"
  echo "JSON: $JSON_OUT"
fi
exit $overall
