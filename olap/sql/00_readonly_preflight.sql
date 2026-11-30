-- Pekan 13. READ ONLY. Target: kel02_dw_uji_20261124. No CREATE/UPDATE/DELETE/DROP.
SELECT 'base_fact' AS check_name, COUNT(*) AS details, COUNT(DISTINCT sales_detail_key) AS unique_details,
       COUNT(DISTINCT sales_order_id) AS orders, SUM(order_qty) AS units,
       ROUND(SUM(line_total),4) AS sales_amount
FROM kel02_dw_uji_20261124.fact_online_sales;
SELECT TABLE_NAME,TABLE_TYPE FROM information_schema.TABLES
WHERE TABLE_SCHEMA='kel02_dw_uji_20261124'
AND TABLE_NAME IN ('fact_online_sales','dim_tanggal','dim_product','dim_customer','dim_territory',
                   'dim_promotion','dim_currency','dim_ship_method','olap_fact_online_sales_p13','olap_dim_currency_p13')
ORDER BY TABLE_NAME;
SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='kel02_dw_uji_20261124'
AND TABLE_NAME IN ('dim_tanggal','fact_online_sales','dim_product','dim_customer','dim_territory','dim_promotion','dim_currency','dim_ship_method')
ORDER BY TABLE_NAME, ORDINAL_POSITION;
-- PRECONDITION: 60.398 detail unique, 27.659 order, 60.398 unit, 29.358.677,2207 sales.
