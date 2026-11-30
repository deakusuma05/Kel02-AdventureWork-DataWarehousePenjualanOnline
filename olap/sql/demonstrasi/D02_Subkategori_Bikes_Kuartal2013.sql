-- D02: SQL pembanding subkategori Bikes x kuartal 2013.
SELECT p.subcategory_name, d.kuartal, ROUND(SUM(f.line_total),4) AS sales_amount
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f
JOIN kel02_dw_uji_20261124.dim_product p ON p.product_key = f.product_key
JOIN kel02_dw_uji_20261124.dim_tanggal d ON d.tanggal_key = f.tanggal_key
WHERE d.tahun=2013 AND p.category_name='Bikes'
GROUP BY p.subcategory_name, d.kuartal
ORDER BY p.subcategory_name, d.kuartal;
