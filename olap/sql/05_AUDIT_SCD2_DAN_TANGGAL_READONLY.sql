-- Read-only audit; jalankan di kel02_dw_uji_20261124.
-- 1. Identifikasi versi produk pada dimensi (SCD2).
SELECT product_id, COUNT(*) AS versions, COUNT(DISTINCT product_key) AS surrogate_versions,
       COUNT(DISTINCT CONCAT(COALESCE(category_name,''),'|',COALESCE(subcategory_name,''))) AS paths
FROM kel02_dw_uji_20261124.dim_product
WHERE product_id IS NOT NULL AND product_id <> -1
GROUP BY product_id HAVING COUNT(*) > 1 ORDER BY versions DESC, product_id LIMIT 30;
-- 2. Validasi tanggal yang dipakai cube dari fakta.
SELECT COUNT(*) AS fact_rows, COUNT(DISTINCT tanggal_key) AS distinct_date_keys,
       SUM(tanggal_key=-1) AS unknown_date_details
FROM kel02_dw_uji_20261124.fact_online_sales;
-- 3. Bukti bahwa tidak boleh membuat role-playing tanggal kirim tanpa FK nyata.
SELECT COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='kel02_dw_uji_20261124' AND TABLE_NAME='fact_online_sales'
  AND COLUMN_NAME IN ('tanggal_key','tanggal_pesan_key','tanggal_kirim_key','ship_date_key');
-- 4. Audit margin: cek ketersediaan kolom biaya pada fakta aktual.
SELECT COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='kel02_dw_uji_20261124' AND TABLE_NAME='fact_online_sales'
  AND (COLUMN_NAME LIKE '%cost%' OR COLUMN_NAME LIKE '%biaya%' OR COLUMN_NAME LIKE '%margin%');
