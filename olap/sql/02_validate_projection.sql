-- READ ONLY. Evaluate after 01_create_projection.sql. Both olap_* objects MUST be BASE TABLE.
SELECT TABLE_NAME,TABLE_TYPE FROM information_schema.TABLES
WHERE TABLE_SCHEMA='kel02_dw_uji_20261124'
AND TABLE_NAME IN ('olap_fact_online_sales_p13','olap_dim_currency_p13');
SELECT
 (SELECT COUNT(*) FROM kel02_dw_uji_20261124.fact_online_sales) AS base_details,
 (SELECT COUNT(*) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13) AS cube_details,
 (SELECT COUNT(DISTINCT sales_order_id) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13) AS cube_orders,
 (SELECT SUM(order_qty) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13) AS cube_units,
 (SELECT ROUND(SUM(line_total),4) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13) AS cube_sales,
 (SELECT COUNT(*) FROM kel02_dw_uji_20261124.olap_dim_currency_p13) AS cube_currency_rows,
 (SELECT COUNT(*) FROM kel02_dw_uji_20261124.dim_currency) AS original_currency_rows;
SELECT COUNT(*)-COUNT(DISTINCT sales_detail_key) AS duplicate_cube_detail,
 SUM(customer_business_id IS NULL) AS rows_unknown_customer,
 COUNT(DISTINCT orders_without_currencyrate_key) AS orders_without_currency,
 ROUND(SUM(estimated_promo_discount_value),4) AS promo_estimate
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13;
SELECT SUM(d.tanggal_key IS NULL) AS fk_tanggal,
       SUM(p.product_key IS NULL) AS fk_product,
       SUM(c.customer_key IS NULL) AS fk_customer,
       SUM(t.territory_key IS NULL) AS fk_territory,
       SUM(pr.promotion_key IS NULL) AS fk_promotion,
       SUM(cur.currency_key IS NULL) AS fk_currency,
       SUM(ship.ship_method_key IS NULL) AS fk_ship
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f
LEFT JOIN kel02_dw_uji_20261124.dim_tanggal d ON d.tanggal_key=f.tanggal_key
LEFT JOIN kel02_dw_uji_20261124.dim_product p ON p.product_key=f.product_key
LEFT JOIN kel02_dw_uji_20261124.dim_customer c ON c.customer_key=f.customer_key
LEFT JOIN kel02_dw_uji_20261124.dim_territory t ON t.territory_key=f.territory_key
LEFT JOIN kel02_dw_uji_20261124.dim_promotion pr ON pr.promotion_key=f.promotion_key
LEFT JOIN kel02_dw_uji_20261124.olap_dim_currency_p13 cur ON cur.currency_key=f.currency_key
LEFT JOIN kel02_dw_uji_20261124.dim_ship_method ship ON ship.ship_method_key=f.ship_method_key;
-- Expected: base_details=cube_details=60398, cube_orders=27659, cube_units=60398,
-- cube_sales=29358677.2207, duplicates 0, missing FK all 0, orders_without_currency=14860.
-- The promo estimate is rounded only for display, expected near 48530.24.
