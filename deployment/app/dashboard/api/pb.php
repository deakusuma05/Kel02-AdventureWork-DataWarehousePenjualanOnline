<?php
declare(strict_types=1);

// Endpoint PB: ringkasan jawaban pertanyaan bisnis dari DW lokal.
// Read-only, loopback saja, q= dari allowlist registry PB. Tidak mengembalikan
// nama pelanggan: label pelanggan adalah pseudonim dari view publik.
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');

function respond(int $status, array $body): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
    respond(403, ['error' => 'API hanya tersedia dari komputer lokal.']);
}
$hostHeader = $_SERVER['HTTP_HOST'] ?? '';
$allowedPublicHost = getenv('KEL02_ALLOWED_HOST');
$allowedPublicHost = is_string($allowedPublicHost) ? trim($allowedPublicHost) : '';
if ($allowedPublicHost !== '' && !preg_match('/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/iD', $allowedPublicHost)) {
    $allowedPublicHost = '';
}
$hostAllowed = preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]{1,5})?$/iD', $hostHeader)
    || ($allowedPublicHost !== '' && strcasecmp($hostHeader, $allowedPublicHost) === 0);
if (!$hostAllowed) {
    respond(403, ['error' => 'Host tidak diizinkan.']);
}
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
    respond(403, ['error' => 'Permintaan lintas situs tidak diizinkan.']);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    respond(405, ['error' => 'Gunakan GET.']);
}

$allowedParams = ['q', 'year', 'region', 'category'];
if (array_diff(array_keys($_GET), $allowedParams)) {
    respond(400, ['error' => 'Parameter tidak valid.']);
}
foreach ($_GET as $value) {
    if (!is_string($value)) {
        respond(400, ['error' => 'Parameter harus berupa nilai tunggal.']);
    }
}
$q = $_GET['q'] ?? '';
$yearValue = $_GET['year'] ?? '';
$region = $_GET['region'] ?? '';
$category = $_GET['category'] ?? '';
// Allowlist sama dengan registry PB (app/assets/data/pb-registry.json, field api).
$allowedQ = ['tren', 'produk_top', 'pelanggan_top', 'wilayah', 'promosi', 'kurs', 'kirim'];
if (!in_array($q, $allowedQ, true)
    || ($yearValue !== '' && !preg_match('/^[0-9]{4}$/D', $yearValue))
    || strlen($region) > 100 || strlen($category) > 100
    || preg_match('/[\x00-\x1f\x7f]/', $region . $category)) {
    respond(400, ['error' => 'Nilai q atau filter tidak valid.']);
}

function envRequired(string $name): string {
    $value = getenv($name);
    if ($value === false || $value === '') {
        throw new RuntimeException('Configuration unavailable');
    }
    return $value;
}

function envPassword(): string {
    $file = getenv('DW_PASSWORD_FILE');
    if ($file !== false && $file !== '') {
        if (!is_file($file) || !is_readable($file)) { throw new RuntimeException('Configuration unavailable'); }
        $perms = @fileperms($file);
        if ($perms === false || ($perms & 0o077) !== 0) { throw new RuntimeException('Configuration unavailable'); }
        $value = rtrim((string)file_get_contents($file), "\r\n");
        if ($value === '') { throw new RuntimeException('Configuration unavailable'); }
        return $value;
    }
    return envRequired('DW_PASSWORD');
}

// Bulatkan desimal ke 4 tempat lalu jadikan integer skala 10000.
function scaled4(string $value): int {
    if (!preg_match('/^(-?)([0-9]+)(?:\.([0-9]+))?$/D', $value, $m)) {
        throw new RuntimeException('Invalid decimal');
    }
    $fraction = $m[3] ?? '';
    if (strlen($fraction) > 4 && trim(substr($fraction, 4), '0') !== '') {
        throw new RuntimeException('Invalid decimal');
    }
    $whole = ltrim($m[2], '0');
    if ($whole === '') { $whole = '0'; }
    if (strlen($whole) > 13) { throw new RuntimeException('Unsafe numeric range'); }
    $four = substr(str_pad($fraction, 4, '0'), 0, 4);
    $number = (int)$whole * 10000 + (int)$four;
    if ($number > 9007199254740991) { throw new RuntimeException('Unsafe numeric range'); }
    return ($m[1] === '-' ? -1 : 1) * $number;
}

