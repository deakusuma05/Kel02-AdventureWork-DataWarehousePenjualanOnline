<?php
/**
 * api.php | Backend PHP Aman untuk Dashboard & Analysis Penjualan Online
 * Kelompok 2 · AdventureWorks Online Sales Data Warehouse (MySQL/MariaDB)
 *
 * Aturan keamanan:
 * 1. Whitelist endpoint lewat parameter ?q=... (tidak menerima teks SQL dari browser)
 * 2. Seluruh filter memakai PDO prepared statement (query berparameter)
 * 3. Koneksi DB dibaca dari config.php (masuk .gitignore, user read-only SELECT)
 *
 * Contoh pemakaian:
 *   api/api.php?q=tahun
 *   api/api.php?q=kpi&tahun=2014
 *   api/api.php?q=tren&tahun=2013&kategori=Bikes
 *   api/api.php?q=produk_top&tahun=2013
 *   api/api.php?q=wilayah&tahun=2013
 *   api/api.php?q=kategori&tahun=2013&wilayah=Australia
 *   api/api.php?q=promosi&tahun=2013
 *   api/api.php?q=kurs&tahun=2013
 *   api/api.php?q=kirim&tahun=2013
 *   api/api.php?q=pelanggan_top&tahun=2013
 *   api/api.php?q=analisis
 *   api/api.php?q=pesanan&tahun=2013&hal=1
 */

header('Content-Type: application/json; charset=utf-8');

$cfgPath = __DIR__ . '/config.php';
if (!is_file($cfgPath)) {
    http_response_code(500);
    echo json_encode(['error' => 'Berkas config.php belum dibuat. Salin dari config.example.php.']);
    exit;
}

