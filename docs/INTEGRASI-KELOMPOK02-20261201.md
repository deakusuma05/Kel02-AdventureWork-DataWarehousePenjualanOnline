# Integrasi tanpa duplikasi — Kelompok 02, 1 Desember 2026

## Sumber dan target

- Basis yang dipertahankan: ZIP `Kel02-AdventureWork-DataWarehousePenjualanOnline-main (4).zip` (arsip repo pengguna).
- UI baru hanya disimpan sebagai sumber aktif di **`vercel-site/`**. Folder `dashboard/` sudah ada di repository asal dan dibiarkan sebagai dokumentasi historis; jangan deploy keduanya sekaligus.
- Seluruh berkas ETL, SQL sumber, laporan Pekan 10–14, bukti database, dan diagram asal tidak diubah.
- Tidak memasukkan arsip ZIP versi sebelumnya, berulang-ulang folder `cmd`, CSS yang tidak direferensikan, dan screenshot sementara.

## Proses data

1. Sumber OLTP PostgreSQL → Pentaho KTR/KJB → DW MySQL pada repository asal.
2. Cube Mondrian resmi Pekan 13 (`olap/schema.xml`) memakai tabel uji proyeksi pada `kel02_dw_uji_20261124`. Ini **bukan** instruksi untuk mengulang ETL.
3. Dashboard statis membaca `vercel-site/assets/data/snapshot.json` — 60.398 detail, 27.659 order, 18.484 customer anonim, 60.398 unit dan 29.358.677,2207 nilai sumber.
4. Q1 tren; Q2 produk/kategori; Q3 wilayah; Q4 pelanggan; Q5 promosi; Q6 pengiriman; Q7 kelengkapan referensi kurs. Berkas MDX–SQL sejajar di `olap/mdx/Q*.mdx` dan `olap/sql/pembanding/Q*.sql`.

## Status kebenaran klaim

- **Sudah diverifikasi dari file:** ketujuh FK pada snapshot, agregasi utama, dimensi, nama cube, struktur XML, pasangan MDX–SQL.
- **Belum diverifikasi di komputer pengguna:** hasil MDX Q1–Q7 versus SQL runtime dan XMLA live di Tomcat. Badge snapshot tidak boleh diubah menjadi `LIVE` hanya berdasarkan UI.
- **CurrencyRateID tidak tersedia** bukan otomatis transaksi USD atau bukti nilai sudah dikonversi. Angka nominal di dashboard tetap satuan sumber.
- **Estimasi diskon** dari aturan referensi promosi, bukan diskon pemakaian aktual.

## Menjalankan dan deployment

- Audit: `python tools/check_release.py` dari root.
- Preview: `cd vercel-site` kemudian `python -m http.server 8902 --bind 127.0.0.1`.
- Vercel: set **Root Directory** proyek lama ke `vercel-site` bila belum, dan pastikan tidak menciptakan proyek baru. Vercel dapat otomatis deploy saat main di-push jika Git integration aktif.
- Jika live XMLA diperlukan: konfigurasikan gateway HTTPS dan environment variables server-side, lalu verifikasi SOAP Execute dan MDX→SQL secara langsung. `localhost` di laptop tidak bisa dipanggil dari Vercel.

## Keamanan update GitHub

Gunakan skrip dalam paket `K02-GITHUB-PUSH-DELTA-20261201.zip`: ia clone `main` terbaru dari repo yang ditentukan, membandingkan hash file kunci, staging hanya file yang dimasukkan dalam manifest, commit, lalu `git push` tanpa `--force`. Jika cabang remote telah berubah dibanding ZIP sumber, ia **berhenti**, bukan menimpa pekerjaan anggota lain.
