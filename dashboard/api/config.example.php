<?php
/**
 * Template konfigurasi koneksi database Data Warehouse (MySQL/MariaDB).
 * Salin file ini menjadi config.php lalu isi kredensial user baca-saja (SELECT only).
 * Jangan pernah meng-commit config.php ke Git.
 */
return [
    'dsn'  => 'mysql:host=127.0.0.1;port=3306;dbname=adventureworks_dw;charset=utf8mb4',
    'user' => 'dashboard_ro',
    'pass' => 'ganti-kata-sandi-baca-saja',
];
