-- READ-ONLY METADATA CONTRACT. After building physical OLAP tables this must return ZERO ROWS.
-- Any row indicates a missing cube level, FK, or measure column.
SELECT expected.table_name,expected.column_name
FROM (
SELECT 'dim_customer' AS table_name, 'customer_id' AS column_name
UNION ALL
SELECT 'dim_customer' AS table_name, 'customer_key' AS column_name
UNION ALL
SELECT 'dim_customer' AS table_name, 'customer_name' AS column_name
UNION ALL
SELECT 'dim_customer' AS table_name, 'customer_type' AS column_name
UNION ALL
SELECT 'dim_product' AS table_name, 'category_name' AS column_name
UNION ALL
SELECT 'dim_product' AS table_name, 'product_id' AS column_name
UNION ALL
SELECT 'dim_product' AS table_name, 'product_key' AS column_name
UNION ALL
SELECT 'dim_product' AS table_name, 'product_name' AS column_name
UNION ALL
SELECT 'dim_product' AS table_name, 'subcategory_name' AS column_name
UNION ALL
SELECT 'dim_promotion' AS table_name, 'category' AS column_name
UNION ALL
SELECT 'dim_promotion' AS table_name, 'description' AS column_name
UNION ALL
SELECT 'dim_promotion' AS table_name, 'promotion_key' AS column_name
UNION ALL
SELECT 'dim_promotion' AS table_name, 'special_offer_id' AS column_name
UNION ALL
SELECT 'dim_promotion' AS table_name, 'type' AS column_name
UNION ALL
SELECT 'dim_ship_method' AS table_name, 'ship_method_id' AS column_name
UNION ALL
SELECT 'dim_ship_method' AS table_name, 'ship_method_key' AS column_name
UNION ALL
SELECT 'dim_ship_method' AS table_name, 'ship_method_name' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'bulan' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'kuartal' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'nama_bulan' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'semester' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'tahun' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'tanggal' AS column_name
UNION ALL
SELECT 'dim_tanggal' AS table_name, 'tanggal_key' AS column_name
UNION ALL
SELECT 'dim_territory' AS table_name, 'country_code' AS column_name
UNION ALL
SELECT 'dim_territory' AS table_name, 'territory_group' AS column_name
UNION ALL
SELECT 'dim_territory' AS table_name, 'territory_id' AS column_name
UNION ALL
SELECT 'dim_territory' AS table_name, 'territory_key' AS column_name
UNION ALL
SELECT 'dim_territory' AS table_name, 'territory_name' AS column_name
UNION ALL
SELECT 'olap_dim_currency_p13' AS table_name, 'currency_key' AS column_name
UNION ALL
SELECT 'olap_dim_currency_p13' AS table_name, 'currency_rate_id' AS column_name
UNION ALL
SELECT 'olap_dim_currency_p13' AS table_name, 'rate_status' AS column_name
UNION ALL
SELECT 'olap_dim_currency_p13' AS table_name, 'to_currency_code' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'currency_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'customer_business_id' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'customer_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'estimated_promo_discount_value' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'line_total' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'order_qty' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'orders_without_currencyrate_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'product_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'promotion_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'sales_detail_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'sales_order_id' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'ship_method_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'tanggal_key' AS column_name
UNION ALL
SELECT 'olap_fact_online_sales_p13' AS table_name, 'territory_key' AS column_name
) expected
LEFT JOIN information_schema.COLUMNS actual
ON actual.TABLE_SCHEMA='kel02_dw_uji_20261124'
AND actual.TABLE_NAME=expected.table_name AND actual.COLUMN_NAME=expected.column_name
WHERE actual.COLUMN_NAME IS NULL
ORDER BY expected.table_name, expected.column_name;
