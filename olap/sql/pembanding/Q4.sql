-- Q4: Pelanggan dengan kontribusi nilai penjualan tertinggi. READ-ONLY comparator; never sum distinct orders across groups.
SELECT c.customer_type,c.customer_id,MIN(c.customer_name) AS customer_name,
ROUND(SUM(f.line_total),4) AS sales_amount,COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.dim_customer c ON c.customer_key=f.customer_key
GROUP BY c.customer_type,c.customer_id
ORDER BY SUM(f.line_total) DESC,c.customer_id LIMIT 10;
