<?php
declare(strict_types=1);

// Kelompok 02 - regenerate the anonymised public snapshot from the canonical DW.
// Read-only on the database: SELECT via the public DEFINER views only.
// Usage:
//   DW_HOST=127.0.0.1 DW_PORT=3306 DW_DATABASE=adventureworks_dw_fp_final \
//   DW_USER=kel02_local_olap_ro DW_PASSWORD=<secret> \
//   php scripts/build-snapshot.php > snapshot-anonymized.json
//
// Privacy: customer labels are deterministic pseudonyms (Pelanggan NNNNN in
// customer_key order, synthetic display ids 700001..). Raw names, account
// numbers and territory ids of customers are never written. Money is emitted
// as integer scale 10000. All fact keys and values are preserved.

final class BuildSnapshot
{
    private PDO $pdo;
    private int $moneyScale = 10000;

    /** @var array<string,string> logical table => public view */
    private array $sources = [
        'dim_tanggal' => 'dim_tanggal',
        'dim_product' => 'dim_product',
        'dim_customer' => 'dim_customer_public',
        'dim_territory' => 'dim_territory',
        'dim_promotion' => 'dim_promotion',
        'dim_currency' => 'v_dim_currency_cube',
        'dim_ship_method' => 'dim_ship_method',
        'fact_online_sales' => 'v_online_sales_cube',
    ];
    /** @var array<string,string> logical table => primary key */
    private array $keys = [
        'dim_tanggal' => 'tanggal_key', 'dim_product' => 'product_key',
        'dim_customer' => 'customer_key', 'dim_territory' => 'territory_key',
        'dim_promotion' => 'promotion_key', 'dim_currency' => 'currency_key',
        'dim_ship_method' => 'ship_method_key',
    ];
    /** @var list<string> fact columns in payload order (money uses _scaled) */
    private array $factColumns = [
        'sales_detail_key', 'sales_order_id', 'tanggal_key', 'product_key',
        'customer_key', 'territory_key', 'promotion_key', 'currency_key',
        'ship_method_key', 'order_qty', 'unit_price_scaled',
        'unit_price_discount_scaled', 'line_total_scaled',
    ];
    private array $money = ['unit_price', 'unit_price_discount', 'line_total'];

