<?php
declare(strict_types=1);

// Endpoint lokal: konfigurasi hanya melalui environment proses PHP.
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
// The local reverse proxy (loopback :8081) may forward the exact configured
// same-origin public hostname. X-Forwarded-Host/Cloudflare headers are never trusted.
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
if (array_diff(array_keys($_GET), ['health']) || (isset($_GET['health']) && $_GET['health'] !== '1')) {
    respond(400, ['error' => 'Parameter tidak valid.']);
}

function envRequired(string $name): string {
    $value = getenv($name);
    if ($value === false || $value === '') { throw new RuntimeException('Configuration unavailable'); }
    return $value;
}

function envPassword(): string {
    // On Linux the secret lives in a private file (mode 600/400, owned by the
    // PHP-FPM account). The legacy DW_PASSWORD variable is kept for the
    // Windows-only regression harness.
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

function scaled(string $value): int {
    // MySQL returns DECIMAL(p,6) values with trailing zeros and SUM() can
    // widen the scale further. Accept at most four significant decimal
    // places while ignoring trailing zeros so the scaled integer stays exact.
    if (!preg_match('/^(-?)([0-9]+)(?:\.([0-9]+))?$/D', $value, $matches)) {
        throw new RuntimeException('Invalid decimal');
    }
    $fraction = $matches[3] ?? '';
    if (strlen($fraction) > 4 && trim(substr($fraction, 4), '0') !== '') {
        throw new RuntimeException('Invalid decimal');
    }
    $whole = ltrim($matches[2], '0');
    if ($whole === '') { $whole = '0'; }
    if (strlen($whole) > 13) { throw new RuntimeException('Unsafe numeric range'); }
    $four = substr(str_pad($fraction, 4, '0'), 0, 4);
    $number = (int)$whole * 10000 + (int)$four;
    if ($number > 9007199254740991) { throw new RuntimeException('Unsafe numeric range'); }
    return ($matches[1] === '-' ? -1 : 1) * $number;
}

try {
    $host = envRequired('DW_HOST');
    $port = envRequired('DW_PORT');
    $database = envRequired('DW_DATABASE');
    // The host is the operator-provided MySQL server (loopback or external);
    // it is a validated name/IP, not a free-form DSN fragment.
    if (!preg_match('/^[A-Za-z0-9.:-]{1,253}$/D', $host)
        || !ctype_digit($port) || (int)$port < 1 || (int)$port > 65535
        || !preg_match('/^[a-zA-Z0-9_]+$/D', $database)) {
        throw new RuntimeException('Invalid configuration');
    }
    $user = envRequired('DW_USER');
    if ($user !== 'kel02_local_olap_ro') {
        throw new RuntimeException('Approved read-only application identity required');
    }
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$database;charset=utf8mb4", $user, envPassword(), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5,
        PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
    ]);
    // Logical API names stay stable; map legacy adapter dimensions/facts to
    // the actual current DW views instead of same-named compatibility views.
    $sources = [
        'dim_tanggal' => 'dim_tanggal', 'dim_product' => 'dim_product',
        'dim_customer' => 'dim_customer', 'dim_territory' => 'dim_territory',
        'dim_promotion' => 'dim_promotion', 'dim_currency' => 'v_dim_currency_cube',
        'dim_ship_method' => 'dim_ship_method', 'fact_online_sales' => 'v_online_sales_cube',
    ];
    // Accept either schema-scoped SELECT or object-level SELECT grants used by
    // kel02_local_olap_ro. Never accept global SELECT, write privileges, extra
    // objects, or grant option. INVOKER views evaluate with the caller's grants,
    // so SELECT on the base tables behind the eight analytical objects is also
    // permitted; the allowlist stays closed.
    $viewObjects = array_values(array_unique(array_merge(array_values($sources), ['dim_customer','dim_customer_public','dim_date','dim_promotion'])));
    $baseObjects = ['dim_pelanggan','dim_produk','dim_promosi','dim_wilayah','dim_metode_kirim','dim_mata_uang','fact_penjualan_online'];
    $allowedObjects = array_values(array_unique(array_merge($viewObjects, $baseObjects)));
    $allowedObjectPattern = implode('|', array_map(static fn(string $name): string => preg_quote($name, '/'), $allowedObjects));
    $allowedSelectSchema = '/^GRANT SELECT ON [`]?' . preg_quote($database, '/') . '[`]?\.\* TO /i';
    $allowedSelectObject = '/^GRANT SELECT ON [`]?' . preg_quote($database, '/') . '[`]?\.[`]?(' . $allowedObjectPattern . ')[`]?\s+TO /i';
    $allowedUsage = '/^GRANT USAGE ON \*\.\* TO /i';
    foreach ($pdo->query('SHOW GRANTS')->fetchAll(PDO::FETCH_COLUMN) as $grant) {
        if ((!preg_match($allowedSelectSchema, $grant)
                && !preg_match($allowedSelectObject, $grant)
                && !preg_match($allowedUsage, $grant))
            || str_contains(strtoupper($grant), 'WITH GRANT OPTION')) {
            throw new RuntimeException('Read-only account required');
        }
    }
    $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    $tables = [
        'dim_tanggal' => 'tanggal_key', 'dim_product' => 'product_key',
        'dim_customer' => 'customer_key', 'dim_territory' => 'territory_key',
        'dim_promotion' => 'promotion_key', 'dim_currency' => 'currency_key',
        'dim_ship_method' => 'ship_method_key',
    ];
    $contractPath = __DIR__ . '/../../olap/source_contract.json';
    if (!is_file($contractPath)) {
        // Linux release layout: app/dashboard/api -> <release>/olap
        $contractPath = __DIR__ . '/../../../olap/source_contract.json';
    }
    $contract = json_decode(file_get_contents($contractPath), true, 512, JSON_THROW_ON_ERROR);
    foreach ($contract as $table => $columns) {
        if (!isset($sources[$table])) { throw new RuntimeException('Invalid contract'); }
        foreach ($columns as $column) {
            if (!preg_match('/^[a-z_]+$/D', $column)) { throw new RuntimeException('Invalid contract'); }
        }
        $source = $sources[$table];
        $pdo->query('SELECT `' . implode('`,`', $columns) . "` FROM `$source` LIMIT 0");
    }
    if (isset($_GET['health'])) {
        $pdo->commit();
        respond(200, ['available' => true, 'schema_version' => 1]);
    }
    $dimensions = [];
    $quality = ['missing_references' => [], 'unknown_key_details' => [], 'dimension_rows' => [], 'unknown_member_present' => [], 'duplicate_natural_id_rows' => [], 'duplicate_fact_keys' => 0, 'duplicate_surrogate_keys' => 0];
    $naturalKeys = ['dim_product'=>'product_id','dim_customer'=>'customer_id','dim_territory'=>'territory_id','dim_promotion'=>'special_offer_id','dim_currency'=>'currency_rate_id','dim_ship_method'=>'ship_method_id'];
    foreach ($tables as $table => $key) {
        $dimensions[$table] = [];
        $source = $sources[$table];
        foreach ($pdo->query("SELECT * FROM `$source` ORDER BY `$key`") as $row) {
            foreach ($row as $column => $value) {
                if ($value !== null && (preg_match('/(_key|_id)$/', $column)
                    || in_array($column, ['tahun','semester','kuartal','bulan','minggu_dalam_tahun','tanggal_dalam_bulan','hari_dalam_minggu','is_akhir_pekan','is_current','version','min_qty','max_qty'], true))) {
                    $row[$column] = (int)$value;
                }
            }
            $dimensions[$table][(string)$row[$key]] = $row;
        }
        $quality['dimension_rows'][$table] = count($dimensions[$table]);
        $quality['unknown_member_present'][$table] = isset($dimensions[$table]['-1']);
        $quality['missing_references'][$table] = 0;
        $quality['unknown_key_details'][$table] = 0;
        if (isset($naturalKeys[$table])) {
            $natural = $naturalKeys[$table];
            $quality['duplicate_natural_id_rows'][$table] = (int)$pdo->query("SELECT COUNT(*)-COUNT(DISTINCT `$natural`) FROM `$source`")->fetchColumn();
        }
    }
    // Server-side pseudonymisation of the customer dimension. The live DW
    // holds real names/account numbers, but the API contract (and the shipped
    // snapshot) only exposes deterministic pseudonyms: Pelanggan 00001.. in
    // customer_key order and synthetic display IDs 700001.. Unknown member -1
    // stays -1. No business identity column leaves the server; metrics below
    // are still computed from the real warehouse tables.
    if (isset($dimensions['dim_customer'])) {
        $sequence = 0;
        foreach ($dimensions['dim_customer'] as $key => $row) {
            $key = (string)$key;
            $naturalId = isset($row['customer_id']) ? (int)$row['customer_id'] : -1;
            if ($key === '-1' || $naturalId <= 0) {
                $dimensions['dim_customer'][$key] = [
                    'customer_key' => (int)($row['customer_key'] ?? -1),
                    'customer_id' => -1,
                    'customer_type' => (string)($row['customer_type'] ?? 'Unknown'),
                    'customer_name' => 'Unknown',
                ];
                continue;
            }
            $sequence++;
            $dimensions['dim_customer'][$key] = [
                'customer_key' => (int)($row['customer_key'] ?? (int)$key),
                'customer_id' => 700000 + $sequence,
                'customer_type' => (string)($row['customer_type'] ?? ''),
                'customer_name' => sprintf('Pelanggan %05d', $sequence),
            ];
        }
    }
    $columns = ['sales_detail_key','sales_order_id','tanggal_key','product_key','customer_key','territory_key','promotion_key','currency_key','ship_method_key','order_qty','unit_price','unit_price_discount','line_total'];
    $facts = [];
    $referenced = array_fill_keys(array_keys($tables), []);
    foreach ($pdo->query('SELECT `' . implode('`,`', $columns) . '` FROM `' . $sources['fact_online_sales'] . '` ORDER BY sales_detail_key') as $row) {
        foreach ($tables as $table => $key) {
            $value = (string)$row[$key];
            if (!isset($dimensions[$table][$value])) { throw new RuntimeException('Missing dimension reference'); }
            $referenced[$table][$value] = true;
            if ($value === '-1') { $quality['unknown_key_details'][$table]++; }
        }
        $values = [];
        foreach ($columns as $column) {
            if ($row[$column] === null) { throw new RuntimeException('Required fact value absent'); }
            if ($column === 'sales_order_id') {
                // The current adapter uses SO-prefixed strings, while the
                // versioned browser payload contract stores the numeric ID.
                if (!preg_match('/^SO([0-9]+)$/D', (string)$row[$column], $match)) {
                    throw new RuntimeException('Invalid order identifier');
                }
                $orderId = filter_var($match[1], FILTER_VALIDATE_INT, [
                    'options' => ['min_range' => 0, 'max_range' => 9007199254740991],
                ]);
                if ($orderId === false) { throw new RuntimeException('Unsafe order identifier'); }
                $values[] = $orderId;
            } else {
                $values[] = in_array($column, ['unit_price','unit_price_discount','line_total'], true)
                    ? scaled((string)$row[$column]) : (int)$row[$column];
            }
        }
        $facts[] = $values;
    }
    $metrics = $pdo->query('SELECT COUNT(*) AS details, COUNT(DISTINCT f.sales_order_id) AS orders, SUM(f.order_qty) AS units, SUM(f.line_total) AS revenue, COUNT(DISTINCT CASE WHEN c.customer_id <> -1 THEN c.customer_id END) AS active_customers, COUNT(DISTINCT DATE_FORMAT(d.tanggal, "%Y-%m")) AS months, MIN(d.tanggal) AS first_date, MAX(d.tanggal) AS last_date, COUNT(DISTINCT CASE WHEN r.currency_rate_id=-1 THEN f.sales_order_id END) AS orders_without_rate, SUM(f.order_qty*f.unit_price-f.line_total) AS actual_discount, SUM(f.line_total*p.discount_pct) AS estimated_promo_discount FROM `' . $sources['fact_online_sales'] . '` f JOIN dim_customer c ON c.customer_key=f.customer_key JOIN dim_tanggal d ON d.tanggal_key=f.tanggal_key JOIN v_dim_currency_cube r ON r.currency_key=f.currency_key JOIN dim_promotion p ON p.promotion_key=f.promotion_key')->fetch();
    $metrics['revenue_scaled'] = scaled((string)($metrics['revenue'] ?? '0'));
    $metrics['actual_discount_scaled'] = scaled((string)($metrics['actual_discount'] ?? '0'));
    unset($metrics['revenue'], $metrics['actual_discount']);
    foreach (['details','orders','units','active_customers','months','orders_without_rate'] as $name) { $metrics[$name] = (int)$metrics[$name]; }
    foreach ($tables as $table => $key) {
        $referenced[$table]['-1'] = true;
        $dimensions[$table] = array_intersect_key($dimensions[$table], $referenced[$table]);
    }
    $pdo->commit();
    $factColumns = array_map(fn($column) => in_array($column, ['unit_price','unit_price_discount','line_total'], true) ? $column . '_scaled' : $column, $columns);
    respond(200, [
        'schema_version' => 1,
        'meta' => [
            'source_file' => 'Data Warehouse MySQL lokal', 'source_sha256' => null,
            'source_kind' => 'mysql', 'generated_at' => gmdate('c'),
            'money_scale' => 10000, 'metrics' => $metrics, 'quality' => $quality,
            'currency_label' => 'Nilai sumber (tanpa konversi mata uang)',
        ],
        'dimensions' => $dimensions, 'fact_columns' => $factColumns, 'facts' => $facts,
    ]);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) { $pdo->rollBack(); }
    // Never return exception messages, SQL, paths or connection details.
    respond(503, ['available' => false, 'error' => 'Data Warehouse lokal belum tersedia atau konfigurasi belum sesuai. Gunakan snapshot SQL.']);
}
