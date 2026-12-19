<?php
declare(strict_types=1);

// Same-origin OLAP status endpoint for the Linux reverse proxy.
// It only probes the native Tomcat origin over loopback without following
// redirects or injecting credentials. It never returns data rows, cookies,
// response headers or exception details.
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');

function olapRespond(int $status, array $body): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
    olapRespond(403, ['mode' => 'MONDRIAN_JPIVOT_LOCAL_OFFLINE', 'connected' => false, 'message' => 'Hanya tersedia dari loopback.']);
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
    olapRespond(403, ['mode' => 'MONDRIAN_JPIVOT_LOCAL_OFFLINE', 'connected' => false, 'message' => 'Host tidak diizinkan.']);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    olapRespond(405, ['mode' => 'MONDRIAN_JPIVOT_LOCAL_OFFLINE', 'connected' => false, 'message' => 'Gunakan GET.']);
}
if (array_diff(array_keys($_GET), ['query'])) {
    olapRespond(400, ['mode' => 'MONDRIAN_QUERY_NOT_ALLOWED', 'connected' => false, 'message' => 'Parameter tidak valid.']);
}
$query = $_GET['query'] ?? 'kel02-00_query';
if (!is_string($query)) {
    olapRespond(400, ['mode' => 'MONDRIAN_QUERY_NOT_ALLOWED', 'connected' => false, 'message' => 'Parameter tidak valid.']);
}
$allowed = ['kel02-00_query', 'kel02-01_query', 'kel02-02_query', 'kel02-03_query', 'kel02-04_query',
    'kel02-05_query', 'kel02-06_query', 'kel02-07_query'];
$nativeUrl = '/mondrian/testpage.jsp?query=' . rawurlencode($query);
if (!in_array($query, $allowed, true)) {
    olapRespond(200, [
        'mode' => 'MONDRIAN_QUERY_NOT_ALLOWED', 'connected' => false, 'nativeUrl' => null,
        'message' => 'Query MDX tidak termasuk daftar lokal yang diizinkan.',
    ]);
}

function olapFailure(string $message): never {
    olapRespond(503, ['mode' => 'MONDRIAN_JPIVOT_LOCAL_OFFLINE', 'connected' => false, 'nativeUrl' => null, 'message' => $message]);
}

if (!function_exists('curl_init')) { olapFailure('JPivot asli belum terverifikasi.'); }
$origin = getenv('KEL02_TOMCAT_ORIGIN');
if (!is_string($origin) || !preg_match('#^http://127\.0\.0\.1:([0-9]{1,5})$#D', $origin, $m) || (int)$m[1] < 1 || (int)$m[1] > 65535) {
    $origin = 'http://127.0.0.1:8080';
}
$target = $origin . '/mondrian/testpage.jsp?' . http_build_query(['query' => $query], '', '&', PHP_QUERY_RFC3986);
$ch = curl_init($target);
if ($ch === false) { olapFailure('JPivot asli belum terverifikasi.'); }
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HEADER => false,
    CURLOPT_CONNECTTIMEOUT => 3,
    CURLOPT_TIMEOUT => 8,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTP,
    CURLOPT_HTTPHEADER => ['Accept: text/html', 'User-Agent: kel02-live-status/1'],
    CURLOPT_MAXFILESIZE => 262144,
]);
$body = curl_exec($ch);
$errno = curl_errno($ch);
$statusCode = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
if ($errno !== 0 || !is_string($body) || $body === '') { olapFailure('JPivot asli belum terverifikasi.'); }

$loginForm = (bool)preg_match('/j_security_check/i', $body);
$hasPivotTable = (bool)preg_match('/<table\b[^>]*id=["\']table01["\']/i', $body);
if (($statusCode >= 300 && $statusCode < 400) || $statusCode === 401 || $statusCode === 403
    || ($statusCode === 200 && $loginForm && !$hasPivotTable)) {
    olapRespond(200, [
        'mode' => 'MONDRIAN_AUTH_REQUIRED',
        'connected' => false,
        'authRequired' => true,
        'local' => true,
        'nativeUrl' => $nativeUrl,
        'query' => $query,
        'httpStatus' => $statusCode,
        'loginRedirect' => (bool)$loginForm,
        'message' => 'JPivot lokal dilindungi autentikasi FORM. Buka JPivot asli dan masuk dengan akun kel02-olap; sesi login hanya berlaku di browser.',
    ]);
}
$plain = html_entity_decode(strip_tags($body), ENT_QUOTES | ENT_HTML5, 'UTF-8');
$plain = preg_replace('/\s+/u', ' ', $plain) ?? '';
$failure = (bool)preg_match('/JPivot had an error|JasperException|MondrianException|SQLException|Caused by:|ClassNotFoundException|NoClassDefFoundError/i', $plain);
$commonValid = $statusCode === 200 && !$failure && $hasPivotTable;
if (!$commonValid) { olapFailure('JPivot asli belum terverifikasi.'); }
if ($query === 'kel02-00_query') {
    $expected = ['Sales Amount', 'Distinct Orders', 'Active Customers', 'Order Quantity',
        'Estimated Promo Discount', 'Orders Without CurrencyRate', '27,659', '18,484',
        '60,398', '48,530.24', '14,860'];
    foreach ($expected as $needle) {
        if (!str_contains($plain, $needle)) { olapFailure('Hasil JPivot belum sesuai baseline.'); }
    }
}
olapRespond(200, [
    'mode' => 'MONDRIAN_JPIVOT_REAL',
    'connected' => true,
    'mdxEvidence' => 'native_html_table_and_measures',
    'local' => true,
    'nativeUrl' => $nativeUrl,
    'query' => $query,
    'message' => 'Mondrian/JPivot lokal terhubung; hasil native ' . $query . ' tersedia.',
]);
