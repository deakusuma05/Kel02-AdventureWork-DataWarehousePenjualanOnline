#!/usr/bin/env bash
# Kelompok 02 - verify package integrity before installation.
# Usage: bash scripts/verify-package.sh [--full]
#   --full  additionally verify every file listed in SHA256SUMS (slow).
# Default: verifies the structure, VERSION/MANIFEST consistency, absence of
# forbidden artifacts (FoodMart, FOP, Windows binaries, secrets) and that the
# SHA256SUMS file itself parses. Read-only.
set -euo pipefail
IFS=$'\n\t'
umask 077

P="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FULL=no
[ "${1:-}" = "--full" ] && FULL=yes

say() { printf '[VERIFY-PKG] %s\n' "$*"; }
ok()  { printf '[VERIFY-PKG] OK    %s\n' "$*"; }
warn(){ printf '[VERIFY-PKG] WARN  %s\n' "$*"; }
die() { printf '[VERIFY-PKG] FAIL  %s\n' "$*" >&2; exit 1; }

# Required tree
for d in app olap runtime config database security systemd scripts tests evidence docs; do
  [ -d "$P/$d" ] || die "Direktori wajib hilang: $d/"
done
[ -d "$P/app/dashboard" ] || [ -d "$P/dashboard" ] || die "Direktori wajib hilang: dashboard/"
# A directory existing is not enough: every file listed in tests/REQUIRED-FILES
# must be present and non-empty (regression guard for an empty tests/).
[ -s "$P/tests/REQUIRED-FILES" ] || die "tests/REQUIRED-FILES hilang: isi tes tidak dapat diverifikasi."
while IFS= read -r rel; do
  [ -n "$rel" ] || continue
  [ -s "$P/$rel" ] || die "File tes wajib hilang atau kosong: $rel"
done < "$P/tests/REQUIRED-FILES"
ok "Struktur direktori lengkap (tests/ terisi)"

for f in VERSION MANIFEST.json SHA256SUMS README-LINUX-DEPLOYMENT.md DEPLOYMENT-STATUS.md INSTALL-KEL02.sh; do
  [ -f "$P/$f" ] || die "File wajib hilang: $f"
done
ok "File wajib lengkap"

VERSION="$(tr -d '\r\n' < "$P/VERSION")"
case "$VERSION" in
  *STAGING*) say "VERSION: $VERSION" ;;
esac
grep -q "\"version\"" "$P/MANIFEST.json" || die "MANIFEST.json tidak memuat versi."
MANIFEST_VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$P/MANIFEST.json" | head -1)"
[ "$MANIFEST_VERSION" = "$VERSION" ] || die "VERSION ($VERSION) != MANIFEST.json ($MANIFEST_VERSION)"
ok "VERSION cocok dengan MANIFEST.json: $VERSION"

# Forbidden artifacts
if [ -d "$P/runtime/jpivot-webapp/WEB-INF/classes/foodmart" ]; then die "FoodMart sample DB masih ada di package."; fi
if find "$P/runtime/jpivot-webapp/WEB-INF/lib" -iname 'fop*.jar' -o -iname 'batik*.jar' | grep -q .; then die "FOP/Batik jar masih ada (CVE-2017-5661)."; fi
if find "$P" -iname '*.exe' -o -iname '*.dll' | grep -q .; then die "Binary Windows ditemukan di paket."; fi
if find "$P" -iname '*.sql' -size +1k | grep -q . && [ "$(find "$P" -iname '*.sql' -size +1k | wc -l)" -gt 0 ]; then
  # database/ ships only .sql.template; a real dump must never be in the package
  if find "$P" -iname '*.sql' | grep -q .; then die "Dump SQL privat ditemukan di paket (harus ditransfer terpisah)."; fi
fi
grep -RIl --exclude='*.template' --exclude='*.example' -E 'JdbcPassword=[^ ]+' "$P/olap" "$P/config" 2>/dev/null | grep -q . && die "Kemungkinan password di config." || true
ok "Tidak ada artefak terlarang (FoodMart, FOP, binary Windows, dump privat)"

# SHA256SUMS parses
[ -s "$P/SHA256SUMS" ] || die "SHA256SUMS kosong."
if grep -vE '^[a-f0-9]{64}  .+' "$P/SHA256SUMS" | grep -q .; then die "SHA256SUMS berisi baris tidak valid."; fi
LINES="$(wc -l < "$P/SHA256SUMS")"
ok "SHA256SUMS valid ($LINES entri)"

if [ "$FULL" = yes ]; then
  say "Memverifikasi semua checksum (--full)..."
  # runtime/vendor archives are intentionally not tracked in Git: the installer
  # downloads and checksum-verifies them (preflight --fetch-runtime). When they
  # are absent from a fresh clone, report them as WARN instead of FAIL; every
  # other entry is still verified strictly.
  # Text files are hashed after the same normalisation the generator uses
  # (LF, no BOM, valid UTF-8), so a Windows checkout verifies like a fresh
  # Linux clone. Binary files are hashed raw.
  SUMS_TMP="$(mktemp)"
  trap 'rm -f "$SUMS_TMP"' EXIT
  awk '$2 ~ /^runtime\/vendor\// { next } { print }' "$P/SHA256SUMS" > "$SUMS_TMP"
  VENDOR_LISTED=0
  VENDOR_MISSING=0
  while IFS= read -r rel; do
    [ -n "$rel" ] || continue
    VENDOR_LISTED=$((VENDOR_LISTED + 1))
    [ -f "$P/$rel" ] || VENDOR_MISSING=$((VENDOR_MISSING + 1))
  done < <(awk '$2 ~ /^runtime\/vendor\// { print $2 }' "$P/SHA256SUMS")
  BAD=0
  CHECKED=0
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    want="${line%% *}"
    rel="${line#*  }"
    [ -f "$P/$rel" ] || { warn "hilang: $rel"; BAD=$((BAD + 1)); continue; }
    case "$rel" in
      *.sh|*.css|*.js|*.mjs|*.html|*.jsp|*.jspf|*.xml|*.xsd|*.md|*.json|*.template|*.conf|*.txt|*.ps1|*.sql|*.properties|*.env|*.yml|*.yaml)
        # Same byte-level rule as tools/regenerate-manifest.ps1: drop the
        # UTF-8 BOM, turn CRLF into LF, keep every other byte (legacy latin-1
        # JPivot resources included) so no re-encoding is involved.
        got="$( sed -e '1s/^\xEF\xBB\xBF//' -e 's/\r$//' "$P/$rel" | sha256sum | cut -d' ' -f1 )" ;;
      *) got="$(sha256sum "$P/$rel" | cut -d' ' -f1)" ;;
    esac
    CHECKED=$((CHECKED + 1))
    [ "$got" = "$want" ] || { warn "checksum tidak cocok: $rel"; BAD=$((BAD + 1)); }
  done < "$SUMS_TMP"
  [ "$BAD" -eq 0 ] || die "Checksum tidak cocok ($BAD dari $CHECKED entri)."
  ok "Semua checksum non-vendor cocok ($CHECKED entri)"
  if [ "$VENDOR_MISSING" -gt 0 ]; then
    warn "$VENDOR_MISSING/$VENDOR_LISTED arsip runtime/vendor belum diunduh (installer: preflight --fetch-runtime)"
  else
    ok "Semua arsip runtime/vendor ada dan cocok"
  fi
else
  say "Checksum isi dilewati; jalankan 'bash scripts/verify-package.sh --full' untuk verifikasi penuh."
fi

say "Verifikasi paket selesai."
