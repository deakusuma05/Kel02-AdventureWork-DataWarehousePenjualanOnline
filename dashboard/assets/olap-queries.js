/* Katalog query yang ditampilkan pada OLAP View. Query ini diselaraskan dengan olap/query.mdx. */
window.OLAP_QUERY_CATALOG = {
  ringkasan: {
    label: 'Ringkasan',
    query: 'adventureworks',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Order Quantity], [Measures].[Distinct Orders],
   [Measures].[Average Order Value]} ON COLUMNS,
  NON EMPTY Crossjoin(
    {[Waktu].[Semua Waktu], [Waktu].[Semua Waktu].Children},
    {[Produk].[Semua Produk], [Produk].[Semua Produk].Children}
  ) ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT d.tahun, p.category_name AS kategori,
  ROUND(SUM(f.line_total), 2) AS sales_amount,
  SUM(f.order_qty) AS order_quantity,
  COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM fact_online_sales f
JOIN dim_date d ON f.tanggal_key = d.tanggal_key
JOIN dim_product p ON f.product_key = p.product_key
GROUP BY d.tahun, p.category_name
ORDER BY d.tahun, sales_amount DESC;`
  },
  waktu: {
    label: '1. Waktu (PB-01)', query: 'aw_waktu',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Order Quantity],
   [Measures].[Distinct Orders], [Measures].[Average Order Value]} ON COLUMNS,
  NON EMPTY [Waktu].[Tahun].Members ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT d.tahun,
  COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
  SUM(f.order_qty) AS order_quantity,
  ROUND(SUM(f.line_total), 2) AS sales_amount,
  ROUND(SUM(f.line_total) / COUNT(DISTINCT f.sales_order_id), 2) AS average_order_value
FROM fact_online_sales f
JOIN dim_date d ON f.tanggal_key = d.tanggal_key
GROUP BY d.tahun ORDER BY d.tahun;`
  },
  produk: {
    label: '2. Produk (PB-02)', query: 'aw_produk',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Order Quantity],
   [Measures].[Average Unit Price]} ON COLUMNS,
  ORDER([Produk].[Kategori].Members, [Measures].[Sales Amount], BDESC) ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT p.category_name AS kategori,
  ROUND(SUM(f.line_total), 2) AS sales_amount,
  SUM(f.order_qty) AS order_quantity,
  ROUND(SUM(f.line_total) / SUM(f.order_qty), 2) AS average_unit_price
FROM fact_online_sales f
JOIN dim_product p ON f.product_key = p.product_key
GROUP BY p.category_name ORDER BY sales_amount DESC;`
  },
  pelanggan: {
    label: '3. Pelanggan (PB-03)', query: 'aw_pelanggan',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Distinct Orders],
   [Measures].[Average Order Value]} ON COLUMNS,
  TOPCOUNT([Pelanggan].[Pelanggan].Members, 10,
   [Measures].[Sales Amount]) ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT c.customer_id, c.customer_name,
  ROUND(SUM(f.line_total), 2) AS sales_amount,
  COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
  ROUND(SUM(f.line_total) / COUNT(DISTINCT f.sales_order_id), 2) AS average_order_value
FROM fact_online_sales f
JOIN dim_customer c ON f.customer_key = c.customer_key
GROUP BY c.customer_id, c.customer_name
ORDER BY sales_amount DESC LIMIT 10;`
  },
  wilayah: {
    label: '4. Wilayah (PB-04)', query: 'aw_wilayah',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Distinct Orders],
   [Measures].[Average Order Value]} ON COLUMNS,
  ORDER([Wilayah].[Grup Wilayah].Members,
   [Measures].[Sales Amount], BDESC) ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT t.territory_group AS grup_wilayah,
  ROUND(SUM(f.line_total), 2) AS sales_amount,
  COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
  ROUND(SUM(f.line_total) / COUNT(DISTINCT f.sales_order_id), 2) AS average_order_value
FROM fact_online_sales f
JOIN dim_territory t ON f.territory_key = t.territory_key
GROUP BY t.territory_group ORDER BY sales_amount DESC;`
  },
  promosi: {
    label: '5. Promosi (PB-05)', query: 'aw_promosi',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Order Quantity],
   [Measures].[Total Rows]} ON COLUMNS,
  ORDER([Promosi].[Penawaran].Members,
   [Measures].[Sales Amount], BDESC) ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT p.special_offer_id, p.description AS program_promosi,
  p.discount_pct, ROUND(SUM(f.line_total), 2) AS sales_amount,
  SUM(f.order_qty) AS order_quantity, COUNT(*) AS total_rows
FROM fact_online_sales f
JOIN dim_promotion p ON f.promotion_key = p.promotion_key
GROUP BY p.special_offer_id, p.description, p.discount_pct
ORDER BY sales_amount DESC;`
  },
  kurs: {
    label: '6. Kurs (PB-06)', query: 'aw_kurs',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS,
  NON EMPTY [Mata Uang].[Mata Uang Tujuan].Members ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT CASE WHEN c.currency_rate_id = -1
    THEN 'Tanpa Kurs (Default USD)' ELSE 'Dengan Kurs' END AS status_kurs,
  c.to_currency_code AS mata_uang_tujuan,
  COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
  ROUND(SUM(f.line_total), 2) AS sales_amount
FROM fact_online_sales f
JOIN dim_currency c ON f.currency_key = c.currency_key
GROUP BY status_kurs, c.to_currency_code
ORDER BY distinct_orders DESC;`
  },
  kirim: {
    label: '7. Kirim (PB-07)', query: 'aw_kirim',
    mdx: `SELECT
  {[Measures].[Sales Amount], [Measures].[Distinct Orders],
   [Measures].[Order Quantity]} ON COLUMNS,
  [Metode Kirim].[Metode Pengiriman].Members ON ROWS
FROM [OnlineSalesCube]`,
    sql: `SELECT s.ship_method_id, s.ship_method_name,
  ROUND(SUM(f.line_total), 2) AS sales_amount,
  COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
  SUM(f.order_qty) AS order_quantity
FROM fact_online_sales f
JOIN dim_ship_method s ON f.ship_method_key = s.ship_method_key
GROUP BY s.ship_method_id, s.ship_method_name
ORDER BY sales_amount DESC;`
  }
};
