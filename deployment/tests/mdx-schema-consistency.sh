#!/usr/bin/env bash
# Kelompok 02 - regression guard: every MDX reference shipped by the release
# must exist in the Mondrian schema that the Tomcat webapp actually loads.
#
# This is the class of bug behind the production HTTP 500:
#   Mondrian Error: MDX object '[Waktu].[Semua Waktu]' not found
# (the old schema called the dimension [Tanggal] with all-member [Semua Tanggal])
# and behind the invalid currency query:
#   [Mata Uang].[ID Kurs].[Status Kurs].Members
# ([Status Kurs] is a PROPERTY of level [ID Kurs], not a level/member).
#
# Static and read-only: parses olap/schema.xml, then every MDX source
# (JPivot JSP, MDX files, inspector/dashboard JS). No server, no database.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SC="$PKG_DIR/olap/schema.xml"
W="$PKG_DIR/webapp-src"
Q="$W/WEB-INF/queries"

check "schema XML ada" test -s "$SC"

# --- schema contract -------------------------------------------------------
CUBE="$(sed -n 's/.*<Cube name="\([^"]*\)".*/\1/p' "$SC" | head -1)"
[ -n "$CUBE" ] && pass "cube schema: $CUBE" || fail "cube tidak ditemukan di schema"

# All-member name per dimension (standalone Hierarchy inside Dimension blocks).
all_member_of() { # all_member_of <dimension>
  awk -v dim="$1" '
    $0 ~ "<Dimension[^>]* name=\"" dim "\"" { inside=1 }
    inside && $0 ~ /<Hierarchy/ {
      if (match($0, /allMemberName="[^"]*"/)) {
        s = substr($0, RSTART, RLENGTH); sub(/allMemberName="/, "", s); sub(/"$/, "", s); print s; exit
      }
    }
    inside && /<\/Dimension>/ { exit }
  ' "$SC"
}
level_names_of() { # level_names_of <dimension>
  awk -v dim="$1" '
    $0 ~ "<Dimension[^>]* name=\"" dim "\"" { inside=1 }
    inside && $0 ~ /<Level[^>]* name=/ {
      line=$0
      while (match(line, /name="[^"]*"/)) {
        s = substr(line, RSTART + 6, RLENGTH - 7); print s
        line = substr(line, RSTART + RLENGTH)
      }
    }
    inside && /<\/Dimension>/ { exit }
  ' "$SC"
}
property_names_of() { # property_names_of <dimension>
  awk -v dim="$1" '
    $0 ~ "<Dimension[^>]* name=\"" dim "\"" { inside=1 }
    inside && /<Property[^>]* name=/ {
      line=$0
      while (match(line, /name="[^"]*"/)) {
        s = substr(line, RSTART + 6, RLENGTH - 7); print s
        line = substr(line, RSTART + RLENGTH)
      }
    }
    inside && /<\/Dimension>/ { exit }
  ' "$SC"
}
dimension_exists() { grep -Eq "<Dimension(Usage)?[^>]* name=\"$1\"" "$SC"; }
measure_exists()   { grep -Eq "<(Measure|CalculatedMember)[^>]* name=\"$1\"" "$SC"; }

# The default JPivot page must reference the all-member that the schema defines.
for dim in Waktu Produk; do
  am="$(all_member_of "$dim")"
  if [ -n "$am" ]; then
    contains "all-member $dim didefinisikan" "$Q/mondrian.jsp" "[$dim].[$am]"
  else
    fail "tidak ada allMemberName untuk dimensi $dim"
  fi
done

# --- MDX sources (files actually served/executed by the release) -----------
SOURCES=()
for f in "$Q"/*.jsp "$PKG_DIR"/olap/mdx/*.mdx "$PKG_DIR/olap/query.mdx" \
         "$W/olap-inspector.js" "$PKG_DIR/app/assets/k02-pb.js"; do
  [ -f "$f" ] && SOURCES+=("$f")
done
# Optional: --frontend also validates the Vercel frontend copy (vercel-site/)
# when the full repository checkout is present. A deployment-only checkout
# simply lacks that directory, so this never fails for shipping the package.
FRONTEND=0
for arg in "$@"; do [ "$arg" = "--frontend" ] && FRONTEND=1; done
if [ "$FRONTEND" -eq 1 ] && [ -d "$PKG_DIR/../vercel-site" ]; then
  VS="$PKG_DIR/../vercel-site"
  for f in "$VS"/lib/*.mjs "$VS"/assets/*.js "$VS"/olap/*.js "$VS"/olap/*.json; do
    [ -f "$f" ] && SOURCES+=("$f")
  done
  pass "frontend Vercel ikut diperiksa"
fi
[ "${#SOURCES[@]}" -gt 0 ] && pass "sumber MDX ditemukan (${#SOURCES[@]} file)" || fail "tidak ada sumber MDX"

# Extract [Dim].[Seg] or [Dim].[Seg].[Seg] references (one per line: names may
# contain spaces, so the caller must read line by line, never word-split).
# Everything after PROPERTIES is dropped: there [Dim].[Level].[Property] is the
# VALID form, not a level. A 2-segment reference that is only the suffix of a
# longer chain ([ID Kurs].[Status Kurs] inside [Mata Uang].[ID Kurs].[Status Kurs])
# is dropped too, so every reference is checked from its dimension.
refs() {
  sed 's/PROPERTIES.*$//' "$@" 2>/dev/null \
    | grep -hoE '\[[A-Za-z][^]]*\]\.\[[^]]+\](\.[^]]+\])?' | sort -u \
    | awk '{ a[NR]=$0 } END {
        for (i=1; i<=NR; i++) {
          frag=0
          for (j=1; j<=NR; j++) if (j!=i && length(a[j])>length(a[i]) \
            && substr(a[j], length(a[j])-length(a[i])+1) == a[i]) frag=1
          if (!frag) print a[i]
        }
      }'
}
bad=0
while IFS= read -r ref; do
  [ -n "$ref" ] || continue
  inner="${ref#[}"; inner="${inner%]}"
  inner="${inner//].[/|}"
  IFS='|' read -r -a p <<< "$inner"
  dim="${p[0]}"
  [ "$dim" = "Measures" ] && {
    measure_exists "${p[1]}" || { fail "measure tidak ada di schema: $ref"; bad=$((bad + 1)); }
    continue
  }
  if ! dimension_exists "$dim"; then
    fail "dimensi MDX tidak ada di schema: $ref"; bad=$((bad + 1)); continue
  fi
  seg2="${p[1]:-}"
  case "$seg2" in
    Members|Children|Properties) continue ;;
  esac
  am="$(all_member_of "$dim")"
  [ -n "$am" ] && [ "$seg2" = "$am" ] && continue
  # A level of this dimension is valid as [Dim].[Level] or [Dim].[Level].Members.
  # A PROPERTY is only valid after PROPERTIES, never as a level segment:
  #   [Mata Uang].[ID Kurs].[Status Kurs].Members  (invalid - production bug)
  #   [Mata Uang].[ID Kurs].Members PROPERTIES [Mata Uang].[ID Kurs].[Status Kurs]
  if level_names_of "$dim" | grep -qxF -- "$seg2"; then
    if [ "${#p[@]}" -ge 3 ] && [ "${p[2]}" != "Members" ] \
       && ! level_names_of "$dim" | grep -qxF -- "${p[2]}" \
       && property_names_of "$dim" | grep -qxF -- "${p[2]}"; then
      fail "properti dipakai sebagai level: $ref (gunakan [Dim].[Level].Members PROPERTIES ...)"; bad=$((bad + 1))
    fi
    continue
  fi
  # Not a level and not the all-member: a concrete member value or a property
  # segment. A property used as the second segment is always invalid.
  if property_names_of "$dim" | grep -qxF -- "$seg2"; then
    fail "properti dipakai sebagai level: $ref"; bad=$((bad + 1))
  fi
done < <(refs "${SOURCES[@]}")
[ "$bad" -eq 0 ] && pass "semua referensi MDX cocok dengan schema"

# --- The webapp must load THIS schema, not an old copy ---------------------
for f in "$Q"/kel02-0*_query.jsp "$Q/mondrian.jsp"; do
  contains "$(basename "$f") memakai schema rilis" "$f" 'catalogUri="/WEB-INF/queries/adventureworks_online_sales.xml"'
done
check "salinan schema webapp identik dengan olap/schema.xml" cmp -s "$SC" "$Q/adventureworks_online_sales.xml"

# Every MDX source must target the cube defined by the schema.
bad_cube=0
while IFS= read -r ref; do
  [ -n "$ref" ] || continue
  cube="${ref#FROM [}"; cube="${cube%]}"
  [ "$cube" = "$CUBE" ] || { fail "MDX memakai cube '$cube', schema mendefinisikan '$CUBE'"; bad_cube=$((bad_cube + 1)); }
done < <(grep -hoE 'FROM \[[^]]+\]' "${SOURCES[@]}" 2>/dev/null | sort -u)
[ "$bad_cube" -eq 0 ] && pass "semua MDX memakai cube $CUBE"

# --- No active file may target an old/historical database ------------------
# adventureworks_dw_haura_bersih is a preserved rollback archive, never the
# release database. References are allowed only in provisioning scripts that
# explicitly FORBID it and in docs that label it as historical.
CANON=adventureworks_dw_fp_final
ACTIVE=()
while IFS= read -r f; do ACTIVE+=("$f"); done < <(
  find "$PKG_DIR" -type f \( -name '*.jsp' -o -name '*.js' -o -name '*.mdx' -o -name '*.php' \
       -o -name '*.json' -o -name '*.sql.txt' -o -name '*.xml' -o -name '*.jspf' \) \
    ! -path "*/runtime/*" ! -path "*/failover-origin.json" | sort
)
[ -d "$PKG_DIR/../vercel-site" ] && while IFS= read -r f; do
  case "$f" in */assets/data/*|*/failover-origin.json) continue ;; esac
  ACTIVE+=("$f")
done < <(find "$PKG_DIR/../vercel-site" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.json' -o -name '*.html' \) | sort)

bad_db=0
for f in "${ACTIVE[@]}"; do
  [ -f "$f" ] || continue
  while IFS= read -r hit; do
    [ -n "$hit" ] || continue
    fail "referensi database lama di file aktif: ${f#"$PKG_DIR"/} -> $hit"; bad_db=$((bad_db + 1))
  done < <(grep -oE 'adventureworks_dw_[a-z0-9_]+' "$f" 2>/dev/null | sort -u | grep -vxF -- "$CANON" || true)
done
[ "$bad_db" -eq 0 ] && pass "tidak ada file aktif yang memakai database selain $CANON (${#ACTIVE[@]} file diperiksa)"

summary
