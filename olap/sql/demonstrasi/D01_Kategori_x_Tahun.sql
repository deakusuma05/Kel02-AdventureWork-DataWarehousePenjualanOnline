-- D01: SQL pembanding kategori x tahun, tidak memakai angka contoh dosen.
SELECT p.category_name, d.tahun, ROUND(SUM(f.line_total),4) AS sales_amount
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f
JOIN kel02_dw_uji_20261124.dim_product p ON p.product_key = f.product_key
JOIN kel02_dw_uji_20261124.dim_tanggal d ON d.tanggal_key = f.tanggal_key
GROUP BY p.category_name, d.tahun
ORDER BY p.category_name, d.tahun;
