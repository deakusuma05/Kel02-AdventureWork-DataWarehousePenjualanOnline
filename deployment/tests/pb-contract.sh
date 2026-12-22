#!/usr/bin/env bash
# Kelompok 02 - kontrak pertanyaan bisnis (PB) dan alias Q lama.
# Statis: membaca registry, MDX pembanding, SQL pembanding dan halaman yang dipaketkan.
# Alias diperiksa terhadap ISI query, bukan nomor file.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

A="$PKG_DIR/app"
REG="$A/assets/data/pb-registry.json"
W="$PKG_DIR/webapp-src/WEB-INF/queries"

check "registry PB ada" test -s "$REG"

# Tujuh PB resmi, berurutan, dengan anchor dan query JPivot.
for pb in PB-01 PB-02 PB-03 PB-04 PB-05 PB-06 PB-07; do
  contains "registry memuat $pb" "$REG" "\"id\": \"$pb\""
done
for n in 01 02 03 04 05 06 07; do
  contains "registry anchor pb-$n" "$REG" "\"anchor\": \"pb-$n\""
  contains "registry query kel02-$n" "$REG" "kel02-${n}_query"
done

# Alias ditentukan oleh ISI query JPivot, bukan urutan nomor file.
contains "01 = tren bulanan (PB-01)" "$W/kel02-01_query.jsp" '[Waktu].[Bulan].Members'
contains "02 = produk (PB-02)" "$W/kel02-02_query.jsp" '[Produk].[Produk].Members'
contains "03 = pelanggan (PB-03)" "$W/kel02-03_query.jsp" '[Pelanggan].[Pelanggan].Members'
contains "04 = wilayah (PB-04)" "$W/kel02-04_query.jsp" '[Wilayah].[Wilayah].Members'
contains "05 = promosi (PB-05)" "$W/kel02-05_query.jsp" '[Promosi].[Penawaran].Members'
# Status Kurs adalah PROPERTI level ID Kurs, bukan level/member: ia hanya valid
# setelah PROPERTIES, bukan sebagai [level].[properti].Members.
contains "06 = kurs (PB-06)" "$W/kel02-06_query.jsp" '[Mata Uang].[ID Kurs].Members PROPERTIES [Mata Uang].[ID Kurs].[Status Kurs]'
not_contains "06 tanpa properti sebagai level" "$W/kel02-06_query.jsp" '[Status Kurs].Members'
contains "07 = pengiriman (PB-07)" "$W/kel02-07_query.jsp" '[Metode Kirim].[Metode Pengiriman].Members'

# Halaman /analysis dengan anchor pb-01..pb-07 dan tautan dua arah.
AN="$A/analysis/index.html"
check "halaman analysis ada" test -s "$AN"
for n in 01 02 03 04 05 06 07; do
  contains "analysis menautkan pb-$n" "$AN" "href=\"#pb-$n\""
done
contains "analysis memuat kartu PB" "$AN" 'data-pb-answers'
contains "analysis memuat modul registry" "$AN" 'assets/k02-pb.js'

# Modul jawaban memakai registry dan menghitung dari data (bukan angka hardcode).
JS="$A/assets/jawaban-bisnis-pb.js"
check "modul jawaban PB ada" test -s "$JS"
contains "jawaban memakai K02.pb" "$JS" 'K02.pb'
contains "jawaban menautkan JPivot query" "$JS" 'olap/view.jsp?query='
contains "jawaban menautkan anchor analysis" "$JS" '/analysis#'

# SQL pembanding per PB ada dan memakai DW canonical (bukan arsip uji lama).
# Ekstensi .sql.txt: paket melarang file *.sql (dump privat), isi tetap SQL yang
# dapat dijalankan dengan `mysql < pb-0N.sql.txt`.
for n in 01 02 03 04 05 06 07; do
  S="$PKG_DIR/olap/sql/pembanding/pb-$n.sql.txt"
  check "SQL pembanding pb-$n ada" test -s "$S"
  contains "pb-$n memakai DW canonical" "$S" 'adventureworks_dw_fp_final'
  not_contains "pb-$n bukan arsip uji lama" "$S" 'kel02_dw_uji'
  contains "pb-$n read-only" "$S" 'READ-ONLY'
done

