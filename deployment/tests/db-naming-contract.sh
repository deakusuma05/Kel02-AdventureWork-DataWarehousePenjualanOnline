#!/usr/bin/env bash
# Kelompok 02 - kontrak penamaan database.
#
# DUA nama, sengaja berbeda peran:
#   * nama FISIK (MySQL/JDBC/PHP/SQL yang dieksekusi): adventureworks_dw_fp_final
#   * label TAMPILAN publik (UI/dashboard/panel OLAP): adventureworks_dw
#
# Label tampilan tidak boleh menyamar menjadi nama fisik, dan nama fisik tidak
# boleh diganti dengan label (JDBC ke "adventureworks_dw" akan gagal konek).
# Nama arsip lama adventureworks_dw_haura_bersih tidak boleh muncul di kode aktif.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

PHYS=adventureworks_dw_fp_final
PUBLIC=adventureworks_dw
OLD=adventureworks_dw_haura_bersih

# --- 1. Koneksi & SQL yang dieksekusi memakai nama FISIK --------------------
# File yang benar-benar menjalankan SQL / membuat koneksi.
EXEC_FILES=(
  "$PKG_DIR/olap/schema.xml"
  "$PKG_DIR/olap/query.mdx"
  "$PKG_DIR/olap/mdx/query.mdx"
  "$PKG_DIR/olap/sql/dim_customer_public.sql.txt"
  "$PKG_DIR/scripts/lib-db-config.sh"
  "$PKG_DIR/config/kel02-env.template"
  "$PKG_DIR/webapp-src/olap-inspector.js"
  "$PKG_DIR/app/assets/k02-pb.js"
  "$PKG_DIR/app/assets/k02-dashboard-pro.js"
)
for n in 00 01 02 03 04 05 06 07; do
  EXEC_FILES+=("$PKG_DIR/olap/sql/pembanding/pb-$n.sql.txt")
done
for f in "${EXEC_FILES[@]}"; do
  [ -f "$f" ] || continue
  rel="${f#"$PKG_DIR"/}"
  contains "fisik: $rel memakai $PHYS" "$f" "$PHYS"
  not_contains "fisik: $rel tanpa nama lama" "$f" "$OLD"
  # "USE adventureworks_dw;" (label sebagai DB) akan gagal: hanya boleh fp_final.
  not_contains "fisik: $rel tidak memakai label sebagai DB" "$f" "USE $PUBLIC;"
done

# JDBC diisi runtime oleh JSP (bukan label), dan env template menetapkan DB fisik.
contains "JSP mondrian memakai JDBC runtime" "$PKG_DIR/webapp-src/WEB-INF/queries/mondrian.jsp" 'jdbcUrl="<%= jdbcUrl %>"'
contains "env template menetapkan DB fisik" "$PKG_DIR/config/kel02-env.template" "DW_DATABASE=$PHYS"

# --- 2. Label tampilan publik memakai adventureworks_dw ---------------------
# Halaman UI yang menampilkan nama DW ke pengguna.
for view in "$PKG_DIR/webapp-src/index.jsp" "$PKG_DIR/app/index.html" "$PKG_DIR/../vercel-site/index.html" "$PKG_DIR/app/assets/k02-dashboard-pro.js" "$PKG_DIR/../vercel-site/assets/k02-dashboard-pro.js"; do
  [ -f "$view" ] || continue
  rel="${view#"$PKG_DIR"/}"
  # Hanya bagian tampilan (tanpa baris SQL USE) yang boleh memuat label.
  hits=$(grep -n "$PUBLIC" "$view" | grep -v "USE $PHYS" | grep -v "$PHYS" | wc -l | tr -d ' ')
  if [ "$hits" -ge 1 ]; then pass "tampilan: $rel menampilkan label $PUBLIC"; else fail "tampilan: $rel tidak menampilkan $PUBLIC"; fi
done

# --- 3. SQL pembanding aktif memakai struktur fisik, bukan view lama --------
# fact_online_sales + dim_date adalah struktur resmi; v_online_sales_cube dan
# dim_tanggal adalah kompatibilitas lama yang tidak boleh dipakai di SQL
# pembanding yang ditampilkan ke pengguna.
COMPARATORS=()
for n in 01 02 03 04 05 06 07; do COMPARATORS+=("$PKG_DIR/olap/sql/pembanding/pb-$n.sql.txt"); done
COMPARATORS+=("$PKG_DIR/webapp-src/olap-inspector.js" "$PKG_DIR/../vercel-site/olap/olap-inspector.js"
              "$PKG_DIR/app/assets/k02-pb.js" "$PKG_DIR/../vercel-site/assets/k02-pb.js"
              "$PKG_DIR/app/assets/k02-dashboard-pro.js" "$PKG_DIR/../vercel-site/assets/k02-dashboard-pro.js"
              "$PKG_DIR/../vercel-site/assets/k02-olap-workbench.js")
for f in "${COMPARATORS[@]}"; do
  [ -f "$f" ] || continue
  rel="${f#"$PKG_DIR"/}"
  not_contains "struktur: $rel tanpa v_online_sales_cube di SQL" "$f" 'FROM v_online_sales_cube'
  not_contains "struktur: $rel tanpa JOIN dim_tanggal" "$f" 'JOIN dim_tanggal'
  not_contains "struktur: $rel tanpa .dim_tanggal dalam SQL" "$f" '\.dim_tanggal d '
done
for n in 01 02 03 04 05 06 07; do
  f="$PKG_DIR/olap/sql/pembanding/pb-$n.sql.txt"
  contains "pb-$n menargetkan $PHYS secara eksplisit" "$f" "USE $PHYS;"
  contains "pb-$n memakai fact_online_sales" "$f" 'fact_online_sales'
done

# --- 4. Tidak ada nama lama di kode aktif ----------------------------------
ACTIVE=()
while IFS= read -r f; do ACTIVE+=("$f"); done < <(
  find "$PKG_DIR" -type f \( -name '*.jsp' -o -name '*.js' -o -name '*.mdx' -o -name '*.php' \
       -o -name '*.json' -o -name '*.sql.txt' -o -name '*.xml' -o -name '*.html' \) \
    ! -path "*/runtime/*" ! -path "*/failover-origin.json" ! -name 'db-naming-contract.sh' | sort
)
bad=0
for f in "${ACTIVE[@]}"; do
  [ -f "$f" ] || continue
  if grep -qF -- "$OLD" "$f"; then fail "nama lama di file aktif: ${f#"$PKG_DIR"/}"; bad=$((bad + 1)); fi
done
[ "$bad" -eq 0 ] && pass "tanpa $OLD di ${#ACTIVE[@]} file aktif"

summary
