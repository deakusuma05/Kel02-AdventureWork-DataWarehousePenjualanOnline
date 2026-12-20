#!/usr/bin/env bash
# Kelompok 02 - static check of the native JPivot visual contract.
# Read-only: inspects the shipped JSP/CSS, no server required.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

W="$PKG_DIR/webapp-src"
V="$W/view.jsp"
T="$W/kel02-theme.css"

check "view.jsp ada" test -s "$V"
check "tema OLAP ada" test -s "$T"
# Theme is loaded AFTER the stock JPivot stylesheets so it can never break them.
if [ -f "$V" ]; then
  stock="$(grep -n 'jpivot/table/mdxtable.css' "$V" | head -1 | cut -d: -f1)"
  theme="$(grep -n 'kel02-theme.css' "$V" | head -1 | cut -d: -f1)"
  if [ -n "$stock" ] && [ -n "$theme" ] && [ "$theme" -gt "$stock" ]; then
    pass "tema dimuat setelah CSS JPivot bawaan"
  else
    fail "tema harus dimuat setelah CSS JPivot bawaan (stock=${stock:-?}, tema=${theme:-?})"
  fi
fi
# Toolbar contract: real JPivot controls, including the MDX editor and
# drill-through (both restricted: authenticated role, anonymised/allowlisted data).
for id in cubeNaviButton sortConfigButton levelStyle hideSpans propertiesButton nonEmpty swapAxes drillMember drillPosition drillReplace chartButton01 chartPropertiesButton01 printxls mdxEditButton drillThrough01; do
  contains "toolbar punya #$id" "$V" "id=\"$id\""
done
# PDF print is conditional: rendered only when the PrintServlet is actually installed.
contains "PDF dijaga oleh kel02PrintEnabled" "$V" 'kel02PrintEnabled'
contains "pendaftaran servlet Print diperiksa" "$V" 'getServletRegistration("Print")'
not_contains "tanpa dependensi FOP" "$V" 'fop'
# Drill-through is deliberately limited to allowlisted, anonymised data.
contains "drill-through memakai tabel detail JPivot" "$V" 'drillthroughtable'
# Slicer / filter visibility and reset.
contains "menampilkan slicer aktif" "$V" 'slicer'
contains "tombol reset tersedia" "$V" 'Reset ke tampilan awal'

# Header navigation: every core page reachable in one click.
for href in '/' '/analysis' '/eksplorasi' '/olap/'; do
  contains "header menautkan $href" "$V" "href=\"$href\""
done
# No locked year/category in the HTML (drill must stay possible).
not_contains "tidak mengunci tahun di HTML" "$V" 'Tahun\]\[20[0-9][0-9]\]'
# MDX awal lives in the query resource included by view.jsp.
M="$W/WEB-INF/queries/mondrian.jsp"
check "query mondrian.jsp ada" test -s "$M"
contains "MDX awal memakai CrossJoin" "$M" 'CrossJoin'
contains "MDX awal memakai Union" "$M" 'Union'
matches "MDX awal memakai Tanggal.Kalender Tahun" "$M" '\[Tanggal\.Kalender\]\.\[Tahun\]\.Members'
matches "MDX awal memakai Produk.Katalog Kategori" "$M" '\[Produk\.Katalog\]\.\[Kategori\]\.Members'
matches "MDX awal memakai Semua Tanggal" "$M" '\[Tanggal\.Kalender\]\.\[Semua Tanggal\]'
matches "MDX awal memakai Semua Produk" "$M" '\[Produk\.Katalog\]\.\[Semua Produk\]'
matches "MDX awal dari cube rilis" "$M" 'FROM \[OnlineSalesCube\]'
# The seven measure names and their order in the initial MDX.
order="$(grep -oE '\[Measures\]\.\[[A-Za-z ]+\]' "$M" | head -7 | tr '\n' '|')"
expected="[Measures].[Sales Amount]|[Measures].[Order Quantity]|[Measures].[Distinct Orders]|[Measures].[Active Customers]|[Measures].[Total Rows]|[Measures].[Average Order Value]|[Measures].[Average Unit Price]|"
if [ "$order" = "$expected" ]; then pass "tujuh measure dalam urutan yang diminta"; else fail "urutan measure salah: $order"; fi

summary