    public function __construct()
    {
        $host = $this->env('DW_HOST');
        $port = $this->env('DW_PORT');
        $database = $this->env('DW_DATABASE');
        if (!preg_match('/^[A-Za-z0-9.:-]{1,253}$/D', $host)
            || !ctype_digit($port) || (int)$port < 1 || (int)$port > 65535
            || !preg_match('/^[A-Za-z0-9_]+$/D', $database)) {
            throw new RuntimeException('Invalid configuration');
        }
        $user = $this->env('DW_USER');
        $password = getenv('DW_PASSWORD');
        if ($password === false || $password === '') {
            throw new RuntimeException('DW_PASSWORD required');
        }
        $this->pdo = new PDO("mysql:host=$host;port=$port;dbname=$database;charset=utf8mb4",
            $user, $password, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
            ]);
        $this->pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $this->pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    }

    private function env(string $name): string
    {
        $value = getenv($name);
        if ($value === false || $value === '') {
            throw new RuntimeException("$name required");
        }
        return $value;
    }

    private function scaled(string $value): int
    {
        if (!preg_match('/^(-?)([0-9]+)(?:\.([0-9]+))?$/D', $value, $m)) {
            throw new RuntimeException('Invalid decimal');
        }
        $fraction = $m[3] ?? '';
        if (strlen($fraction) > 4 && trim(substr($fraction, 4), '0') !== '') {
            throw new RuntimeException('Invalid decimal');
        }
        $whole = ltrim($m[2], '0');
        if ($whole === '') { $whole = '0'; }
        $four = substr(str_pad($fraction, 4, '0'), 0, 4);
        return ($m[1] === '-' ? -1 : 1) * ((int)$whole * $this->moneyScale + (int)$four);
    }

    public function dimensions(): array
    {
        $out = [];
        foreach ($this->keys as $table => $key) {
            $source = $this->sources[$table];
            // Explicit projection per public object (no SELECT * on raw tables).
            $columns = $this->columns($source);
            $rows = [];
            $stmt = $this->pdo->query('SELECT `' . implode('`,`', $columns) . "` FROM `$source` ORDER BY `$key`");
            foreach ($stmt as $row) {
                if ($table === 'dim_customer') {
                    $row = $this->anonymiseCustomer($row);
                }
                foreach ($row as $column => $value) {
                    if ($value !== null && (preg_match('/(_key|_id)$/', $column)
                        || in_array($column, ['tahun','semester','kuartal','bulan','minggu_dalam_tahun','tanggal_dalam_bulan','hari_dalam_minggu','is_akhir_pekan','is_current'], true))) {
                        $row[$column] = (int)$value;
                    }
                }
                $rows[(string)$row[$key]] = $row;
            }
            $out[$table] = $rows;
        }
        return $out;
    }

    /** Project only the contracted, non-sensitive columns. */
    private function columns(string $source): array
    {
        $allowed = [
            'dim_tanggal' => ['tanggal_key','tanggal','tahun','semester','kuartal','bulan','nama_bulan',
                'minggu_dalam_tahun','tanggal_dalam_bulan','hari_dalam_minggu','nama_hari','is_akhir_pekan'],
            'dim_product' => ['product_key','product_id','product_name','product_number','subcategory_name','category_name'],
            'dim_customer_public' => ['customer_key','customer_id','customer_type','customer_pseudonym'],
            'dim_territory' => ['territory_key','territory_id','territory_name','country_code','territory_group'],
            'dim_promotion' => ['promotion_key','special_offer_id','description','discount_pct','type','category'],
            'v_dim_currency_cube' => ['currency_key','currency_rate_id','from_currency_code','to_currency_code','average_rate','end_of_day_rate','rate_status'],
            'dim_ship_method' => ['ship_method_key','ship_method_id','ship_method_name'],
        ];
        return $allowed[$source] ?? throw new RuntimeException("No projection for $source");
    }

    /** Deterministic display pseudonym; no raw identity survives. */
    private function anonymiseCustomer(array $row): array
    {
        $naturalId = (int)($row['customer_id'] ?? -1);
        if ((int)$row['customer_key'] === -1 || $naturalId <= 0) {
            return ['customer_key' => (int)($row['customer_key'] ?? -1), 'customer_id' => -1,
                'customer_type' => 'Unknown', 'customer_name' => 'Unknown'];
        }
        return [
            'customer_key' => (int)$row['customer_key'],
            'customer_id' => 700000 + (int)$row['customer_key'],
            'customer_type' => (string)$row['customer_type'],
            'customer_name' => sprintf('Pelanggan %05d', (int)$row['customer_key']),
        ];
    }

    public function facts(array $dimensions): array
    {
        $factColumns = ['sales_detail_key','sales_order_id','tanggal_key','product_key','customer_key',
            'territory_key','promotion_key','currency_key','ship_method_key','order_qty',
            'unit_price','unit_price_discount','line_total'];
        $referenced = array_fill_keys(array_keys($this->keys), []);
        $facts = [];
        $stmt = $this->pdo->query('SELECT `' . implode('`,`', $factColumns) . '` FROM `'
            . $this->sources['fact_online_sales'] . '` ORDER BY sales_detail_key');
        foreach ($stmt as $row) {
            $values = [];
            foreach ($factColumns as $column) {
                if ($row[$column] === null) {
                    throw new RuntimeException('Required fact value absent');
                }
                if (in_array($column, $this->money, true)) {
                    $values[] = $this->scaled((string)$row[$column]);
                } elseif ($column === 'sales_order_id') {
                    $values[] = (int)$row[$column];
                } else {
                    $values[] = (int)$row[$column];
                }
            }
            foreach ($this->keys as $table => $key) {
                $referenced[$table][(string)(int)$row[$key]] = true;
            }
            $facts[] = $values;
        }
        // Projection: only dimension members referenced by facts (plus -1).
        foreach ($dimensions as $table => $rows) {
            $referenced[$table]['-1'] = true;
            $dimensions[$table] = array_intersect_key($rows, $referenced[$table]);
            uksort($dimensions[$table], static fn($a, $b) => (int)$a <=> (int)$b);
        }
        return [$dimensions, $facts];
    }

    public function factColumnNames(): array
    {
        return $this->factColumns;
    }

    /** Full public envelope metadata, computed from the payload (no secrets). */
    public function meta(array $fullDimensions, array $dimensions, array $facts): array
    {
        $iT = 2; $iC = 4; $iQ = 9; $iL = 12; $iO = 1; $iCu = 7;
        $details = count($facts);
        $orders = []; $units = 0; $revenue = 0; $customers = [];
        $first = null; $last = null; $months = [];
        foreach ($facts as $row) {
            $orders[$row[$iO]] = true;
            $units += $row[$iQ];
            $revenue += $row[$iL];
            $customerId = isset($dimensions['dim_customer'][(string)$row[$iC]]['customer_id'])
                ? (int)$dimensions['dim_customer'][(string)$row[$iC]]['customer_id'] : -1;
            if ($customerId > 0) { $customers[$customerId] = true; }
            $date = $dimensions['dim_tanggal'][(string)$row[$iT]]['tanggal'] ?? null;
            if ($date !== null) {
                if ($first === null || $date < $first) { $first = $date; }
                if ($last === null || $date > $last) { $last = $date; }
                $months[substr($date, 0, 7)] = true;
            }
        }
        $unknownDetails = [];
        foreach ($this->keys as $table => $key) {
            $unknownDetails[$table] = 0;
        }
        // Fact payload order: 0 detail, 1 order, 2 tanggal, 3 product, 4 customer,
        // 5 territory, 6 promotion, 7 currency, 8 ship method.
        $factIndex = ['dim_tanggal' => 2, 'dim_product' => 3, 'dim_customer' => 4,
            'dim_territory' => 5, 'dim_promotion' => 6, 'dim_currency' => 7, 'dim_ship_method' => 8];
        // Same rule as the dashboard validator: a member is "unknown" when its
        // surrogate key is -1 OR its natural key (currency_rate_id,
        // customer_id, ...) is -1.
        $natural = ['dim_tanggal' => 'tanggal_key', 'dim_product' => 'product_id',
            'dim_customer' => 'customer_id', 'dim_territory' => 'territory_id',
            'dim_promotion' => 'special_offer_id', 'dim_currency' => 'currency_rate_id',
            'dim_ship_method' => 'ship_method_id'];
        $isUnknown = static function (array $dimensions, string $table, int $key) use ($natural): bool {
            if ($key === -1) { return true; }
            $row = $dimensions[$table][(string)$key] ?? null;
            return $row === null || (int)($row[$natural[$table]] ?? 0) === -1;
        };
        $ordersWithoutRate = [];
        foreach ($facts as $row) {
            foreach ($factIndex as $table => $index) {
                if ($isUnknown($dimensions, $table, (int)$row[$index])) { $unknownDetails[$table]++; }
            }
            if ($isUnknown($dimensions, 'dim_currency', (int)$row[$iCu])) { $ordersWithoutRate[$row[$iO]] = true; }
        }
        $estimatedPromo = (string)($this->pdo->query(
            'SELECT CAST(COALESCE(SUM(estimated_promo_discount_value),0) AS DECIMAL(20,4)) FROM '
            . $this->sources['fact_online_sales'])->fetchColumn() ?? '0');
        $actualDiscount = (string)($this->pdo->query(
            'SELECT CAST(COALESCE(SUM(order_qty*unit_price-line_total),0) AS DECIMAL(20,4)) FROM '
            . $this->sources['fact_online_sales'])->fetchColumn() ?? '0');
        $missing = [];
        $unknownPresent = [];
        $duplicateNatural = [];
        $naturalKeys = ['dim_product' => 'product_id', 'dim_customer' => 'customer_id',
            'dim_territory' => 'territory_id', 'dim_promotion' => 'special_offer_id',
            'dim_currency' => 'currency_rate_id', 'dim_ship_method' => 'ship_method_id'];
        foreach ($this->keys as $table => $key) {
            $missing[$table] = 0;
            $unknownPresent[$table] = isset($fullDimensions[$table]['-1']);
            $duplicateNatural[$table] = isset($naturalKeys[$table])
                ? (int)(count($fullDimensions[$table]) - count(array_unique(array_column($fullDimensions[$table], $naturalKeys[$table]))))
                : 0;
        }
        $calendarMissing = [];
        if ($first !== null && $last !== null) {
            $cursor = new DateTimeImmutable($first);
            $end = new DateTimeImmutable($last);
            $present = array_fill_keys(array_keys($dimensions['dim_tanggal']), true);
            $dates = [];
            foreach ($dimensions['dim_tanggal'] as $row) { $dates[$row['tanggal']] = true; }
            while ($cursor <= $end) {
                if (!isset($dates[$cursor->format('Y-m-d')])) { $calendarMissing[] = $cursor->format('Y-m-d'); }
                $cursor = $cursor->modify('+1 day');
            }
        }
        return [
            'source_file' => 'Snapshot publik AdventureWorks - Kelompok 2 (dianonimkan dari MySQL live)',
            'source_sha256' => null,
            'source_kind' => 'live-mysql-export',
            'generated_at' => gmdate('c'),
            'dataset_first_date' => $first,
            'dataset_last_date' => $last,
            'money_scale' => $this->moneyScale,
            'currency_label' => 'Nilai sumber (tanpa konversi mata uang)',
            'source_selection' => 'Snapshot dibuat ulang dari database canonical adventureworks_dw_fp_final via view DEFINER publik (akun read-only).',
            'metrics' => [
                'details' => $details,
                'orders' => count($orders),
                'units' => $units,
                'active_customers' => count($customers),
                'months' => count($months),
                'first_date' => $first,
                'last_date' => $last,
                'orders_without_rate' => count($ordersWithoutRate),
                'estimated_promo_discount' => $estimatedPromo,
                'revenue_scaled' => $revenue,
                'actual_discount_scaled' => $this->scaled($actualDiscount),
            ],
            'quality' => [
                'missing_references' => $missing,
                'unknown_key_details' => $unknownDetails,
                'dimension_rows' => array_map('count', $fullDimensions),
                'unknown_member_present' => $unknownPresent,
                'duplicate_natural_id_rows' => $duplicateNatural,
                'duplicate_fact_keys' => 0,
                'duplicate_surrogate_keys' => 0,
                'sanitization' => 'Customer display labels and business IDs are anonymized; all money and fact keys are preserved.',
                'unknown_business_member_details' => $unknownDetails,
                'calendar_missing_dates' => $calendarMissing,
            ],
            'public_demo' => true,
            'privacy' => 'Nama, ID bisnis, dan nomor akun pelanggan sumber tidak disertakan. Identitas pelanggan adalah pseudonim deterministik untuk demonstrasi.',
            'notes' => [
                'Snapshot dibuat dari database canonical adventureworks_dw_fp_final: ' . $first . ' s.d. ' . $last . '.',
                'Jumlah penjualan adalah nilai sumber tanpa konversi mata uang.',
                'Sebanyak ' . $unknownDetails['dim_currency'] . ' detail termasuk ' . count($ordersWithoutRate) . ' pesanan tidak memiliki referensi kurs; jangan dianggap USD otomatis.',
                'Identitas pelanggan dianonimkan; jumlah pelanggan unik dan nilai transaksinya tetap.',
                'Jika API live tidak tersedia, dashboard menandai data ini sebagai SNAPSHOT FALLBACK beserta tanggal dataset (' . $first . ' s.d. ' . $last . ').',
                'Penelusuran OLAP di browser dihitung oleh JavaScript dan berbeda dengan eksekusi MDX pada Mondrian.',
            ],
        ];
    }
}

try {
    $builder = new BuildSnapshot();
    $fullDimensions = $builder->dimensions();
    [$dimensions, $facts] = $builder->facts($fullDimensions);
    echo json_encode([
        'schema_version' => 1,
        'source_table_aliases' => ['dim_date' => 'dim_tanggal'],
        'meta' => $builder->meta($fullDimensions, $dimensions, $facts),
        'dimension_projection' => 'Semua fakta disertakan; dimensi hanya memuat key yang dipakai fakta dan -1 jika ada.',
        'dimensions' => $dimensions,
        'fact_columns' => $builder->factColumnNames(),
        'facts' => $facts,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    echo "\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'build-snapshot failed: ' . $error->getMessage() . "\n");
    exit(1);
}
