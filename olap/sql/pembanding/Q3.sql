-- Q3: Distribusi nilai dan pesanan per wilayah. READ-ONLY comparator; never sum distinct orders across groups.
SELECT t.territory_group,t.country_code,t.territory_id,t.territory_name,
ROUND(SUM(f.line_total),4) AS sales_amount,COUNT(DISTINCT f.sales_order_id) AS distinct_orders
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.dim_territory t ON t.territory_key=f.territory_key
GROUP BY t.territory_group,t.country_code,t.territory_id,t.territory_name
ORDER BY t.territory_group,t.country_code,t.territory_id;
