-- =============================================================================
-- Pembuatan User Baca-Saja (Read-Only) untuk Backend Dashboard PHP
-- Kelompok 2 · AdventureWorks Online Sales Data Warehouse (MySQL/MariaDB)
-- Jalankan sebagai root di phpMyAdmin atau MySQL CLI.
-- =============================================================================

CREATE USER IF NOT EXISTS 'dashboard_ro'@'localhost' IDENTIFIED BY 'ganti-kata-sandi-baca-saja';
CREATE USER IF NOT EXISTS 'dashboard_ro'@'127.0.0.1' IDENTIFIED BY 'ganti-kata-sandi-baca-saja';

GRANT SELECT ON adventureworks_dw.* TO 'dashboard_ro'@'localhost';
GRANT SELECT ON adventureworks_dw.* TO 'dashboard_ro'@'127.0.0.1';

FLUSH PRIVILEGES;

-- Pengujian keamanan (jalankan sebagai dashboard_ro, WAJIB ditolak):
-- DELETE FROM adventureworks_dw.fact_online_sales WHERE sales_detail_key = -999;
