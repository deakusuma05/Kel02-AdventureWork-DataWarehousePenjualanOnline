-- PEKAN 13 / STEERING 14: materialized OLAP demo projection (ONE-TIME SETUP).
-- IMPORTANT: run ONLY on local MySQL database kel02_dw_uji_20261124.
-- No DROP/TRUNCATE, no UPDATE/DELETE of original fact / dimensions. It must not be run against original database.
-- STOP first if the projection tables already exist: do not rerun blindly; tables are a snapshot.
-- Test baseline separately using 00_readonly_preflight.sql and the CMD preflight gate.
CREATE TABLE kel02_dw_uji_20261124.olap_dim_currency_p13 AS
SELECT c.currency_key, c.currency_rate_id, c.from_currency_code,
       CASE WHEN c.currency_rate_id=-1 THEN 'Tanpa referensi kurs' ELSE c.to_currency_code END AS to_currency_code,
       c.average_rate, c.end_of_day_rate,
       CASE WHEN c.currency_rate_id=-1 THEN 'Tanpa referensi kurs' ELSE 'Memiliki referensi kurs' END AS rate_status
FROM kel02_dw_uji_20261124.dim_currency AS c;
ALTER TABLE kel02_dw_uji_20261124.olap_dim_currency_p13 ADD PRIMARY KEY (currency_key);

CREATE TABLE kel02_dw_uji_20261124.olap_fact_online_sales_p13 AS
SELECT f.*,
       CASE WHEN c.customer_id=-1 THEN NULL ELSE c.customer_id END AS customer_business_id,
       CAST(f.line_total * p.discount_pct AS DECIMAL(24,8)) AS estimated_promo_discount_value,
       CASE WHEN r.currency_rate_id=-1 THEN f.sales_order_id ELSE NULL END AS orders_without_currencyrate_key
FROM kel02_dw_uji_20261124.fact_online_sales AS f
JOIN kel02_dw_uji_20261124.dim_customer AS c ON c.customer_key=f.customer_key
JOIN kel02_dw_uji_20261124.dim_promotion AS p ON p.promotion_key=f.promotion_key
JOIN kel02_dw_uji_20261124.dim_currency AS r ON r.currency_key=f.currency_key;
ALTER TABLE kel02_dw_uji_20261124.olap_fact_online_sales_p13
  ADD PRIMARY KEY (sales_detail_key),
  ADD INDEX idx_p13_date (tanggal_key),
  ADD INDEX idx_p13_product (product_key),
  ADD INDEX idx_p13_customer (customer_key),
  ADD INDEX idx_p13_territory (territory_key),
  ADD INDEX idx_p13_promo (promotion_key),
  ADD INDEX idx_p13_currency (currency_key),
  ADD INDEX idx_p13_ship (ship_method_key),
  ADD INDEX idx_p13_orders (sales_order_id);
