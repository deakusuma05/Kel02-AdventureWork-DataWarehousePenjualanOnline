-- READ-ONLY GATE: must return exactly PASS. All tables only in clone.
SELECT CASE WHEN
 (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='kel02_dw_uji_20261124'
  AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME IN ('olap_fact_online_sales_p13','olap_dim_currency_p13'))=2
 AND (SELECT COUNT(*) FROM kel02_dw_uji_20261124.fact_online_sales)=60398
 AND (SELECT COUNT(*) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13)=60398
 AND (SELECT COUNT(DISTINCT sales_detail_key) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13)=60398
 AND (SELECT COUNT(DISTINCT sales_order_id) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13)=27659
 AND (SELECT SUM(order_qty) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13)=60398
 AND (SELECT ROUND(SUM(line_total),4) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13)=29358677.2207
 AND (SELECT COUNT(DISTINCT orders_without_currencyrate_key) FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13)=14860
 AND (SELECT COUNT(*) FROM kel02_dw_uji_20261124.dim_currency)=
     (SELECT COUNT(*) FROM kel02_dw_uji_20261124.olap_dim_currency_p13)
 THEN 'PASS' ELSE 'FAIL' END AS olap_gate;
