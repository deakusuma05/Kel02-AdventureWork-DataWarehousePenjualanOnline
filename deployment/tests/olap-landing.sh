#!/usr/bin/env bash
# Kelompok 02 - OLAP landing contract (static): /olap, /olap/ and
# /olap/view.jsp?query=mondrian must open the AdventureWorks pivot directly.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

W="$PKG_DIR/webapp-src"
V="$W/view.jsp"
M="$W/WEB-INF/queries/mondrian.jsp"

check "view.jsp ada" test -s "$V"
check "query mondrian.jsp ada" test -s "$M"

# view.jsp is the pivot shell: it includes the validated query resource and
# renders the real JPivot table (no JavaScript replacement pivot).
contains "view.jsp memakai wcf:include" "$V" '<wcf:include id="include01" httpParam="query"'
contains "view.jsp membatasi query server-side" "$V" 'kel02-0[0-7]_query'
contains "view.jsp merender jp:table" "$V" '<jp:table id="table01"'
contains "view.jsp merender jp:navigator" "$V" '<jp:navigator id="navi01"'
contains "view.jsp menetapkan title01" "$V" 'title01'

# The default pivot resource: real Mondrian tag with the release schema.
contains "mondrian.jsp memakai tag jp" "$M" '<jp:mondrianQuery id="query01"'
contains "mondrian.jsp id=query01" "$M" 'id="query01"'
contains "mondrian.jsp catalogUri schema rilis" "$M" 'catalogUri="/WEB-INF/queries/adventureworks_online_sales.xml"'
contains "mondrian.jsp connectionPooling=false" "$M" 'connectionPooling="false"'
contains "mondrian.jsp judul AdventureWorks" "$M" 'AdventureWorks Online Sales - Kelompok 2'
# Seven measures in the initial MDX.
for m in 'Sales Amount' 'Order Quantity' 'Distinct Orders' 'Active Customers' 'Total Rows' 'Average Order Value' 'Average Unit Price'; do
  contains "MDX awal ukuran: $m" "$M" "[Measures].[$m]"
done

# Compatibility members must be declared in the canonical schema.
for m in 'Total Rows' 'Average Unit Price'; do
  contains "schema mendefinisikan: $m" "$PKG_DIR/olap/schema.xml" "name=\"$m\""
done
contains "Total Rows = Detail Count" "$PKG_DIR/olap/schema.xml" 'formula="[Measures].[Detail Count]"'
contains "Average Unit Price = Revenue Per Unit" "$PKG_DIR/olap/schema.xml" 'formula="[Measures].[Revenue Per Unit]"'

# Entry points: /olap and /olap/ redirect to the pivot; index.jsp lists cubes.
contains "index.jsp redirect ke pivot" "$W/index.jsp" 'view.jsp?query=mondrian'
contains "index.jsp daftar cube" "$W/index.jsp" 'OnlineSalesCube'

summary