$cfg = require $cfgPath;
try {
    $db = new PDO($cfg['dsn'], $cfg['user'], $cfg['pass'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Koneksi database gagal']);
    exit;
}

// ---------- Filter dari URL (selalu lewat parameter, tidak pernah ditempel ke SQL) ----------
$tahun    = isset($_GET['tahun']) && ctype_digit($_GET['tahun']) ? (int) $_GET['tahun'] : null;
$kategori = isset($_GET['kategori']) && $_GET['kategori'] !== '' ? trim($_GET['kategori']) : null;
$wilayah  = isset($_GET['wilayah']) && $_GET['wilayah'] !== '' ? trim($_GET['wilayah']) : null;

const DARI = "FROM fact_online_sales f
JOIN dim_date t ON t.tanggal_key = f.tanggal_key
JOIN dim_product p ON p.product_key = f.product_key";

function filterClause(?int $tahun, ?string $kategori, ?string $wilayah = null): array
{
    $where = ['f.tanggal_key <> -1'];
    $param = [];
    if ($tahun !== null) {
        $where[] = 't.tahun = :tahun';
        $param[':tahun'] = $tahun;
    }
    if ($kategori !== null) {
        $where[] = 'p.category_name = :kategori';
        $param[':kategori'] = $kategori;
    }
    if ($wilayah !== null) {
        // Mendukung filter berdasarkan nama wilayah (territory_name) maupun grup wilayah (territory_group)
        $where[] = 'f.territory_key IN (SELECT territory_key FROM dim_territory WHERE territory_name = :wilayah OR territory_group = :wilayah_grup)';
        $param[':wilayah']      = $wilayah;
        $param[':wilayah_grup'] = $wilayah;
    }
    return ['WHERE ' . implode(' AND ', $where), $param];
}

function ambil(PDO $db, string $sql, array $param = []): array
{
    $st = $db->prepare($sql);
    $st->execute($param);
    return $st->fetchAll();
}

function angka(array $rows, array $kolom): array
{
    foreach ($rows as &$r) {
        foreach ($kolom as $k) {
            if (array_key_exists($k, $r)) {
                $r[$k] = $r[$k] === null ? null : (float) $r[$k];
            }
        }
    }
    unset($r);
    return $rows;
}

// $bulan = [awal, akhir] untuk perbandingan tahun parsial yang adil
function hitungKpi(PDO $db, ?int $tahun, ?string $kategori, ?array $bulan = null, ?string $wilayah = null): array
{
    [$w, $p] = filterClause($tahun, $kategori, $wilayah);
    if ($bulan !== null) {
        $w .= ' AND t.bulan BETWEEN :b1 AND :b2';
        $p[':b1'] = $bulan[0];
        $p[':b2'] = $bulan[1];
    }

    $sql = "SELECT
        COALESCE(SUM(f.line_total), 0) AS nilai_penjualan,
        COALESCE(SUM(f.order_qty), 0) AS jumlah_unit,
        COUNT(DISTINCT f.sales_order_id) AS jumlah_pesanan,
        COUNT(DISTINCT CASE WHEN f.customer_key <> -1 THEN c.customer_id END) AS pelanggan_aktif,
        COALESCE(SUM(f.line_total * pr.discount_pct), 0) AS estimasi_diskon
      " . DARI . "
      JOIN dim_customer c ON c.customer_key = f.customer_key
      JOIN dim_promotion pr ON pr.promotion_key = f.promotion_key
      $w";

    $r = ambil($db, $sql, $p)[0];
    $r = angka([$r], ['nilai_penjualan', 'jumlah_unit', 'jumlah_pesanan', 'pelanggan_aktif', 'estimasi_diskon'])[0];
    $r['aov']             = $r['jumlah_pesanan'] > 0 ? $r['nilai_penjualan'] / $r['jumlah_pesanan'] : null;
    $r['rata_harga_unit'] = $r['jumlah_unit'] > 0 ? $r['nilai_penjualan'] / $r['jumlah_unit'] : null;
    return $r;
}

// =============================================================================
// Endpoint Analisis: satu permintaan mengembalikan seluruh angka narasi (data-v)
// Bagian mengikuti 7 dimensi dan measure di olap/schema.xml
// =============================================================================
function analisis(PDO $db): array
{
    $W = 'WHERE f.tanggal_key <> -1';
    $q = fn(string $sql, array $num) => angka(ambil($db, $sql, []), $num);

    // 1. Ringkasan (Base Measures + Calculated Members)
    $r = $q("SELECT
        SUM(f.line_total) AS nilai,
        SUM(f.order_qty) AS unit,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        COUNT(DISTINCT CASE WHEN f.customer_key <> -1 THEN c.customer_id END) AS pelanggan,
        COUNT(*) AS baris,
        MIN(t.tanggal) AS awal,
        MAX(t.tanggal) AS akhir
      " . DARI . "
      JOIN dim_customer c ON c.customer_key = f.customer_key
      $W", ['nilai', 'unit', 'pesanan', 'pelanggan', 'baris'])[0];

    $r['aov']             = $r['pesanan'] > 0 ? $r['nilai'] / $r['pesanan'] : null;
    $r['rata_harga_unit'] = $r['unit'] > 0 ? $r['nilai'] / $r['unit'] : null;
    $out = ['ringkasan' => $r];

    // 2. Dimensi Waktu (Shared Dimension): Tahun > Semester > Kuartal > Bulan
    $out['per_bulan'] = $q("SELECT
        t.tahun, t.bulan,
        SUM(f.line_total) AS nilai,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        SUM(f.order_qty) AS unit
      " . DARI . " $W
      GROUP BY t.tahun, t.bulan
      ORDER BY t.tahun, t.bulan", ['tahun', 'bulan', 'nilai', 'pesanan', 'unit']);

    $th = [];
    foreach ($out['per_bulan'] as $b) {
        $y = (int) $b['tahun'];
        if (!isset($th[$y])) {
            $th[$y] = ['tahun' => $y, 'nilai' => 0.0, 'pesanan' => 0, 'unit' => 0, 'bulan_ada' => 0, 'bulan_awal' => (int) $b['bulan'], 'bulan_akhir' => 0];
        }
        $th[$y]['nilai']       += $b['nilai'];
        $th[$y]['pesanan']     += $b['pesanan'];
        $th[$y]['unit']        += $b['unit'];
        $th[$y]['bulan_ada']++;
        $th[$y]['bulan_akhir']  = (int) $b['bulan'];
    }
    // Hitung ulang distinct orders per tahun secara akurat (non-aditif lintas bulan jika ada, meski 1 pesanan = 1 tanggal)
    $thAkurat = $q("SELECT t.tahun, COUNT(DISTINCT f.sales_order_id) AS pesanan, SUM(f.line_total) AS nilai, SUM(f.order_qty) AS unit
      " . DARI . " $W GROUP BY t.tahun ORDER BY t.tahun", ['tahun', 'pesanan', 'nilai', 'unit']);
    foreach ($thAkurat as $row) {
        $y = (int) $row['tahun'];
        if (isset($th[$y])) {
            $th[$y]['pesanan'] = $row['pesanan'];
            $th[$y]['nilai']   = $row['nilai'];
            $th[$y]['unit']    = $row['unit'];
            $th[$y]['aov']     = $row['pesanan'] > 0 ? $row['nilai'] / $row['pesanan'] : null;
        }
    }
    $out['per_tahun'] = array_values($th);
    if ($out['per_tahun']) {
        $out['narasi'] = [
            'tahun_awal'   => $out['per_tahun'][0]['tahun'],
            'tahun_akhir'  => $out['per_tahun'][count($out['per_tahun']) - 1]['tahun'],
            'bulan_penuh'  => 12,
        ];
    }

    // Perbandingan adil: 2 tahun penuh terakhir (2012 vs 2013) & YTD tahun parsial terakhir (Jan–Jun 2014 vs Jan–Jun 2013)
    $penuh = array_values(array_filter($out['per_tahun'], fn($x) => $x['bulan_ada'] === 12));
    if (count($penuh) >= 2) {
        [$a, $b] = array_slice($penuh, -2);
        $out['banding'] = [
            'tahun_lalu' => $a['tahun'],
            'tahun'      => $b['tahun'],
            'nilai_lalu' => $a['nilai'],
            'nilai'      => $b['nilai'],
            'naik'       => $a['nilai'] > 0 ? ($b['nilai'] - $a['nilai']) / $a['nilai'] : null,
        ];
    }

    $akhir = end($out['per_tahun']);
    if ($akhir && $akhir['bulan_ada'] < 12) {
        $lalu = array_sum(array_map(
            fn($x) => $x['nilai'],
            array_filter($out['per_bulan'], fn($x) => (int) $x['tahun'] === $akhir['tahun'] - 1 && (int) $x['bulan'] <= $akhir['bulan_akhir'])
        ));
        $out['ytd'] = [
            'tahun'       => $akhir['tahun'],
            'tahun_lalu'  => $akhir['tahun'] - 1,
            'bulan_awal'  => $akhir['bulan_awal'],
            'bulan_akhir' => $akhir['bulan_akhir'],
            'nilai'       => $akhir['nilai'],
            'nilai_lalu'  => $lalu,
            'naik'        => $lalu > 0 ? ($akhir['nilai'] - $lalu) / $lalu : null,
        ];
    }

    // 3. Dimensi Produk: Kategori > Subkategori > Produk
    $out['subkategori'] = $q("SELECT
        p.category_name AS kategori,
        p.subcategory_name AS subkategori,
        SUM(f.line_total) AS nilai,
        SUM(f.order_qty) AS unit,
        COUNT(DISTINCT f.sales_order_id) AS pesanan
      " . DARI . " $W
      GROUP BY p.category_name, p.subcategory_name
      ORDER BY nilai DESC", ['nilai', 'unit', 'pesanan']);

    foreach ($out['subkategori'] as &$s) {
        $s['porsi']           = $r['nilai'] > 0 ? $s['nilai'] / $r['nilai'] : null;
        $s['aov']             = $s['pesanan'] > 0 ? $s['nilai'] / $s['pesanan'] : null;
        $s['rata_harga_unit'] = $s['unit'] > 0 ? $s['nilai'] / $s['unit'] : null;
    }
    unset($s);

    $out['kategori'] = $q("SELECT
        p.category_name AS kategori,
        SUM(f.line_total) AS nilai,
        SUM(f.order_qty) AS unit,
        COUNT(DISTINCT f.sales_order_id) AS pesanan
      " . DARI . " $W
      GROUP BY p.category_name
      ORDER BY nilai DESC", ['nilai', 'unit', 'pesanan']);

    foreach ($out['kategori'] as &$k) {
        $k['porsi']           = $r['nilai'] > 0 ? $k['nilai'] / $r['nilai'] : null;
        $k['aov']             = $k['pesanan'] > 0 ? $k['nilai'] / $k['pesanan'] : null;
        $k['rata_harga_unit'] = $k['unit'] > 0 ? $k['nilai'] / $k['unit'] : null;
    }
    unset($k);

    $out['kategori_mulai'] = ambil($db, "SELECT
        p.category_name AS kategori,
        MIN(t.tanggal) AS mulai
      " . DARI . " $W AND f.product_key <> -1
      GROUP BY p.category_name
      ORDER BY mulai", []);

    // 4. Dimensi Wilayah & Pelanggan
    $out['wilayah'] = $q("SELECT
        tr.territory_name AS wilayah,
        tr.country_code AS kode_negara,
        tr.territory_group AS grup,
        SUM(f.line_total) AS nilai,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        COUNT(DISTINCT CASE WHEN f.customer_key <> -1 THEN c.customer_id END) AS pelanggan,
        SUM(f.order_qty) AS unit
      " . DARI . "
      JOIN dim_territory tr ON tr.territory_key = f.territory_key
      JOIN dim_customer c ON c.customer_key = f.customer_key
      $W AND f.territory_key <> -1
      GROUP BY tr.territory_name, tr.country_code, tr.territory_group
      ORDER BY nilai DESC", ['nilai', 'pesanan', 'pelanggan', 'unit']);

    foreach ($out['wilayah'] as &$wItem) {
        $wItem['porsi']               = $r['nilai'] > 0 ? $wItem['nilai'] / $r['nilai'] : null;
        $wItem['nilai_per_pelanggan'] = $wItem['pelanggan'] > 0 ? $wItem['nilai'] / $wItem['pelanggan'] : null;
        $wItem['aov']                 = $wItem['pesanan'] > 0 ? $wItem['nilai'] / $wItem['pesanan'] : null;
    }
    unset($wItem);

    $out['grup_wilayah'] = $q("SELECT
        tr.territory_group AS grup,
        SUM(f.line_total) AS nilai,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        COUNT(DISTINCT CASE WHEN f.customer_key <> -1 THEN c.customer_id END) AS pelanggan
      " . DARI . "
      JOIN dim_territory tr ON tr.territory_key = f.territory_key
      JOIN dim_customer c ON c.customer_key = f.customer_key
      $W AND f.territory_key <> -1
      GROUP BY tr.territory_group
      ORDER BY nilai DESC", ['nilai', 'pesanan', 'pelanggan']);

    foreach ($out['grup_wilayah'] as &$gw) {
        $gw['porsi'] = $r['nilai'] > 0 ? $gw['nilai'] / $r['nilai'] : null;
    }
    unset($gw);

    // 5. Dimensi Promosi
    $out['promosi'] = $q("SELECT
        pr.type AS jenis,
        pr.description AS deskripsi,
        pr.discount_pct AS tarif_ref,
        COUNT(*) AS baris,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        SUM(f.line_total) AS nilai,
        SUM(f.line_total * pr.discount_pct) AS est_diskon,
        SUM(f.order_qty * f.unit_price * f.unit_price_discount) AS diskon_aktual
      " . DARI . "
      JOIN dim_promotion pr ON pr.promotion_key = f.promotion_key
      $W
      GROUP BY pr.type, pr.description, pr.discount_pct
      ORDER BY nilai DESC", ['tarif_ref', 'baris', 'pesanan', 'nilai', 'est_diskon', 'diskon_aktual']);

    foreach ($out['promosi'] as &$pr) {
        $pr['porsi'] = $r['nilai'] > 0 ? $pr['nilai'] / $r['nilai'] : null;
    }
    unset($pr);

    // 6. Dimensi Mata Uang & Kurs
    $out['kurs'] = $q("SELECT
        CASE WHEN cur.currency_rate_id > 0 THEN cur.to_currency_code ELSE 'Tanpa Referensi Kurs' END AS kode,
        CASE WHEN cur.currency_rate_id > 0 THEN 'Dengan Kurs' ELSE 'Tanpa Kurs' END AS status_kurs,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        SUM(f.line_total) AS nilai,
        SUM(f.order_qty) AS unit
      " . DARI . "
      JOIN dim_currency cur ON cur.currency_key = f.currency_key
      $W
      GROUP BY status_kurs, kode
      ORDER BY pesanan DESC", ['pesanan', 'nilai', 'unit']);

    $tanpaKursPesanan = 0;
    $denganKursPesanan = 0;
    foreach ($out['kurs'] as &$cu) {
        $cu['porsi_pesanan'] = $r['pesanan'] > 0 ? $cu['pesanan'] / $r['pesanan'] : null;
        if ($cu['status_kurs'] === 'Tanpa Kurs') {
            $tanpaKursPesanan += $cu['pesanan'];
        } else {
            $denganKursPesanan += $cu['pesanan'];
        }
    }
    unset($cu);
    $out['kurs_ringkas'] = [
        'dengan_kurs'       => $denganKursPesanan,
        'tanpa_kurs'        => $tanpaKursPesanan,
        'persen_tanpa_kurs' => $r['pesanan'] > 0 ? $tanpaKursPesanan / $r['pesanan'] : null,
        'persen_dengan_kurs'=> $r['pesanan'] > 0 ? $denganKursPesanan / $r['pesanan'] : null,
    ];

    // 7. Dimensi Metode Kirim
    $out['kirim'] = $q("SELECT
        sm.ship_method_name AS metode,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        COUNT(*) AS baris,
        SUM(f.line_total) AS nilai
      " . DARI . "
      JOIN dim_ship_method sm ON sm.ship_method_key = f.ship_method_key
      $W
      GROUP BY sm.ship_method_name
      ORDER BY pesanan DESC", ['pesanan', 'baris', 'nilai']);

    foreach ($out['kirim'] as &$km) {
        $km['porsi_pesanan'] = $r['pesanan'] > 0 ? $km['pesanan'] / $r['pesanan'] : null;
    }
    unset($km);

    // 8. Catatan Data & Kualitas (termasuk pemeriksaan key -1, kurs kosong, SCD Tipe 2)
    $k = $q("SELECT
        COUNT(*) AS baris,
        SUM(f.line_total) AS nilai,
        SUM(CASE WHEN f.tanggal_key = -1 THEN 1 ELSE 0 END) AS tgl_baris,
        SUM(CASE WHEN f.tanggal_key = -1 THEN f.line_total ELSE 0 END) AS tgl_nilai,
        SUM(CASE WHEN f.product_key = -1 THEN 1 ELSE 0 END) AS produk_baris,
        SUM(CASE WHEN f.product_key = -1 THEN f.line_total ELSE 0 END) AS produk_nilai,
        SUM(CASE WHEN f.customer_key = -1 THEN 1 ELSE 0 END) AS pelanggan_baris,
        SUM(CASE WHEN f.customer_key = -1 THEN f.line_total ELSE 0 END) AS pelanggan_nilai,
        SUM(CASE WHEN f.unit_price_discount > 0 THEN 1 ELSE 0 END) AS diskon_aktual_baris
      FROM fact_online_sales f", [
        'baris', 'nilai', 'tgl_baris', 'tgl_nilai', 'produk_baris', 'produk_nilai',
        'pelanggan_baris', 'pelanggan_nilai', 'diskon_aktual_baris'
    ])[0];

    $kursKosong = $q("SELECT
        COUNT(*) AS baris,
        COUNT(DISTINCT f.sales_order_id) AS pesanan,
        SUM(f.line_total) AS nilai
      FROM fact_online_sales f
      JOIN dim_currency cur ON cur.currency_key = f.currency_key
      WHERE cur.currency_rate_id <= 0", ['baris', 'pesanan', 'nilai'])[0];

    $k['kurs_kosong_baris']   = $kursKosong['baris'];
    $k['kurs_kosong_pesanan'] = $kursKosong['pesanan'];
    $k['kurs_kosong_nilai']   = $kursKosong['nilai'];
    $k['produk_berversi']     = (int) ambil($db, "SELECT COUNT(*) AS n FROM (SELECT product_id FROM dim_product WHERE product_key <> -1 GROUP BY product_id HAVING COUNT(*) > 1) x")[0]['n'];

    $out['kualitas'] = $k;
    return $out;
}

// =============================================================================
// Penjelajah Pesanan (sales_order_id adalah degenerate dimension di tabel fakta)
// =============================================================================
function pesanan(PDO $db, ?int $tahun, ?string $kategori, ?string $wilayah): array
{
    [$w, $p] = filterClause($tahun, $kategori, $wilayah);

    $cari = isset($_GET['cari']) ? trim($_GET['cari']) : '';
    if ($cari !== '') {
        // Mendukung pencarian dengan awalan SO (mis. SO51131), angka ID pesanan, atau ID/pseudonim pelanggan (bebas PII)
        $cariClean = preg_replace('/^SO/i', '', $cari);
        $w .= " AND (CAST(f.sales_order_id AS CHAR) LIKE :cari OR CONCAT('Pelanggan ', LPAD(c.customer_id, 5, '0')) LIKE :cari_nama OR CAST(c.customer_id AS CHAR) LIKE :cari_id)";
        $p[':cari']      = '%' . $cariClean . '%';
        $p[':cari_nama'] = '%' . $cari . '%';
        $p[':cari_id']   = '%' . $cariClean . '%';
    }

    $dari = DARI . "
      JOIN dim_territory tr ON tr.territory_key = f.territory_key
      JOIN dim_customer c ON c.customer_key = f.customer_key";

    $per = 20;
    $hal = isset($_GET['hal']) && ctype_digit($_GET['hal']) ? max(1, (int) $_GET['hal']) : 1;
    $off = ($hal - 1) * $per; // Integer murni, aman untuk LIMIT/OFFSET di MySQL PDO

    $total = (int) ambil($db, "SELECT COUNT(DISTINCT f.sales_order_id) AS n $dari $w", $p)[0]['n'];
    $rows  = angka(ambil($db, "SELECT
        CONCAT('SO', f.sales_order_id) AS nomor_pesanan,
        MIN(t.tanggal) AS tanggal,
        MAX(tr.territory_name) AS wilayah,
        MAX(tr.territory_group) AS grup,
        CONCAT('Pelanggan ', LPAD(MAX(c.customer_id), 5, '0')) AS pelanggan,
        COUNT(*) AS baris,
        SUM(f.order_qty) AS unit,
        SUM(f.line_total) AS nilai
      $dari $w
      GROUP BY f.sales_order_id
      ORDER BY tanggal DESC, f.sales_order_id DESC
      LIMIT $per OFFSET $off", $p), ['baris', 'unit', 'nilai']);

    return ['total' => $total, 'hal' => $hal, 'per_hal' => $per, 'rows' => $rows];
}

// =============================================================================
// Whitelist Router (?q=...)
// =============================================================================
$q = $_GET['q'] ?? '';

switch ($q) {
    case 'tahun':
        $rows = ambil($db, "SELECT DISTINCT t.tahun " . DARI . " WHERE f.tanggal_key <> -1 ORDER BY t.tahun");
        $out  = array_map(fn($r) => (int) $r['tahun'], $rows);
        break;

    case 'kpi':
        $out = ['sekarang' => hitungKpi($db, $tahun, $kategori, null, $wilayah)];
        if ($tahun !== null) {
            $r = ambil($db, "SELECT MIN(t.bulan) AS b1, MAX(t.bulan) AS b2 " . DARI . " WHERE f.tanggal_key <> -1 AND t.tahun = :tahun", [':tahun' => $tahun])[0];
            $b1 = (int) ($r['b1'] ?? 1);
            $b2 = (int) ($r['b2'] ?? 12);
            $rentang = [$b1, $b2];
            $out['periode'] = [
                'bulan_awal'  => $b1,
                'bulan_akhir' => $b2,
                'parsial'     => ($b1 !== 1 || $b2 !== 12),
            ];
            $out['tahun_lalu'] = hitungKpi($db, $tahun - 1, $kategori, $rentang, $wilayah);
        }
        break;

    case 'tren':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            t.tahun, t.bulan, p.category_name AS kategori,
            SUM(f.line_total) AS nilai,
            COUNT(DISTINCT f.sales_order_id) AS pesanan,
            SUM(f.order_qty) AS unit
          " . DARI . " $w
          GROUP BY t.tahun, t.bulan, p.category_name
          ORDER BY t.tahun, t.bulan, p.category_name", $p), ['tahun', 'bulan', 'nilai', 'pesanan', 'unit']);
        break;

    case 'produk_top':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            p.product_id,
            p.product_name AS nama_produk,
            p.category_name AS kategori,
            SUM(f.line_total) AS nilai,
            SUM(f.order_qty) AS unit,
            COUNT(DISTINCT f.sales_order_id) AS pesanan
          " . DARI . " $w
          GROUP BY p.product_id, p.product_name, p.category_name
          ORDER BY nilai DESC
          LIMIT 10", $p), ['nilai', 'unit', 'pesanan']);
        break;

    case 'kategori':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            p.category_name AS kategori,
            SUM(f.line_total) AS nilai,
            SUM(f.order_qty) AS unit,
            COUNT(DISTINCT f.sales_order_id) AS pesanan
          " . DARI . " $w
          GROUP BY p.category_name
          ORDER BY nilai DESC", $p), ['nilai', 'unit', 'pesanan']);
        $tot = array_sum(array_column($out, 'nilai'));
        foreach ($out as &$row) {
            $row['porsi'] = $tot > 0 ? $row['nilai'] / $tot : 0;
            $row['aov']   = $row['pesanan'] > 0 ? $row['nilai'] / $row['pesanan'] : null;
        }
        unset($row);
        break;

    case 'wilayah':
        // Sengaja TANPA filter wilayah agar seluruh batang wilayah tetap tampil untuk cross-filter
        [$w, $p] = filterClause($tahun, $kategori);
        $out = angka(ambil($db, "SELECT
            tr.territory_name AS wilayah,
            tr.country_code AS kode_negara,
            tr.territory_group AS grup,
            SUM(f.line_total) AS nilai,
            COUNT(DISTINCT f.sales_order_id) AS pesanan,
            SUM(f.order_qty) AS unit
          " . DARI . "
          JOIN dim_territory tr ON tr.territory_key = f.territory_key
          $w AND f.territory_key <> -1
          GROUP BY tr.territory_name, tr.country_code, tr.territory_group
          ORDER BY nilai DESC", $p), ['nilai', 'pesanan', 'unit']);
        break;

    case 'pelanggan_top':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            c.customer_id,
            CONCAT('Pelanggan ', LPAD(c.customer_id, 5, '0')) AS nama_pelanggan,
            COUNT(DISTINCT f.sales_order_id) AS pesanan,
            SUM(f.order_qty) AS unit,
            SUM(f.line_total) AS nilai
          " . DARI . "
          JOIN dim_customer c ON c.customer_key = f.customer_key
          $w AND f.customer_key <> -1
          GROUP BY c.customer_id
          ORDER BY nilai DESC
          LIMIT 10", $p), ['pesanan', 'unit', 'nilai']);
        foreach ($out as &$row) {
            $row['aov'] = $row['pesanan'] > 0 ? $row['nilai'] / $row['pesanan'] : null;
        }
        unset($row);
        break;

    case 'promosi':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            pr.type AS jenis,
            pr.description AS deskripsi,
            pr.discount_pct AS tarif_ref,
            COUNT(*) AS baris,
            COUNT(DISTINCT f.sales_order_id) AS pesanan,
            SUM(f.line_total) AS nilai,
            SUM(f.line_total * pr.discount_pct) AS est_diskon
          " . DARI . "
          JOIN dim_promotion pr ON pr.promotion_key = f.promotion_key
          $w
          GROUP BY pr.type, pr.description, pr.discount_pct
          ORDER BY nilai DESC", $p), ['tarif_ref', 'baris', 'pesanan', 'nilai', 'est_diskon']);
        break;

    case 'kurs':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            CASE WHEN cur.currency_rate_id > 0 THEN cur.to_currency_code ELSE 'Tanpa Referensi Kurs' END AS kode,
            CASE WHEN cur.currency_rate_id > 0 THEN 'Dengan Kurs' ELSE 'Tanpa Kurs' END AS status_kurs,
            COUNT(DISTINCT f.sales_order_id) AS pesanan,
            SUM(f.line_total) AS nilai
          " . DARI . "
          JOIN dim_currency cur ON cur.currency_key = f.currency_key
          $w
          GROUP BY status_kurs, kode
          ORDER BY pesanan DESC", $p), ['pesanan', 'nilai']);
        break;

    case 'kirim':
        [$w, $p] = filterClause($tahun, $kategori, $wilayah);
        $out = angka(ambil($db, "SELECT
            sm.ship_method_name AS metode,
            COUNT(DISTINCT f.sales_order_id) AS pesanan,
            COUNT(*) AS baris,
            SUM(f.line_total) AS nilai
          " . DARI . "
          JOIN dim_ship_method sm ON sm.ship_method_key = f.ship_method_key
          $w
          GROUP BY sm.ship_method_name
          ORDER BY pesanan DESC", $p), ['pesanan', 'baris', 'nilai']);
        break;

    case 'analisis':
        $out = analisis($db);
        break;

    case 'pesanan':
        $out = pesanan($db, $tahun, $kategori, $wilayah);
        break;

    default:
        http_response_code(400);
        $out = ['error' => 'Parameter q tidak dikenal'];
}

echo json_encode($out, JSON_UNESCAPED_UNICODE);
