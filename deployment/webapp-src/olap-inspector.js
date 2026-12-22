/* Kelompok 02 — Panel Uji MDX, SQL Pembanding, Rekonsiliasi & Spesifikasi Cube
 * Dipasang di bawah tabel pivot JPivot native (view.jsp) tanpa mengganggu form/sesi WCF.
 * Seluruh query MDX, SQL pembanding, dan angka rekonsiliasi berasal dari artefak resmi
 * adventureworks_dw_fp_final & adventureworks_online_sales.xml (READ-ONLY, non-PII).
 */
(function () {
  'use strict';

  var QUERIES = [
    {
      key: 'mondrian',
      pill: 'Ringkasan',
      title: 'Query Ringkasan — Analisis Umum (Waktu × Produk)',
      pbAnchor: '/analysis#ringkasan',
      pbLabel: 'Buka Ringkasan Analysis',
      cube: 'OnlineSalesCube',
      dims: '[Waktu].[Tahun] × [Produk].[Kategori]',
      measures: 'Sales Amount, Order Quantity, Distinct Orders, Active Customers, Total Rows, Average Order Value, Average Unit Price',
      sourceFile: 'WEB-INF/queries/mondrian.jsp',
      note: 'Menampilkan total keseluruhan (Semua Tanggal × Semua Produk) sekaligus rincian tahun 2011–2014 dan kategori Bikes, Accessories, Clothing. Klik + / − pada baris untuk drill-down hingga Kuartal/Bulan atau Subkategori/Produk.',
      mdx:
        'SELECT\n' +
        '  NON EMPTY {\n' +
        '    [Measures].[Sales Amount],\n' +
        '    [Measures].[Order Quantity],\n' +
        '    [Measures].[Distinct Orders],\n' +
        '    [Measures].[Active Customers],\n' +
        '    [Measures].[Total Rows],\n' +
        '    [Measures].[Average Order Value],\n' +
        '    [Measures].[Average Unit Price]\n' +
        '  } ON COLUMNS,\n' +
        '  NON EMPTY CrossJoin(\n' +
        '    Union({[Waktu].[Semua Waktu]}, [Waktu].[Tahun].Members),\n' +
        '    Union({[Produk].[Semua Produk]}, [Produk].[Kategori].Members)\n' +
        '  ) ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- SQL Pembanding Ringkasan - 4 tingkat agregasi yang sama dengan MDX\n' +
        '-- (grand total, tahun, kategori, tahun x kategori) - READ-ONLY\n' +
        '-- Target eksekusi: adventureworks_dw_fp_final (nama fisik server; label publik: adventureworks_dw)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT tingkat, tahun, category_name,\n' +
        '       ROUND(sales_amount, 2) AS sales_amount,\n' +
        '       order_quantity, distinct_orders, active_customers, total_rows,\n' +
        '       ROUND(sales_amount / NULLIF(distinct_orders, 0), 2) AS average_order_value,\n' +
        '       ROUND(sales_amount / NULLIF(order_quantity, 0), 2) AS average_unit_price\n' +
        'FROM (\n' +
        '  SELECT 1 AS urutan, \'Grand total\' AS tingkat, NULL AS tahun, NULL AS category_name,\n' +
        '         SUM(f.line_total) AS sales_amount, SUM(f.order_qty) AS order_quantity,\n' +
        '         COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n' +
        '         COUNT(DISTINCT f.customer_key) AS active_customers,\n' +
        '         COUNT(*) AS total_rows\n' +
        '  FROM fact_online_sales f\n' +
        '  UNION ALL\n' +
        '  SELECT 2, CONCAT(\'Tahun \', d.tahun), CAST(d.tahun AS CHAR), NULL,\n' +
        '         SUM(f.line_total), SUM(f.order_qty),\n' +
        '         COUNT(DISTINCT f.sales_order_id), COUNT(DISTINCT f.customer_key), COUNT(*)\n' +
        '  FROM fact_online_sales f JOIN dim_date d ON d.tanggal_key = f.tanggal_key\n' +
        '  GROUP BY d.tahun\n' +
        '  UNION ALL\n' +
        '  SELECT 3, CONCAT(\'Kategori \', p.category_name), NULL, p.category_name,\n' +
        '         SUM(f.line_total), SUM(f.order_qty),\n' +
        '         COUNT(DISTINCT f.sales_order_id), COUNT(DISTINCT f.customer_key), COUNT(*)\n' +
        '  FROM fact_online_sales f JOIN dim_product p ON p.product_key = f.product_key\n' +
        '  GROUP BY p.category_name\n' +
        '  UNION ALL\n' +
        '  SELECT 4, CONCAT(d.tahun, \' x \', p.category_name), CAST(d.tahun AS CHAR), p.category_name,\n' +
        '         SUM(f.line_total), SUM(f.order_qty),\n' +
        '         COUNT(DISTINCT f.sales_order_id), COUNT(DISTINCT f.customer_key), COUNT(*)\n' +
        '  FROM fact_online_sales f\n' +
        '  JOIN dim_date d ON d.tanggal_key = f.tanggal_key\n' +
        '  JOIN dim_product p ON p.product_key = f.product_key\n' +
        '  GROUP BY d.tahun, p.category_name\n' +
        ') q\n' +
        'ORDER BY urutan, tahun, category_name;\n',
      reconTingkat: [
        ['Grand total (Semua Waktu x Semua Produk)', '29,358,677.22', '29,358,677.22', '0.00'],
        ['Tahun 2011 (parsial)', '3,863,120.21', '3,863,120.21', '0.00'],
        ['Tahun 2012 (penuh)', '6,390,599.95', '6,390,599.95', '0.00'],
        ['Tahun 2013 (penuh)', '10,732,127.33', '10,732,127.33', '0.00'],
        ['Tahun 2014 (parsial)', '8,372,829.73', '8,372,829.73', '0.00'],
        ['Kategori Accessories', '700,759.96', '700,759.96', '0.00'],
        ['Kategori Bikes', '28,318,144.65', '28,318,144.65', '0.00'],
        ['Kategori Clothing', '339,772.61', '339,772.61', '0.00'],
        ['2011 x Bikes', '3,863,120.21', '3,863,120.21', '0.00'],
        ['2012 x Bikes', '6,390,599.95', '6,390,599.95', '0.00'],
        ['2013 x Accessories', '352,909.43', '352,909.43', '0.00'],
        ['2013 x Bikes', '10,210,873.92', '10,210,873.92', '0.00'],
        ['2013 x Clothing', '168,343.98', '168,343.98', '0.00'],
        ['2014 x Accessories', '347,850.53', '347,850.53', '0.00'],
        ['2014 x Bikes', '7,853,550.57', '7,853,550.57', '0.00'],
        ['2014 x Clothing', '171,428.63', '171,428.63', '0.00']
      ],
      recon: [
        ['Semua Tanggal × Semua Produk — Sales Amount', '29,358,677.22', '29,358,677.22', '0.00'],
        ['Semua Tanggal × Semua Produk — Order Quantity / Total Rows', '60,398', '60,398', '0'],
        ['Semua Tanggal × Semua Produk — Distinct Orders', '27,659', '27,659', '0'],
        ['Semua Tanggal × Semua Produk — Active Customers', '18,484', '18,484', '0'],
        ['Average Order Value (AOV)', '1,061.45', '1,061.45', '0.00'],
        ['Average Unit Price (Revenue/Unit)', '486.09', '486.09', '0.00']
      ]
    },
    {
      key: 'kel02-00_query',
      pill: 'Q0 Baseline',
      title: 'Q0 Baseline — KPI Ringkasan Keseluruhan DW',
      pbAnchor: '/analysis#ringkasan',
      pbLabel: 'Buka KPI Ringkasan',
      cube: 'OnlineSalesCube',
      dims: 'Agregat keseluruhan tanpa slicer (2011–2014)',
      measures: 'Sales Amount, Distinct Orders, Active Customers, Order Quantity, Estimated Promo Discount, Orders Without CurrencyRate',
      sourceFile: 'WEB-INF/queries/kel02-00_query.jsp · olap/mdx/00_query.mdx',
      note: 'Q0 adalah query baseline KPI (bukan PB-01..PB-07) untuk memastikan seluruh metrik utama OLAP identik dengan tabel fakta fact_online_sales dan dimensi aktual.',
      mdx:
        'SELECT {\n' +
        '  [Measures].[Sales Amount],\n' +
        '  [Measures].[Distinct Orders],\n' +
        '  [Measures].[Active Customers],\n' +
        '  [Measures].[Order Quantity],\n' +
        '  [Measures].[Estimated Promo Discount],\n' +
        '  [Measures].[Orders Without CurrencyRate]\n' +
        '} ON COLUMNS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- Q0 Baseline Keseluruhan - READ-ONLY - target: adventureworks_dw_fp_final (label publik: adventureworks_dw)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT ROUND(SUM(f.line_total), 2) AS sales_amount,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n' +
        '       COUNT(DISTINCT CASE WHEN c.customer_id = -1 THEN NULL ELSE c.customer_id END) AS active_customers,\n' +
        '       SUM(f.order_qty) AS order_quantity,\n' +
        '       ROUND(SUM(f.line_total * p.discount_pct), 2) AS estimated_promo_discount,\n' +
        '       COUNT(DISTINCT CASE WHEN r.rate_status = \'Tanpa referensi kurs\' THEN f.sales_order_id END) AS orders_without_currencyrate\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_customer_public c ON c.customer_key = f.customer_key\n' +
        'JOIN dim_promotion p ON p.promotion_key = f.promotion_key\n' +
        'JOIN v_dim_currency_cube r ON r.currency_key = f.currency_key;\n',
      recon: [
        ['Sales Amount (satuan sumber)', '29,358,677.22', '29,358,677.22', '0.00'],
        ['Distinct Orders (non-aditif)', '27,659', '27,659', '0'],
        ['Active Customers (unik)', '18,484', '18,484', '0'],
        ['Order Quantity (unit terjual)', '60,398', '60,398', '0'],
        ['Estimated Promo Discount (tarif katalog)', '48,530.24', '48,530.24', '0.00'],
        ['Orders Without CurrencyRate (key -1)', '14,860', '14,860', '0']
      ]
    },
    {
      key: 'kel02-01_query',
      pill: '1. Waktu (PB-01)',
      title: 'PB-01 (Q1) — Perkembangan Nilai Transaksi Online per Bulan',
      pbAnchor: '/analysis#pb-01',
      pbLabel: 'Buka Analisis PB-01',
      cube: 'OnlineSalesCube',
      dims: '[Waktu] (Tahun › Semester › Kuartal › Bulan › Tanggal)',
      measures: 'Sales Amount (plus Order Quantity & Distinct Orders di SQL pembanding)',
      sourceFile: 'WEB-INF/queries/kel02-01_query.jsp · olap/sql/pembanding/pb-01.sql.txt',
      note: 'Tahun 2011 (Mei–Des, 8 bln) dan 2014 (Jan–Jun, 6 bln) bersifat parsial. Urutan bulan memakai ordinalColumn="bulan" agar kronologis.',
      mdx:
        'SELECT {[Measures].[Sales Amount]} ON COLUMNS,\n' +
        '  NON EMPTY [Waktu].[Bulan].Members ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-01: Perkembangan nilai transaksi online per bulan (READ-ONLY)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT d.tahun, d.kuartal, d.bulan, d.nama_bulan,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount,\n' +
        '       SUM(f.order_qty) AS units,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_date d ON d.tanggal_key = f.tanggal_key\n' +
        'GROUP BY d.tahun, d.kuartal, d.bulan, d.nama_bulan\n' +
        'ORDER BY d.tahun, d.bulan;\n',
      recon: [
        ['Tahun 2011 (parsial 8 bln) — Sales / Orders', '3,863,120.21 / 1,201', '3,863,120.21 / 1,201', '0.00'],
        ['Tahun 2012 (penuh 12 bln) — Sales / Orders', '6,390,599.95 / 2,743', '6,390,599.95 / 2,743', '0.00'],
        ['Tahun 2013 (penuh 12 bln) — Sales / Orders', '10,732,127.33 / 12,584', '10,732,127.33 / 12,584', '0.00'],
        ['Tahun 2014 (parsial 6 bln) — Sales / Orders', '8,372,829.73 / 11,131', '8,372,829.73 / 11,131', '0.00']
      ]
    },
    {
      key: 'kel02-02_query',
      pill: '2. Produk (PB-02)',
      title: 'PB-02 (Q2) — Produk & Kategori Kontributor Nilai Terbesar',
      pbAnchor: '/analysis#pb-02',
      pbLabel: 'Buka Analisis PB-02',
      cube: 'OnlineSalesCube',
      dims: '[Produk] (Kategori › Subkategori › Produk · TopCount 10)',
      measures: 'Sales Amount, Order Quantity',
      sourceFile: 'WEB-INF/queries/kel02-02_query.jsp · olap/sql/pembanding/pb-02.sql.txt',
      note: 'Agregasi lintas SCD Type 2 memakai natural key product_id. Bikes menyumbang 96,5% omset; Accessories memimpin jumlah unit (36.092 unit).',
      mdx:
        'SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity]} ON COLUMNS,\n' +
        '  NON EMPTY TopCount([Produk].[Produk].Members, 10, [Measures].[Sales Amount]) ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-02: Kontribusi nilai per kategori, subkategori dan produk (READ-ONLY)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT p.category_name, p.subcategory_name, p.product_id,\n' +
        '       MIN(p.product_name) AS product_name,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount,\n' +
        '       SUM(f.order_qty) AS units,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_product p ON p.product_key = f.product_key\n' +
        'GROUP BY p.category_name, p.subcategory_name, p.product_id\n' +
        'ORDER BY SUM(f.line_total) DESC, p.product_id;\n',
      recon: [
        ['Kategori Bikes — Sales / Unit', '28,318,144.65 / 15,205', '28,318,144.65 / 15,205', '0.00'],
        ['Kategori Accessories — Sales / Unit', '700,759.96 / 36,092', '700,759.96 / 36,092', '0.00'],
        ['Kategori Clothing — Sales / Unit', '339,772.61 / 9,101', '339,772.61 / 9,101', '0.00'],
        ['Top #1: Mountain-200 Black, 46 (ID 784)', '1,373,469.55 / 620', '1,373,469.55 / 620', '0.00'],
        ['Top #2: Mountain-200 Black, 42 (ID 783)', '1,363,142.09 / 614', '1,363,142.09 / 614', '0.00'],
        ['Top #3: Mountain-200 Silver, 38 (ID 779)', '1,339,462.79 / 596', '1,339,462.79 / 596', '0.00'],
        ['Subtotal kategori Bikes / Accessories / Clothing', '28,318,144.65 / 700,759.96 / 339,772.61', '28,318,144.65 / 700,759.96 / 339,772.61', '0.00']
      ]
    },
    {
      key: 'kel02-03_query',
      pill: '3. Pelanggan (PB-03)',
      title: 'PB-03 (Q4) — Top 10 Pelanggan Anonim Nilai Transaksi Terbesar',
      pbAnchor: '/analysis#pb-03',
      pbLabel: 'Buka Analisis PB-03',
      cube: 'OnlineSalesCube',
      dims: '[Pelanggan] (Tipe Pelanggan › Pelanggan anonim via dim_customer_public)',
      measures: 'Sales Amount, Distinct Orders',
      sourceFile: 'WEB-INF/queries/kel02-03_query.jsp · olap/sql/pembanding/pb-03.sql.txt',
      note: 'Demi privasi PII, dimensi pelanggan memakai view publik dim_customer_public (pseudonim "Pelanggan XXXXX"), tanpa nama asli atau nomor rekening.',
      mdx:
        'SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS,\n' +
        '  NON EMPTY TopCount([Pelanggan].[Pelanggan].Members, 10, [Measures].[Sales Amount]) ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-03: Pelanggan anonim dengan nilai transaksi terbesar (READ-ONLY, non-PII)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT cp.customer_pseudonym,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount,\n' +
        '       ROUND(SUM(f.line_total) / NULLIF(COUNT(DISTINCT f.sales_order_id), 0), 4) AS average_order_value\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_customer_public cp ON cp.customer_key = f.customer_key\n' +
        'WHERE cp.customer_id <> -1\n' +
        'GROUP BY cp.customer_key, cp.customer_pseudonym\n' +
        'ORDER BY SUM(f.line_total) DESC\n' +
        'LIMIT 10;\n',
      recon: [
        ['Total Pelanggan Aktif Unik', '18,484', '18,484', '0'],
        ['Top #1: Pelanggan 01302 — Sales / Orders', '13,295.38 / 5', '13,295.38 / 5', '0.00'],
        ['Top #2: Pelanggan 01133 — Sales / Orders', '13,294.27 / 5', '13,294.27 / 5', '0.00'],
        ['Top #3: Pelanggan 01309 — Sales / Orders', '13,269.27 / 5', '13,269.27 / 5', '0.00']
      ]
    },
    {
      key: 'kel02-04_query',
      pill: '4. Wilayah (PB-04)',
      title: 'PB-04 (Q3) — Wilayah Penjualan Kontributor Tertinggi',
      pbAnchor: '/analysis#pb-04',
      pbLabel: 'Buka Analisis PB-04',
      cube: 'OnlineSalesCube',
      dims: '[Wilayah] (Grup Wilayah › Negara › Wilayah)',
      measures: 'Sales Amount (plus Distinct Orders di SQL pembanding)',
      sourceFile: 'WEB-INF/queries/kel02-04_query.jsp · olap/sql/pembanding/pb-04.sql.txt',
      note: 'Australia memimpin di level wilayah tunggal (30,9% / 9.061.000,58), sedangkan North America memimpin di level grup regional (38,7% / 11.367.634,37).',
      mdx:
        'SELECT {[Measures].[Sales Amount]} ON COLUMNS,\n' +
        '  NON EMPTY [Wilayah].[Wilayah].Members ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-04: Kontribusi per wilayah penjualan & grup regional (READ-ONLY)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT t.territory_group, t.country_code, t.territory_id, t.territory_name,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_territory t ON t.territory_key = f.territory_key\n' +
        'GROUP BY t.territory_group, t.country_code, t.territory_id, t.territory_name\n' +
        'ORDER BY SUM(f.line_total) DESC, t.territory_id;\n',
      recon: [
        ['Wilayah #1: Australia (Pacific) — Sales / Orders', '9,061,000.58 / 6,718', '9,061,000.58 / 6,718', '0.00'],
        ['Wilayah #2: Southwest (North America) — Sales / Orders', '5,718,150.81 / 5,473', '5,718,150.81 / 5,473', '0.00'],
        ['Wilayah #3: Northwest (North America) — Sales / Orders', '3,649,866.55 / 4,058', '3,649,866.55 / 4,058', '0.00'],
        ['Grup North America / Pacific / Europe', '11,367,634.37 / 9,061,000.58 / 8,930,042.26', '11,367,634.37 / 9,061,000.58 / 8,930,042.26', '0.00']
      ]
    },
    {
      key: 'kel02-05_query',
      pill: '5. Promosi (PB-05)',
      title: 'PB-05 (Q5) — Kontribusi Promosi & Pemisahan Diskon Aktual vs Estimasi',
      pbAnchor: '/analysis#pb-05',
      pbLabel: 'Buka Analisis PB-05',
      cube: 'OnlineSalesCube',
      dims: '[Promosi] (Kategori Promosi › Tipe Promosi › Penawaran)',
      measures: 'Sales Amount, Distinct Orders, Estimated Promo Discount',
      sourceFile: 'WEB-INF/queries/kel02-05_query.jsp · olap/sql/pembanding/pb-05.sql.txt',
      note: 'Diskon tarif transaksi aktual (unit_price_discount) pada fakta online adalah 0,00. Angka 48.530,24 adalah estimasi referensi katalog (line_total × discount_pct) yang dipisahkan secara tegas.',
      mdx:
        'SELECT {\n' +
        '  [Measures].[Sales Amount],\n' +
        '  [Measures].[Distinct Orders],\n' +
        '  [Measures].[Estimated Promo Discount]\n' +
        '} ON COLUMNS,\n' +
        '  NON EMPTY [Promosi].[Penawaran].Members ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-05: Kontribusi promosi - diskon aktual & estimasi dipisah (READ-ONLY)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT p.category, p.type, p.special_offer_id, p.description,\n' +
        '       COUNT(*) AS details,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount,\n' +
        '       SUM(f.order_qty) AS units,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n' +
        '       ROUND(SUM(f.order_qty * f.unit_price * f.unit_price_discount), 4) AS discount_from_transaction_rate,\n' +
        '       ROUND(SUM(f.line_total * p.discount_pct), 4) AS estimated_promo_discount\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_promotion p ON p.promotion_key = f.promotion_key\n' +
        'GROUP BY p.category, p.type, p.special_offer_id, p.description\n' +
        'ORDER BY SUM(f.line_total) DESC, p.special_offer_id;\n',
      recon: [
        ['No Discount — Sales / Orders', '27,307,607.08 / 27,119', '27,307,607.08 / 27,119', '0.00'],
        ['Volume Discount 11 to 14 — Sales / Est. Diskon', '2,005,230.23 / 40,104.60', '2,005,230.23 / 40,104.60', '0.00'],
        ['Touring-1000 Promotion — Sales / Est. Diskon', '30,992.91 / 6,198.58', '30,992.91 / 6,198.58', '0.00'],
        ['Touring-3000 Promotion — Sales / Est. Diskon', '14,847.00 / 2,227.05', '14,847.00 / 2,227.05', '0.00'],
        ['Diskon Tarif Transaksi Aktual vs Estimasi Katalog', '0.00 vs 48,530.24', '0.00 vs 48,530.24', '0.00'],
        ['Subtotal Reseller (semua penawaran) — Sales', '2,051,070.14', '2,051,070.14', '0.00']
      ]
    },
    {
      key: 'kel02-06_query',
      pill: '6. Kurs (PB-06)',
      title: 'PB-06 (Q7 / Q7b) — Distribusi Mata Uang & Kelengkapan Referensi Kurs',
      pbAnchor: '/analysis#pb-06',
      pbLabel: 'Buka Analisis PB-06',
      cube: 'OnlineSalesCube',
      dims: '[Mata Uang] (Mata Uang Asal › Mata Uang Tujuan › ID Kurs · properti Status Kurs)',
      measures: 'Distinct Orders, Sales Amount',
      sourceFile: 'WEB-INF/queries/kel02-06_query.jsp · olap/sql/pembanding/pb-06.sql.txt',
      note: '14.860 pesanan (53,7%) tidak memiliki CurrencyRateID (key -1). Dipisahkan tegas agar tidak diasumsikan otomatis sebagai USD; 0 pesanan berkonflik status.',
      mdx:
        'SELECT {[Measures].[Distinct Orders], [Measures].[Sales Amount]} ON COLUMNS,\n' +
        '  NON EMPTY [Mata Uang].[ID Kurs].Members PROPERTIES [Mata Uang].[ID Kurs].[Status Kurs] ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-06: Distribusi mata uang tujuan & kelengkapan referensi kurs (READ-ONLY)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT c.rate_status, c.to_currency_code,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n' +
        '       COUNT(*) AS details,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount\n' +
        'FROM fact_online_sales f\n' +
        'JOIN v_dim_currency_cube c ON c.currency_key = f.currency_key\n' +
        'GROUP BY c.rate_status, c.to_currency_code\n' +
        'ORDER BY c.rate_status, SUM(f.line_total) DESC;\n',
      recon: [
        ['Memiliki referensi kurs — Orders / Sales', '12,799 / 14,665,211.90', '12,799 / 14,665,211.90', '0.00'],
        ['Tanpa referensi kurs (key -1) — Orders / Sales', '14,860 / 14,693,465.32', '14,860 / 14,693,465.32', '0.00'],
        ['Konflik status referensi per sales_order_id', '0 pesanan', '0 pesanan', '0']
      ]
    },
    {
      key: 'kel02-07_query',
      pill: '7. Kirim (PB-07)',
      title: 'PB-07 (Q6) — Distribusi Metode Pengiriman Online',
      pbAnchor: '/analysis#pb-07',
      pbLabel: 'Buka Analisis PB-07',
      cube: 'OnlineSalesCube',
      dims: '[Metode Kirim] (Metode Pengiriman)',
      measures: 'Distinct Orders, Sales Amount',
      sourceFile: 'WEB-INF/queries/kel02-07_query.jsp · olap/sql/pembanding/pb-07.sql.txt',
      note: '100% transaksi kanal penjualan online tercatat menggunakan metode tunggal XRQ - TRUCK GROUND (metode katalog lain hanya muncul di kanal offline/reseller).',
      mdx:
        'SELECT {[Measures].[Distinct Orders], [Measures].[Sales Amount]} ON COLUMNS,\n' +
        '  NON EMPTY [Metode Kirim].[Metode Pengiriman].Members ON ROWS\n' +
        'FROM [OnlineSalesCube]',
      sql:
        '-- PB-07: Frekuensi penggunaan metode pengiriman (READ-ONLY)\n' +
        'USE adventureworks_dw_fp_final;\n' +
        'SELECT s.ship_method_id, s.ship_method_name,\n' +
        '       COUNT(DISTINCT f.sales_order_id) AS distinct_orders,\n' +
        '       COUNT(*) AS details,\n' +
        '       SUM(f.order_qty) AS units,\n' +
        '       ROUND(SUM(f.line_total), 4) AS sales_amount\n' +
        'FROM fact_online_sales f\n' +
        'JOIN dim_ship_method s ON s.ship_method_key = f.ship_method_key\n' +
        'GROUP BY s.ship_method_id, s.ship_method_name\n' +
        'ORDER BY COUNT(DISTINCT f.sales_order_id) DESC, s.ship_method_id;\n',
      recon: [
        ['XRQ - TRUCK GROUND — Distinct Orders', '27,659 (100%)', '27,659 (100%)', '0'],
        ['XRQ - TRUCK GROUND — Detail Baris', '60,398', '60,398', '0'],
        ['XRQ - TRUCK GROUND — Sales Amount', '29,358,677.22', '29,358,677.22', '0.00']
      ]
    }
  ];

  var OPS_TESTS = [
    {
      badge: 'DRILL-DOWN',
      title: 'Bedah Tahun → Kuartal → Bulan',
      step: 'Klik ikon + pada baris 2013 di tabel pivot di atas untuk membuka Kuartal 1–4 lalu bulan Januari–Desember.',
      expect: 'Total 2013 tetap 10,732,127.33 (28,959 unit · 12,584 pesanan).',
      href: 'view.jsp?query=mondrian'
    },
    {
      badge: 'ROLL-UP',
      title: 'Ringkas Kembali ke Level Atas',
      step: 'Klik ikon − pada baris Semua Tanggal atau 2013 untuk menggulung rincian kembali ke total keseluruhan.',
      expect: 'Total keseluruhan kembali ke 29,358,677.22.',
      href: 'view.jsp?query=mondrian'
    },
    {
      badge: 'SLICE',
      title: 'Filter Tahun 2013 via Cube Navigator',
      step: 'Klik ikon 1 (Cube Navigator) → Waktu (Tahun) → pilih hanya 2013 → OK untuk menyaring seluruh tabel ke tahun 2013.',
      expect: 'Sales Amount = 10,732,127.33 · Distinct Orders = 12,584.',
      href: 'view.jsp?query=mondrian'
    },
    {
      badge: 'DICE',
      title: 'Irisan Multi-Dimensi (Bikes × Australia)',
      step: 'Di Cube Navigator, pindahkan Wilayah (Grup Wilayah > Negara > Wilayah) ke baris/filter lalu pilih Bikes dan Australia.',
      expect: 'Sales Bikes di Australia = 8,852,050.00 (4,472 pesanan unik).',
      href: 'view.jsp?query=kel02-04_query'
    },
    {
      badge: 'PIVOT / SWAP',
      title: 'Tukar Baris & Kolom + Grafik Native',
      step: 'Klik ikon 8 (Swap Axes) untuk menukar sumbu, lalu ikon 13 (Show Chart) untuk merender grafik JFreeChart langsung.',
      expect: 'Struktur tabel berputar instan tanpa kehilangan sesi query01.',
      href: 'view.jsp?query=kel02-01_query'
    },
    {
      badge: 'DRILL-THROUGH',
      title: 'Audit Transaksi Anonim & Ekspor',
      step: 'Aktifkan ikon 12 (Drill Through), klik angka sel untuk melihat baris detail anonim, atau klik ikon 16–17 (PDF/Excel).',
      expect: 'Tampil transaksi tanpa PII (dim_customer_public) + unduh .xls valid.',
      href: 'view.jsp?query=kel02-03_query'
    }
  ];

  var MDX_EXAMPLES = [
    {
      id: 'ex-slice-2013',
      tag: 'CONTOH 1 · SLICE',
      title: 'Slice Tahun 2013 per Kategori Produk',
      desc: 'Salin MDX ini lalu tempel di MDX Editor (ikon ke-2 toolbar di atas) dan klik OK untuk memotong data khusus tahun 2013.',
      expect: 'Total 2013 = 10,732,127.33 (Bikes 10,210,873.92 · Accessories 352,909.43 · Clothing 168,343.98).',
      mdx:
        'SELECT\n' +
        '  {[Measures].[Sales Amount], [Measures].[Order Quantity], [Measures].[Distinct Orders], [Measures].[Average Order Value]} ON COLUMNS,\n' +
        '  NON EMPTY Union({[Produk].[Semua Produk]}, [Produk].[Kategori].Members) ON ROWS\n' +
        'FROM [OnlineSalesCube]\n' +
        'WHERE ([Waktu].[2013])'
    },
    {
      id: 'ex-dice-bikes-region',
      tag: 'CONTOH 2 · DICE',
      title: 'Dice Kategori Bikes di Seluruh Wilayah Penjualan',
      desc: 'Melihat kontribusi sepeda (Bikes) pada setiap wilayah penjualan untuk membuktikan dominasi Australia.',
      expect: 'Australia = 8,852,050.00 (4,472 pesanan unik) dari total Bikes 28,318,144.65.',
      mdx:
        'SELECT\n' +
        '  {[Measures].[Sales Amount], [Measures].[Distinct Orders], [Measures].[Order Quantity]} ON COLUMNS,\n' +
        '  NON EMPTY Order([Wilayah].[Wilayah].Members, [Measures].[Sales Amount], BDESC) ON ROWS\n' +
        'FROM [OnlineSalesCube]\n' +
        'WHERE ([Produk].[Bikes])'
    },
    {
      id: 'ex-drill-q-2013',
      tag: 'CONTOH 3 · DRILL-DOWN',
      title: 'Drill-Down Kuartal 1–4 Tahun 2013',
      desc: 'Membedah performa tiap kuartal di tahun penuh terbaik (2013) saat katalog aksesoris & pakaian mulai masuk.',
      expect: 'Menampilkan 4 kuartal 2013 beserta lonjakan Distinct Orders mulai Kuartal 2 (Mei 2013).',
      mdx:
        'SELECT\n' +
        '  {[Measures].[Sales Amount], [Measures].[Distinct Orders], [Measures].[Average Order Value]} ON COLUMNS,\n' +
        '  NON EMPTY [Waktu].[2013].Children ON ROWS\n' +
        'FROM [OnlineSalesCube]'
    },
    {
      id: 'ex-top5-subcat',
      tag: 'CONTOH 4 · TOPCOUNT',
      title: 'Top 5 Subkategori Produk Terlaris',
      desc: 'Menyaring 5 subkategori dengan omset tertinggi menggunakan fungsi MDX TopCount lintas 17 subkategori.',
      expect: 'Road Bikes (14,520,584.04), Mountain Bikes (9,952,759.56), Touring Bikes (3,844,801.05), Tires and Tubes, Helmets.',
      mdx:
        'SELECT\n' +
        '  {[Measures].[Sales Amount], [Measures].[Order Quantity], [Measures].[Average Unit Price]} ON COLUMNS,\n' +
        '  NON EMPTY TopCount([Produk].[Subkategori].Members, 5, [Measures].[Sales Amount]) ON ROWS\n' +
        'FROM [OnlineSalesCube]'
    },
    {
      id: 'ex-crossjoin-group-year',
      tag: 'CONTOH 5 · CROSSJOIN',
      title: 'Matriks Grup Wilayah × Tahun (2011–2014)',
      desc: 'Membandingkan pertumbuhan 3 grup regional (North America, Pacific, Europe) dari tahun ke tahun dalam satu tabel pivot.',
      expect: 'North America = 11,367,634.37 · Pacific = 9,061,000.58 · Europe = 8,930,042.26.',
      mdx:
        'SELECT\n' +
        '  {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS,\n' +
        '  NON EMPTY CrossJoin([Wilayah].[Grup Wilayah].Members, [Waktu].[Tahun].Members) ON ROWS\n' +
        'FROM [OnlineSalesCube]'
    },
    {
      id: 'ex-audit-kurs-promo',
      tag: 'CONTOH 6 · AUDIT DATA',
      title: 'Audit Status Referensi Kurs × Kategori Promosi',
      desc: 'Menggabungkan dimensi Kurs dan Promosi untuk memeriksa pesanan tanpa kurs (key -1) serta estimasi diskon katalog.',
      expect: 'Tanpa referensi kurs = 14,860 pesanan (14,693,465.32) · Memiliki referensi kurs = 12,799 pesanan.',
      mdx:
        'SELECT\n' +
        '  {[Measures].[Distinct Orders], [Measures].[Sales Amount], [Measures].[Estimated Promo Discount]} ON COLUMNS,\n' +
        '  NON EMPTY CrossJoin([Mata Uang].[ID Kurs].Members, [Promosi].[Kategori Promosi].Members) ON ROWS\n' +
        'FROM [OnlineSalesCube]'
    }
  ];

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveQueryKey(root) {
    var attr = root && root.getAttribute('data-active-query');
    if (attr && QUERIES.some(function (q) { return q.key === attr; })) return attr;
    try {
      var qp = new URLSearchParams(window.location.search).get('query');
      if (qp && QUERIES.some(function (q) { return q.key === qp; })) return qp;
    } catch (e) {}
    return 'mondrian';
  }

  function ensureHeroChips() {
    var head = document.querySelector('.kel02-page-head-row > div');
    if (!head || document.querySelector('.kel02-hero-chips')) return;
    var h1 = head.querySelector('.kel02-h1');
    if (h1 && !h1.querySelector('.kel02-dot')) {
      var dot = document.createElement('span');
      dot.className = 'kel02-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '.';
      h1.appendChild(dot);
    }
    var wrap = document.createElement('div');
    wrap.className = 'kel02-hero-chips';
    wrap.setAttribute('aria-label', 'Ringkasan status OLAP');
    wrap.innerHTML =
      '<span class="kel02-chip kel02-chip-blue"><i></i>OnlineSalesCube &middot; 2011&ndash;2014</span>' +
      '<span class="kel02-chip kel02-chip-mint">17 Kontrol JPivot Native</span>' +
      '<span class="kel02-chip kel02-chip-butter">Akses Terbuka &middot; Read-Only</span>';
    head.appendChild(wrap);
  }

  function init() {
    ensureHeroChips();

    var root = document.getElementById('kel02-mdx-panel');
    if (!root) {
      var main = document.querySelector('main.kel02-olap-body') || document.querySelector('main');
      if (!main) return;
      root = document.createElement('section');
      root.id = 'kel02-mdx-panel';
      root.className = 'kel02-inspector-root';
      root.setAttribute('aria-label', 'Uji MDX, SQL Pembanding, dan Rekonsiliasi');
      main.appendChild(root);
    }

    var state = {
      queryKey: getActiveQueryKey(root),
      tab: 'mdx'
    };

    function current() {
      for (var i = 0; i < QUERIES.length; i++) {
        if (QUERIES[i].key === state.queryKey) return QUERIES[i];
      }
      return QUERIES[0];
    }

    function render() {
      var q = current();
      var codeText = state.tab === 'sql' ? q.sql : q.mdx;
      var pillsHtml = QUERIES.map(function (item) {
        var active = item.key === state.queryKey ? ' active' : '';
        return '<button type="button" class="kel02-insp-pill' + active + '" data-q="' + esc(item.key) + '">' + esc(item.pill) + '</button>';
      }).join('');

      var bodyHtml = '';
      if (state.tab === 'examples') {
        bodyHtml =
          '<div class="kel02-ex-grid">' +
          MDX_EXAMPLES.map(function (ex, idx) {
            return (
              '<article class="kel02-ex-card">' +
                '<div class="kel02-ex-head">' +
                  '<span class="kel02-op-badge">' + esc(ex.tag) + '</span>' +
                  '<button type="button" class="kel02-ex-copy" data-ex-idx="' + idx + '">Salin MDX</button>' +
                '</div>' +
                '<h4>' + esc(ex.title) + '</h4>' +
                '<p class="kel02-op-step">' + esc(ex.desc) + '</p>' +
                '<pre class="kel02-ex-pre"><code>' + esc(ex.mdx) + '</code></pre>' +
                '<p class="kel02-op-expect"><strong>Hasil terverifikasi:</strong> ' + esc(ex.expect) + '</p>' +
              '</article>'
            );
          }).join('') +
          '</div>';
      } else if (state.tab === 'recon') {
        var reconRows = (q.reconTingkat || []).concat(q.recon);
        var rowsHtml = reconRows.map(function (r) {
          var cocok = String(r[3]).replace(',', '.') === '0' || String(r[3]).replace(',', '.') === '0.00';
          return (
            '<tr>' +
              '<td>' + esc(r[0]) + '</td>' +
              '<td class="num">' + esc(r[1]) + '</td>' +
              '<td class="num">' + esc(r[2]) + '</td>' +
              '<td class="num">' + esc(r[3]) + '</td>' +
              '<td><span class="kel02-' + (cocok ? 'ok' : 'bad') + '-badge">' + (cocok ? 'COCOK' : 'SELISIH') + '</span></td>' +
            '</tr>'
          );
        }).join('');
        bodyHtml =
          '<div class="kel02-recon-wrap">' +
            '<table class="kel02-recon-table">' +
              '<thead><tr><th>Metrik / Anggota Uji</th><th class="num">Hasil MDX Mondrian</th><th class="num">Hasil SQL MySQL</th><th class="num">Selisih</th><th>Status</th></tr></thead>' +
              '<tbody>' + rowsHtml + '</tbody>' +
            '</table>' +
          '</div>';
      } else {
        var codeLabel = state.tab === 'sql' ? 'SQL PEMBANDING · MYSQL READ-ONLY' : 'QUERY MDX · MONDRIAN 3.X';
        bodyHtml =
          '<div class="kel02-code-box">' +
            '<div class="kel02-code-bar">' +
              '<span>' + codeLabel + '</span>' +
              '<code>' + esc(q.sourceFile) + '</code>' +
            '</div>' +
            '<pre class="kel02-code-pre"><code>' + esc(codeText) + '</code></pre>' +
          '</div>';
      }

      var opsHtml = OPS_TESTS.map(function (op) {
        return (
          '<article class="kel02-op-card">' +
            '<div class="kel02-op-head"><span class="kel02-op-badge">' + esc(op.badge) + '</span><a class="kel02-op-try" href="' + esc(op.href) + '">Uji di Pivot &uarr;</a></div>' +
            '<h4>' + esc(op.title) + '</h4>' +
            '<p class="kel02-op-step">' + esc(op.step) + '</p>' +
            '<p class="kel02-op-expect"><strong>Target hasil:</strong> ' + esc(op.expect) + '</p>' +
          '</article>'
        );
      }).join('');

      root.innerHTML =
        '<div class="kel02-card kel02-insp-card">' +
          '<div class="kel02-insp-head">' +
            '<div>' +
              '<h2 class="kel02-insp-title">' + esc(q.title) + '</h2>' +
              '<p class="kel02-insp-sub">' + esc(q.note) + '</p>' +
            '</div>' +
            '<div class="kel02-insp-actions">' +
              '<button type="button" class="kel02-insp-btn" id="kel02-copy-btn">Salin Query</button>' +
              '<a class="kel02-insp-btn kel02-insp-btn-primary" href="view.jsp?query=' + esc(q.key) + '">Jalankan di Tabel Pivot &uarr;</a>' +
              '<a class="kel02-insp-btn" href="' + esc(q.pbAnchor) + '">' + esc(q.pbLabel) + ' &rarr;</a>' +
            '</div>' +
          '</div>' +

          '<div class="kel02-insp-pills" role="tablist" aria-label="Pilih query MDX dan SQL pembanding">' + pillsHtml + '</div>' +

          '<div class="kel02-insp-meta">' +
            '<span><strong>Cube:</strong> ' + esc(q.cube) + '</span>' +
            '<span><strong>Dimensi:</strong> ' + esc(q.dims) + '</span>' +
            '<span><strong>Measures:</strong> ' + esc(q.measures) + '</span>' +
          '</div>' +

          '<div class="kel02-insp-tabs" role="tablist" aria-label="Mode tampilan verifikasi">' +
            '<button type="button" class="kel02-insp-tab' + (state.tab === 'mdx' ? ' active' : '') + '" data-tab="mdx">MDX OLAP</button>' +
            '<button type="button" class="kel02-insp-tab' + (state.tab === 'sql' ? ' active' : '') + '" data-tab="sql">SQL Pembanding</button>' +
            '<button type="button" class="kel02-insp-tab' + (state.tab === 'recon' ? ' active' : '') + '" data-tab="recon">Rekonsiliasi MDX &harr; SQL</button>' +
            '<button type="button" class="kel02-insp-tab' + (state.tab === 'examples' ? ' active' : '') + '" data-tab="examples">Contoh Uji MDX (6)</button>' +
          '</div>' +

          bodyHtml +
        '</div>' +

        '<div class="kel02-card kel02-ops-card">' +
          '<div class="kel02-insp-head">' +
            '<div>' +
              '<h2 class="kel02-insp-title">Uji Operasi OLAP &amp; Spesifikasi Cube</h2>' +
              '<p class="kel02-insp-sub">Enam skenario uji Drill-Down, Roll-Up, Slice, Dice, Swap Axes, dan Drill-Through pada tabel JPivot di atas.</p>' +
            '</div>' +
          '</div>' +
          '<div class="kel02-ops-grid">' + opsHtml + '</div>' +
          '<div class="kel02-cube-spec">' +
            '<div><strong>Schema XML &amp; Fact View:</strong> <code>adventureworks_online_sales.xml</code> &rarr; <code>fact_online_sales</code> + dimensi (60.398 baris detail &middot; grain 1 item pesanan &middot; 27.659 pesanan unik &middot; 18.484 pelanggan aktif).</div>' +
            '<div><strong>7 Dimensi Resmi:</strong> <code>Waktu</code> (Tahun &rsaquo; Semester &rsaquo; Kuartal &rsaquo; Bulan &rsaquo; Tanggal), <code>Produk</code> (Kategori &rsaquo; Subkategori &rsaquo; Produk), <code>Pelanggan</code> (Tipe Pelanggan &rsaquo; Pelanggan anonim), <code>Wilayah</code> (Grup Wilayah &rsaquo; Negara &rsaquo; Wilayah), <code>Promosi</code> (Kategori Promosi &rsaquo; Tipe Promosi &rsaquo; Penawaran), <code>Mata Uang</code> (Asal &rsaquo; Tujuan &rsaquo; ID Kurs), <code>Metode Kirim</code> (Metode Pengiriman).</div>' +
            '<div><strong>Keamanan &amp; Privasi:</strong> Akun database <code>READ-ONLY</code>, identitas pelanggan disamarkan lewat <code>dim_customer_public</code> (non-PII), tanpa servlet eksekusi MDX bebas maupun XMLA, dan cetak PDF aman lewat <code>print.jsp</code>.</div>' +
          '</div>' +
        '</div>';

      // Bind query pills
      var pillBtns = root.querySelectorAll('.kel02-insp-pill');
      for (var i = 0; i < pillBtns.length; i++) {
        pillBtns[i].addEventListener('click', function () {
          state.queryKey = this.getAttribute('data-q');
          render();
        });
      }
      // Bind mode tabs
      var tabBtns = root.querySelectorAll('.kel02-insp-tab');
      for (var j = 0; j < tabBtns.length; j++) {
        tabBtns[j].addEventListener('click', function () {
          state.tab = this.getAttribute('data-tab');
          render();
        });
      }
      // Bind example copy buttons
      var exBtns = root.querySelectorAll('.kel02-ex-copy');
      for (var k = 0; k < exBtns.length; k++) {
        exBtns[k].addEventListener('click', function () {
          var btn = this;
          var idx = parseInt(btn.getAttribute('data-ex-idx'), 10);
          var ex = MDX_EXAMPLES[idx];
          if (!ex) return;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(ex.mdx).then(function () {
              btn.textContent = 'Tersalin!';
              setTimeout(function () { btn.textContent = 'Salin MDX'; }, 1600);
            }).catch(function () {});
          }
        });
      }
      // Bind copy button
      var copyBtn = document.getElementById('kel02-copy-btn');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          var activeQ = current();
          var textToCopy = state.tab === 'sql' ? activeQ.sql : activeQ.mdx;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy).then(function () {
              copyBtn.textContent = 'Tersalin!';
              setTimeout(function () { copyBtn.textContent = 'Salin Query'; }, 1800);
            }).catch(function () {
              copyBtn.textContent = 'Gagal salin';
            });
          } else {
            var ta = document.createElement('textarea');
            ta.value = textToCopy;
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); copyBtn.textContent = 'Tersalin!'; } catch (e) {}
            document.body.removeChild(ta);
            setTimeout(function () { copyBtn.textContent = 'Salin Query'; }, 1800);
          }
        });
      }
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
