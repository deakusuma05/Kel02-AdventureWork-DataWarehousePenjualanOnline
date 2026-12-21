#!/usr/bin/env bash
# Kelompok 02 - local acceptance runner for the deployment package (Windows/Git Bash).
set -uo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
P="$(cd "$D/.." && pwd)"
cd "$P"
echo "== verify-package.sh --full"
bash scripts/verify-package.sh --full; echo "verify exit=$?"
echo "== tests/run-all.sh"
bash tests/run-all.sh; echo "tests exit=$?"
