#!/usr/bin/env bash
# Kelompok 02 - run every deployment package test.
# Usage: bash tests/run-all.sh [--live]
set -euo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
rc=0
bash "$D/package-completeness.sh" || rc=1
bash "$D/packaging-hygiene.sh" || rc=1
bash "$D/static-invariants.sh" || rc=1
bash "$D/configure-secrets-idempotent.sh" || rc=1
bash "$D/validate-database-runtime.sh" || rc=1
bash "$D/fetch-runtime-forwarding.sh" || rc=1
bash "$D/olap-proxy-config.sh" || rc=1
bash "$D/caddy-lan-bind.sh" || rc=1
bash "$D/olap-landing.sh" || rc=1
bash "$D/olap-visual.sh" || rc=1
bash "$D/pb-contract.sh" || rc=1
bash "$D/db-naming-contract.sh" || rc=1
bash "$D/mdx-schema-consistency.sh" || rc=1
if [ "${1:-}" = "--live" ]; then
  bash "$D/live-smoke.sh" || rc=1
else
  echo "[TEST] live-smoke dilewati (gunakan --live untuk menguji stack berjalan)."
fi
exit "$rc"