# PB-03 tidak menampilkan nama pribadi; PB-05 memisahkan tarif dan estimasi;
# PB-06 tidak memasukkan unknown ke USD.
not_contains "pb-03 tanpa nama pelanggan" "$PKG_DIR/olap/sql/pembanding/pb-03.sql.txt" 'customer_name'
contains "pb-05 memisahkan diskon tarif" "$PKG_DIR/olap/sql/pembanding/pb-05.sql.txt" 'discount_from_transaction_rate'
contains "pb-05 memisahkan estimasi" "$PKG_DIR/olap/sql/pembanding/pb-05.sql.txt" 'estimated_promo_discount'
contains "pb-06 memakai status referensi" "$PKG_DIR/olap/sql/pembanding/pb-06.sql.txt" 'rate_status'
contains "pb-06 memeriksa konflik status per order" "$PKG_DIR/olap/sql/pembanding/pb-06.sql.txt" 'statuses'

# Privasi: level Pelanggan memakai pseudonim, bukan nama asli. Nama pelanggan
# pernah bocor lewat JPivot karena nameColumn="customer_name".
SC="$PKG_DIR/olap/schema.xml"
contains "schema pelanggan memakai pseudonim" "$SC" 'nameColumn="customer_pseudonym"'
contains "schema pelanggan dari view publik" "$SC" 'dim_customer_public'
not_contains "schema tanpa nama pelanggan asli" "$SC" 'nameColumn="customer_name"'
not_contains "query XML tanpa nama pelanggan asli" "$PKG_DIR/webapp-src/WEB-INF/queries/adventureworks_online_sales.xml" 'nameColumn="customer_name"'

# Dashboard memakai label PB (bukan hanya Q) dan menautkan bolak-balik.
IDX="$A/index.html"
contains "dashboard memberi label PB-01" "$IDX" 'PB-01'
contains "dashboard memberi label PB-07" "$IDX" 'PB-07'
contains "dashboard tidak lagi memakai label Q saja di nav" "$IDX" 'PB-02 · PB-03'
DJS="$A/assets/jawaban-bisnis.js"
contains "kartu dashboard memetakan PB-03 ke Q4" "$DJS" "'PB-03':{q:'Q4'"
contains "kartu dashboard menautkan analysis" "$DJS" '/analysis#pb-'
contains "kartu dashboard menautkan JPivot" "$DJS" 'olap/view.jsp?query='

# API PB: q= dari allowlist yang sama dengan registry, read-only, tanpa nama pelanggan.
API="$A/dashboard/api/pb.php"
check "API PB ada" test -s "$API"
contains "API PB memakai akun read-only" "$API" 'kel02_local_olap_ro'
contains "API PB memakai view publik pelanggan" "$API" 'dim_customer_public'
not_contains "API PB tidak memilih customer_name" "$API" 'customer_name'
for q in tren produk_top pelanggan_top wilayah promosi kurs kirim; do
  contains "API PB mengenal q=$q" "$API" "'$q'"
done
contains "API PB menolak parameter lain" "$API" "array_diff(array_keys(\$_GET)"
contains "API PB loopback saja" "$API" "['127.0.0.1', '::1']"
contains "API PB tanpa multi-statement" "$API" 'MYSQL_ATTR_MULTI_STATEMENTS => false'
# Caddy hanya meneruskan endpoint yang dikenal (tanpa catch-all PHP).
contains "Caddy merutekan /api/pb.php" "$PKG_DIR/config/Caddyfile.template" '@api_pb        path /api/pb.php'

# Halaman eksplorasi ada, memakai registry dan tautan dua arah.
EK="$A/eksplorasi/index.html"
check "halaman eksplorasi ada" test -s "$EK"
for n in 01 02 03 04 05 06 07; do
  contains "eksplorasi mengenal PB-$n" "$A/assets/k02-eksplorasi.js" "'PB-$n'"
done
contains "eksplorasi memuat registry" "$EK" '/assets/k02-pb.js'
# Snapshot sudah menganonimkan customer_name menjadi "Pelanggan NNNNN"; halaman
# tidak boleh menyentuh kolom identitas bisnis mentah.
not_contains "eksplorasi tanpa nomor akun" "$A/assets/k02-eksplorasi.js" 'account_number'

# Matriks PB final terdokumentasi.
MX="$PKG_DIR/docs/MATRIKS-PERTANYAAN-BISNIS-FINAL.md"
check "matriks PB final ada" test -s "$MX"
for n in 01 02 03 04 05 06 07; do
  contains "matriks memuat PB-$n" "$MX" "PB-$n"
done
contains "matriks menjelaskan alias dari isi" "$MX" 'isi query'
# Bukti audit alias: Q3 = wilayah, Q4 = pelanggan pada arsip, berbeda dari nomor file JPivot.
contains "matriks mencatat Q3 = wilayah" "$MX" '| Q3 |'
contains "matriks mencatat Q4 = pelanggan" "$MX" '| Q4 |'

summary
