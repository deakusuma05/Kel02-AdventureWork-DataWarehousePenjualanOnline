-- Q7b: Distribusi kode mata uang tujuan. READ-ONLY comparator; never sum distinct orders across groups.
SELECT c.rate_status,c.to_currency_code,
COUNT(DISTINCT f.sales_order_id) AS distinct_orders,ROUND(SUM(f.line_total),4) AS sales_amount
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.olap_dim_currency_p13 c ON c.currency_key=f.currency_key
GROUP BY c.rate_status,c.to_currency_code ORDER BY c.rate_status,c.to_currency_code;
