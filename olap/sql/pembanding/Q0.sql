-- Q0: Baseline semua data. READ-ONLY comparator; never sum distinct orders across groups.
SELECT COUNT(*) AS detail_count, COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
SUM(f.order_qty) AS order_quantity, ROUND(SUM(f.line_total),4) AS sales_amount,
COUNT(DISTINCT f.customer_business_id) AS active_customers,
ROUND(SUM(f.line_total)/NULLIF(COUNT(DISTINCT f.sales_order_id),0),2) AS average_order_value,
ROUND(SUM(f.estimated_promo_discount_value),2) AS estimated_promo_discount,
ROUND(COUNT(DISTINCT f.orders_without_currencyrate_key)/NULLIF(COUNT(DISTINCT f.sales_order_id),0)*100,2) AS unknown_currency_order_pct
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 AS f;
