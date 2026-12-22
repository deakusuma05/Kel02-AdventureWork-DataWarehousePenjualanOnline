<?php
declare(strict_types=1);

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

$allowedParams = ['q', 'page', 'page_size', 'year', 'region', 'category'];
if (array_diff(array_keys($_GET), $allowedParams)) {
    respond(400, ['error' => 'Parameter tidak valid.']);
}
foreach ($_GET as $value) {
    if (!is_string($value)) {
        respond(400, ['error' => 'Parameter harus berupa nilai tunggal.']);
    }
}

$query = $_GET['q'] ?? '';
$pageValue = $_GET['page'] ?? '1';
$pageSizeValue = $_GET['page_size'] ?? '25';
$yearValue = $_GET['year'] ?? '';
$region = $_GET['region'] ?? '';
$category = $_GET['category'] ?? '';
if (strlen($query) > 20 || ($query !== '' && !preg_match('/^[0-9]+$/D', $query))
    || !preg_match('/^[1-9][0-9]{0,5}$/D', $pageValue)
    || !preg_match('/^(?:[1-9]|[1-9][0-9]|100)$/D', $pageSizeValue)
    || ($yearValue !== '' && !preg_match('/^[0-9]{4}$/D', $yearValue))
    || strlen($region) > 100 || strlen($category) > 100
    || preg_match('/[\x00-\x1f\x7f]/', $region . $category)) {
    respond(400, ['error' => 'Nilai filter atau batas halaman tidak valid.']);
}
$page = (int)$pageValue;
$pageSize = (int)$pageSizeValue;
$offset = ($page - 1) * $pageSize;
if ($offset > 10000000) {
    respond(400, ['error' => 'Nomor halaman melampaui batas.']);
}

function envRequired(string $name): string {
    $value = getenv($name);
    if ($value === false || $value === '') {
        throw new RuntimeException('Configuration unavailable');
    }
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

try {
    $host = envRequired('DW_HOST');
    $port = envRequired('DW_PORT');
    $database = envRequired('DW_DATABASE');
    if (!preg_match('/^[A-Za-z0-9.:-]{1,253}$/D', $host)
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

    // Public analytical objects only (all DEFINER views) plus the four
    // non-sensitive reference dimensions read by the Mondrian cube. The
    // application account has no SELECT on the physical base tables.
    $objects = ['dim_customer_public', 'dim_tanggal', 'v_dim_currency_cube', 'v_online_sales_cube',
        'dim_product', 'dim_territory', 'dim_promotion', 'dim_ship_method'];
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
    if ($query !== '') {
        $where[] = 'CAST(f.sales_order_id AS CHAR) LIKE :order_id';
        $params[':order_id'] = '%' . $query . '%';
    }
    if ($yearValue !== '') {
        $where[] = 'd.tahun = :year';
        $params[':year'] = (int)$yearValue;
    }
    if ($region !== '') {
        $where[] = 'cp.customer_pseudonym = :region';
        $params[':region'] = $region;
    }
    if ($category !== '') {
        $where[] = 'f.product_key = :category';
        $params[':category'] = (int)$category;
    }
    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    $fromSql = ' FROM v_online_sales_cube f'
        . ' JOIN dim_tanggal d ON d.tanggal_key = f.tanggal_key'
        . ' LEFT JOIN dim_customer_public cp ON cp.customer_key = f.customer_key'
        . ' LEFT JOIN v_dim_currency_cube cur ON cur.currency_key = f.currency_key';

    $count = $pdo->prepare('SELECT COUNT(DISTINCT f.sales_order_id)' . $fromSql . $whereSql);
    foreach ($params as $name => $value) {
        $count->bindValue($name, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $count->execute();
    $total = (int)$count->fetchColumn();
    $totalPages = max(1, (int)ceil($total / $pageSize));
    $page = min($page, $totalPages);
    $offset = ($page - 1) * $pageSize;

    $sql = 'SELECT f.sales_order_id, MIN(d.tanggal) AS order_date, COUNT(*) AS details,'
        . ' SUM(f.order_qty) AS units, SUM(f.line_total) AS revenue'
        . $fromSql . $whereSql
        . ' GROUP BY f.sales_order_id'
        . ' ORDER BY MIN(d.tanggal) DESC, f.sales_order_id DESC'
        . ' LIMIT :page_size OFFSET :offset';
    $statement = $pdo->prepare($sql);
    foreach ($params as $name => $value) {
        $statement->bindValue($name, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $statement->bindValue(':page_size', $pageSize, PDO::PARAM_INT);
    $statement->bindValue(':offset', $offset, PDO::PARAM_INT);
    $statement->execute();
    $orders = [];
    foreach ($statement as $row) {
        // The canonical fact stores a numeric order id (43697); the browser
        // contract expects the numeric id too, so no prefix is added.
        if (!preg_match('/^([0-9]{1,15})$/D', (string)$row['sales_order_id'], $match)) {
            throw new RuntimeException('Invalid order identifier');
        }
        $id = filter_var($match[1], FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 0, 'max_range' => 9007199254740991],
        ]);
        if ($id === false) {
            throw new RuntimeException('Unsafe order identifier');
        }
        $money = (string)$row['revenue'];
        if (!preg_match('/^([0-9]+)(?:\.([0-9]+))?$/D', $money, $matchMoney)) {
            throw new RuntimeException('Invalid order total');
        }
        // SUM() over the DECIMAL(p,6) line_total returns trailing zeros;
        // require at most four significant decimal places.
        $moneyFraction = $matchMoney[2] ?? '';
        if (strlen($moneyFraction) > 4 && trim(substr($moneyFraction, 4), '0') !== '') {
            throw new RuntimeException('Invalid order total');
        }
        $moneyWhole = ltrim($matchMoney[1], '0');
        if ($moneyWhole === '') { $moneyWhole = '0'; }
        if (strlen($moneyWhole) > 13) {
            throw new RuntimeException('Unsafe order total');
        }
        $scaled = (int)$moneyWhole * 10000 + (int)substr(str_pad($moneyFraction, 4, '0'), 0, 4);
        if ($scaled > 9007199254740991) {
            throw new RuntimeException('Unsafe order total');
        }
        $orders[] = [
            'id' => $id,
            'date' => (string)$row['order_date'],
            'details' => (int)$row['details'],
            'units' => (int)$row['units'],
            'revenue_scaled' => $scaled,
        ];
    }
    $pdo->commit();
    respond(200, [
        'source' => 'MySQL lokal',
        'page' => $page,
        'page_size' => $pageSize,
        'total' => $total,
        'pages' => $totalPages,
        'filters' => ['q' => $query, 'year' => $yearValue, 'region' => $region, 'category' => $category],
        'orders' => $orders,
    ]);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        try {
            $pdo->rollBack();
        } catch (Throwable $rollbackError) {
            // Keep the public response generic even when cleanup also fails.
        }
    }
    respond(503, ['available' => false, 'error' => 'Data Warehouse lokal belum tersedia atau konfigurasi belum sesuai.']);
}
