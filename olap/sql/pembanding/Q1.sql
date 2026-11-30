-- Q1: Tren nilai penjualan bulanan. READ-ONLY comparator; never sum distinct orders across groups.
SELECT d.tahun,d.kuartal,d.bulan,d.nama_bulan,
ROUND(SUM(f.line_total),4) AS sales_amount,COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.dim_tanggal d ON d.tanggal_key=f.tanggal_key
GROUP BY d.tahun,d.kuartal,d.bulan,d.nama_bulan ORDER BY d.tahun,d.kuartal,d.bulan;
