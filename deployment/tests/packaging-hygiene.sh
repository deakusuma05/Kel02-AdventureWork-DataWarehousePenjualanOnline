#!/usr/bin/env bash
# Kelompok 02 - packaging hygiene checks (LF endings, shebang, exec bit).
set -uo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
P="$(cd "$D/.." && pwd)"
rc=0

# Every shell script in the package must use LF, start with a shebang and be executable.
while IFS= read -r f; do
  rel="${f#$P/}"
  if grep -qU $'\r' "$f"; then echo "FAIL CRLF: $rel"; rc=1; fi
  if [ "$(head -c2 "$f")" != "#!" ]; then echo "FAIL shebang: $rel"; rc=1; fi
  if [ ! -x "$f" ]; then echo "FAIL exec-bit: $rel"; rc=1; fi
done < <(find "$P" \( -path "$P/runtime" -o -path "$P/app" -o -path "$P/olap" \) -prune -o -type f -name '*.sh' -print)

# Path capitalisation: required names must exist exactly as spelled.
for rel in INSTALL-KEL02.sh UPDATE-KEL02.sh VERIFY-KEL02.sh ROLLBACK-KEL02.sh LXC-PREFLIGHT.sh \
           scripts/install.sh scripts/preflight.sh scripts/verify-package.sh scripts/deploy-webapp.sh \
           scripts/lib-db-config.sh scripts/prepare-database.sh \
           tests/run-all.sh tests/static-invariants.sh tests/package-completeness.sh; do
  [ -f "$P/$rel" ] || { echo "FAIL path: $rel"; rc=1; }
done

[ $rc -eq 0 ] && echo "OK packaging hygiene"
exit $rc
