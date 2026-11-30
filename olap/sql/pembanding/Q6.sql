-- Q6: Penjualan dan pesanan menurut metode pengiriman. READ-ONLY comparator; never sum distinct orders across groups.
SELECT s.ship_method_id,s.ship_method_name,
COUNT(DISTINCT f.sales_order_id) AS distinct_orders,ROUND(SUM(f.line_total),4) AS sales_amount
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.dim_ship_method s ON s.ship_method_key=f.ship_method_key
GROUP BY s.ship_method_id,s.ship_method_name ORDER BY s.ship_method_id;
