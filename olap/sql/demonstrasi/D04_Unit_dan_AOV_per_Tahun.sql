-- D04: SQL pembanding AOV dan revenue per unit.
SELECT d.tahun,ROUND(SUM(f.line_total),4) AS sales_amount,
       SUM(f.order_qty) AS order_quantity,
       ROUND(SUM(f.line_total)/NULLIF(COUNT(DISTINCT f.sales_order_id),0),2) AS average_order_value,
       ROUND(SUM(f.line_total)/NULLIF(SUM(f.order_qty),0),2) AS revenue_per_unit
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f
JOIN kel02_dw_uji_20261124.dim_tanggal d ON d.tanggal_key=f.tanggal_key
GROUP BY d.tahun ORDER BY d.tahun;
