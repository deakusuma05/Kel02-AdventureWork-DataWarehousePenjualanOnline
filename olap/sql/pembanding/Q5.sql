-- Q5: Penjualan dan estimasi diskon per penawaran. READ-ONLY comparator; never sum distinct orders across groups.
SELECT p.category,p.type,p.special_offer_id,p.description,
ROUND(SUM(f.line_total),4) AS sales_amount,COUNT(DISTINCT f.sales_order_id) AS distinct_orders,
ROUND(SUM(f.estimated_promo_discount_value),2) AS estimated_promo_discount
FROM kel02_dw_uji_20261124.olap_fact_online_sales_p13 f JOIN kel02_dw_uji_20261124.dim_promotion p ON p.promotion_key=f.promotion_key
GROUP BY p.category,p.type,p.special_offer_id,p.description
ORDER BY SUM(f.line_total) DESC,p.special_offer_id;
