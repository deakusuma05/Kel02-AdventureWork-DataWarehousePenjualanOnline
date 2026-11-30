-- Q2: Sepuluh produk dengan nilai penjualan tertinggi. READ-ONLY comparator; never sum distinct orders across groups.
SELECT p.category_name,p.subcategory_name,p.product_id,MIN(p.product_name) AS product_name,
ROUND(SUM(f.line_total),4) AS sales_amount,SUM(f.order_qty) AS order_quantity
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.dim_product p ON p.product_key=f.product_key
GROUP BY p.category_name,p.subcategory_name,p.product_id
ORDER BY SUM(f.line_total) DESC,p.product_id LIMIT 10;
