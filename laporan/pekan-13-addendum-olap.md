# Addendum Laporan Pekan 13 — Perkembangan OLAP Mondrian (Kelompok 2)

> Dokumen ini **addendum**, bukan pengganti laporan ETL Pentaho di repository Kelompok 2 yang telah dibuat. Dalam pertemuan 13, Steering Review membahas hasil *pekan 12* (ETL); tugas utama *pekan 13* adalah memodelkan cube Mondrian, diuji, lalu dilaporkan pada Steering Review *pekan 14*.

## Hasil Steering Review atas ETL Pekan 12

Berdasarkan catatan hasil uji pada klon `kel02_dw_uji_20261124`, master job Pentaho pernah dijalankan, hasil fakta 60.398 detail unik / 27.659 pesanan / 60.398 unit / 29.358.677,2207, missing FK tujuh dimensi 0. Pengujian rerun insert-only sebelumnya tidak membuat duplikasi fakta. Bukti historis SCD Type 2 dan screenshot Kitchen di repo harus disertakan, bukan digantikan klaim dari paket baru.

## Implementasi tugas OLAP Pekan 13

- `olap/schema.xml`: shared `Tanggal` pada tingkat `Schema`, `DimensionUsage` di dalam `OnlineSalesCube`.
- Tabel OLAP fisik di database klon telah dibuat satu kali dan dicek `PASS GATE` (berdasarkan output CMD pengguna 30 November 2026).
- Perbaikan runtime time hierarchy: level Semester yang menyebabkan `Level ... belongs to a time hierarchy` tidak dipakai di XML final; hierarki standar Tahun → Kuartal → Bulan → Tanggal tetap tersedia.
- Koneksi JDBC `kel02_dw_uji_20261124` berhasil di Workbench setelah mengoreksi URL yang semula menunjuk `adventureworks_dw_praktik_haura`.
- MDX dasar setelah perbaikan memberikan 60.398, 27.659, 60.398, 29.358.677,22 (dari output teks pengguna).
- File `query.mdx` berisi Q0, Q1–Q7 dan Q7b sesuai workbook Pekan 10; SQL pembanding satu-per-satu tersedia.

## Belum selesai / untuk Pekan 14

Bukti screenshot Q1–Q7 MDX dan SQL belum ada; elemen X merah Workbench belum ada bukti screenshot; JPivot lokal belum lulus karena masalah path Tomcat berspasi. Karena itu kesesuaian **semua query** dengan SQL belum diklaim PASS.
