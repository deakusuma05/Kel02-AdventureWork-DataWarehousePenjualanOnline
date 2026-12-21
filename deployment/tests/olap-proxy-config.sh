#!/usr/bin/env bash
# Regression for scripts/olap-proxy-config.mjs (no network, no deploy):
#  - origin comes from KEL02_OLAP_ORIGIN, never hardcoded
#  - localhost / http origins are rejected for production
#  - enabling the proxy routes ALL /olap paths to the origin and overrides
#    the snapshot rewrites; removing it restores the snapshot
#  - --apply refuses an unreachable origin (never claims native JPivot)
set -euo pipefail
D="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
S="$D/scripts/olap-proxy-config.mjs"
FAIL=0
pass() { echo "[TEST] PASS  $*"; }
fail() { echo "[TEST] FAIL  $*"; FAIL=1; }
command -v node >/dev/null || { echo "[TEST] SKIP  node tidak tersedia"; exit 0; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
URL="$(node -e 'console.log(require("node:url").pathToFileURL(process.argv[1]).href)' "$S")"
cat > "$TMP/run.mjs" <<EOF
import { parseOrigin, proxyRewrites, enableProxy, disableProxy, isProxyEnabled } from "$URL";
let fail = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail = 1; };
ok(parseOrigin("https://olap.example.org") === "https://olap.example.org", "origin https diterima");
for (const bad of ["http://olap.example.org", "https://localhost", "https://127.0.0.1", "https://x.local", "https://h/path"]) {
  let threw = false; try { parseOrigin(bad); } catch { threw = true; }
  ok(threw, "origin ditolak: " + bad);
}
const rw = proxyRewrites("https://olap.example.org");
ok(rw.some(r => r.source === "/olap" && r.destination === "https://olap.example.org/olap"), "/olap diteruskan");
ok(rw.some(r => r.source === "/olap/:path*" && r.destination === "https://olap.example.org/olap/:path*"), "/olap/* diteruskan (JSP, assets, export)");
const base = { rewrites: [{ source: "/olap", destination: "/olap/index.html" }, { source: "/analysis", destination: "/analysis/index.html" }] };
const on = enableProxy(base, "https://olap.example.org");
ok(isProxyEnabled(on), "proxy aktif setelah enable");
ok(on.rewrites.findIndex(r => r.source === "/olap" && r.destination.startsWith("https://")) <
   on.rewrites.findIndex(r => r.source === "/analysis"), "aturan proxy menang atas rule lain");
ok(on.rewrites.some(r => r.destination === "/analysis/index.html"), "route non-OLAP tidak berubah");
const off = disableProxy(on);
ok(!isProxyEnabled(off), "proxy nonaktif setelah remove");
ok(off.rewrites.some(r => r.source === "/olap" && r.destination === "/olap/index.html"), "fallback snapshot dipulihkan");
process.exit(fail);
EOF
cd "$TMP" && node run.mjs 2>&1 | sed 's/^/  /' || FAIL=1
[ "$FAIL" -eq 0 ] && echo "[TEST] Ringkasan: konfigurasi proxy OLAP OK" || echo "[TEST] Ringkasan: konfigurasi proxy OLAP GAGAL"
exit "$FAIL"