try {
    $host = envRequired('DW_HOST');
    $port = envRequired('DW_PORT');
    $database = envRequired('DW_DATABASE');
    if (!in_array($host, ['localhost', '127.0.0.1', '::1'], true)
        || !ctype_digit($port) || (int)$port < 1 || (int)$port > 65535
        || !preg_match('/^[A-Za-z0-9_]+$/D', $database)) {
        throw new RuntimeException('Invalid configuration');
    }
    $user = envRequired('DW_USER');
    if ($user !== 'kel02_local_olap_ro') {
        throw new RuntimeException('Approved read-only application identity required');
    }
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$database;charset=utf8mb4",
        $user, envPassword(), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
            PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
        ]);
    // Objek analitis + view publik pelanggan; allowlist tertutup.
    $objects = ['dim_customer', 'dim_customer_public', 'dim_product', 'dim_promotion', 'dim_ship_method',
        'dim_tanggal', 'dim_territory', 'v_dim_currency_cube', 'v_online_sales_cube',
        'dim_pelanggan', 'dim_produk', 'dim_promosi', 'dim_wilayah', 'dim_metode_kirim',
        'dim_mata_uang', 'fact_penjualan_online'];
    $objectPattern = implode('|', array_map(static fn(string $name): string => preg_quote($name, '/'), $objects));
    // Account may hold schema-scoped SELECT or object-level SELECT; anything
    // else (INSERT/UPDATE/DELETE, grant option) is rejected.
    $schemaSelect = '/^GRANT SELECT ON [`]?' . preg_quote($database, '/') . '[`]?\.\* TO /i';
    $objectSelect = '/^GRANT SELECT ON [`]?' . preg_quote($database, '/') . '[`]?\.[`]?(' . $objectPattern . ')[`]?\s+TO /i';
    $usage = '/^GRANT USAGE ON \*\.\* TO /i';
    foreach ($pdo->query('SHOW GRANTS')->fetchAll(PDO::FETCH_COLUMN) as $grant) {
        if ((!preg_match($schemaSelect, $grant) && !preg_match($objectSelect, $grant) && !preg_match($usage, $grant))
            || str_contains(strtoupper($grant), 'WITH GRANT OPTION')) {
            throw new RuntimeException('Read-only account required');
        }
    }
    $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');

    $where = [];
    $params = [];
    if ($yearValue !== '') { $where[] = 'd.tahun = :year'; $params[':year'] = (int)$yearValue; }
    if ($region !== '') { $where[] = 't.territory_name = :region'; $params[':region'] = $region; }
    if ($category !== '') { $where[] = 'p.category_name = :category'; $params[':category'] = $category; }
    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    // Pelanggan: kecualikan unknown member apa pun filter yang aktif.
    $whereCustomer = $whereSql === '' ? ' WHERE c.customer_id <> -1' : $whereSql . ' AND c.customer_id <> -1';
    $from = ' FROM v_online_sales_cube f'
        . ' JOIN dim_tanggal d ON d.tanggal_key = f.tanggal_key'
        . ' JOIN dim_territory t ON t.territory_key = f.territory_key'
        . ' JOIN dim_product p ON p.product_key = f.product_key';

    // Setiap query mengembalikan label, nilai skala 10000, unit dan pesanan unik.
    $selects = [
        'tren' => "SELECT CONCAT(d.tahun, '-', LPAD(d.bulan, 2, '0')) AS label, d.tahun, d.bulan,"
            . ' SUM(f.line_total) AS revenue, SUM(f.order_qty) AS units, COUNT(DISTINCT f.sales_order_id) AS orders'
            . $from . $whereSql . ' GROUP BY d.tahun, d.bulan ORDER BY d.tahun, d.bulan',
        'produk_top' => 'SELECT p.category_name AS category, p.subcategory_name AS subcategory,'
            . ' p.product_id AS natural_id, MAX(p.product_name) AS label,'
            . ' SUM(f.line_total) AS revenue, SUM(f.order_qty) AS units, COUNT(DISTINCT f.sales_order_id) AS orders'
            . $from . $whereSql . ' GROUP BY p.category_name, p.subcategory_name, p.product_id'
            . ' ORDER BY revenue DESC LIMIT 10',
        'pelanggan_top' => 'SELECT c.customer_key, MAX(cp.customer_pseudonym) AS label,'
            . ' SUM(f.line_total) AS revenue, COUNT(DISTINCT f.sales_order_id) AS orders'
            . $from . ' JOIN dim_customer c ON c.customer_key = f.customer_key'
            . ' JOIN dim_customer_public cp ON cp.customer_key = c.customer_key'
            . $whereCustomer
            . ' GROUP BY c.customer_key ORDER BY revenue DESC LIMIT 10',
        'wilayah' => 'SELECT t.territory_group AS group_name, t.territory_name AS label,'
            . ' SUM(f.line_total) AS revenue, COUNT(DISTINCT f.sales_order_id) AS orders'
            . $from . $whereSql . ' GROUP BY t.territory_group, t.territory_name ORDER BY revenue DESC',
        'promosi' => 'SELECT pr.description AS label, pr.type AS promotion_type, pr.discount_pct,'
            . ' SUM(f.line_total) AS revenue, COUNT(DISTINCT f.sales_order_id) AS orders,'
            . ' ROUND(SUM(f.line_total * pr.discount_pct), 4) AS estimated_discount,'
            . ' ROUND(SUM(f.order_qty * f.unit_price * f.unit_price_discount), 4) AS transaction_discount'
            . $from . ' JOIN dim_promotion pr ON pr.promotion_key = f.promotion_key'
            . $whereSql . ' GROUP BY pr.description, pr.type, pr.discount_pct ORDER BY revenue DESC',
        'kurs' => 'SELECT cur.rate_status AS status, cur.to_currency_code AS code,'
            . ' SUM(f.line_total) AS revenue, COUNT(DISTINCT f.sales_order_id) AS orders'
            . $from . ' JOIN v_dim_currency_cube cur ON cur.currency_key = f.currency_key'
            . $whereSql . ' GROUP BY cur.rate_status, cur.to_currency_code ORDER BY revenue DESC',
        'kirim' => 'SELECT s.ship_method_name AS label, SUM(f.line_total) AS revenue,'
            . ' COUNT(DISTINCT f.sales_order_id) AS orders'
            . $from . ' JOIN dim_ship_method s ON s.ship_method_key = f.ship_method_key'
            . $whereSql . ' GROUP BY s.ship_method_name ORDER BY orders DESC',
    ];
    $statement = $pdo->prepare($selects[$q]);
    foreach ($params as $name => $value) {
        $statement->bindValue($name, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $statement->execute();
    $rows = [];
    foreach ($statement as $row) {
        foreach ($row as $column => $value) {
            if (in_array($column, ['revenue', 'estimated_discount', 'transaction_discount'], true)) {
                $row[$column . '_scaled'] = scaled4((string)($value ?? '0'));
                unset($row[$column]);
            } elseif ($value !== null && preg_match('/^(tahun|bulan|orders|units|natural_id|customer_key)$/', $column)) {
                $row[$column] = (int)$value;
            } elseif ($column === 'discount_pct' && $value !== null) {
                $row[$column] = (string)$value;
            }
        }
        $rows[] = $row;
    }
    // Total memakai filter yang sama; parameter diikat ulang.
    $totalStmt = $pdo->prepare('SELECT SUM(f.line_total) AS revenue, SUM(f.order_qty) AS units,'
        . ' COUNT(DISTINCT f.sales_order_id) AS orders' . $from . $whereSql);
    foreach ($params as $name => $value) {
        $totalStmt->bindValue($name, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $totalStmt->execute();
    $sum = $totalStmt->fetch();
    $pdo->commit();
    respond(200, [
        'source' => 'MySQL lokal',
        'q' => $q,
        'filters' => ['year' => $yearValue, 'region' => $region, 'category' => $category],
        'total' => [
            'revenue_scaled' => scaled4((string)($sum['revenue'] ?? '0')),
            'units' => (int)($sum['units'] ?? 0),
            'orders' => (int)($sum['orders'] ?? 0),
        ],
        'rows' => $rows,
    ]);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        try { $pdo->rollBack(); } catch (Throwable $rollbackError) {}
    }
    respond(503, ['available' => false, 'error' => 'Data Warehouse lokal belum tersedia atau konfigurasi belum sesuai.']);
}
