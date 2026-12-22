#!/usr/bin/env bash
# Regenerate the anonymised public snapshot from the canonical DW (read-only).
# Secrets come from the environment; nothing is printed.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
OUT="${1:-deployment/app/assets/data/snapshot-anonymized.json}"
PHP="${PHP:-$(command -v php || true)}"
[ -n "$PHP" ] || { echo "php client not found (set PHP=...)." >&2; exit 1; }
NODE="${NODE:-$(command -v node || true)}"
[ -n "$NODE" ] || { echo "node not found (set NODE=...)." >&2; exit 1; }
: "${DW_HOST:?}" "${DW_PORT:?}" "${DW_DATABASE:?}" "${DW_USER:?}" "${DW_PASSWORD:?}"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
"$PHP" scripts/build-snapshot.php > "$TMP"
"$NODE" -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));' "$TMP"
mv "$TMP" "$OUT"
cp -f "$OUT" vercel-site/assets/data/snapshot-anonymized.json
printf 'snapshot regenerated: %s (%s bytes)\n' "$OUT" "$(wc -c < "$OUT")"
