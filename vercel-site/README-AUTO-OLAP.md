# Dashboard Kelompok 02 — OLAP Otomatis (2026-12-01)

## Cara kerja
- **Tanpa konfigurasi apa pun:** semua dashboard, filter tahun/wilayah/kategori, CSV, ringkasan Q1–Q7, dan drill-down OLAP berjalan dari `assets/data/snapshot.json`. Browser tidak perlu token atau tombol cek koneksi.
- **Ketika pengunjung membuka menu OLAP:** browser memanggil `/api/olap/status` satu kali. Jika gateway secara sengaja diaktifkan, browser otomatis menjalankan MDX agregat Q0. Pemilihan query lain langsung menjalankan query yang dipilih. Hasil live diberi label `MDX LIVE`; kegagalan kembali menampilkan `SNAPSHOT AKTIF`.
- **Ketika Mondrian offline:** tidak ada klaim live; nilai bisnis tidak hilang karena snapshot publik tetap berfungsi.

## Yang perlu dipasang sekali saja untuk MDX sungguhan
Server Mondrian + XMLA harus dijalankan oleh pengelola di endpoint HTTPS publik yang aman, **bukan localhost**. Untuk melindungi data dan database, gunakan reverse proxy dengan autentikasi di sisi server, TLS, pembatasan akses dan logging. Hanya endpoint XMLA yang dipakai, bukan port MySQL.

Atur variabel **server-side** pada proyek Vercel (`vercel-site`):

| Variabel | Isi |
|---|---|
| `OLAP_PUBLIC_READONLY_ENABLED` | `true` hanya jika aman untuk mengizinkan publik memanggil query agregat terpilih |
| `OLAP_XMLA_URL` | URL HTTPS XMLA yang sebenarnya, mis. `https://olap.example.edu/mondrian/xmla` (CONTOH, tidak otomatis tersedia) |
| `OLAP_XMLA_ALLOWED_HOST` | Host yang sama persis dengan URL, mis. `olap.example.edu` |
| `OLAP_XMLA_CATALOG` | Nama katalog XMLA yang nyata |
| `OLAP_XMLA_USER`, `OLAP_XMLA_PASSWORD` | Opsional, kredensial service account read-only pada gateway |

Jangan simpan password di GitHub, JavaScript, atau `.env` yang di-commit. **Jangan** aktifkan public read-only bila schema/query mengungkap data individu. Pengaktifan publik harus dinilai pengelola. Endpoint menerima hanya `queryId` whitelisted (bukan query MDX bebas) dan bukan penyimpanan kredensial. Terapkan rate limiting WAF Vercel/reverse proxy untuk penggunaan internet.

**Catatan metrik:** live MDX saat ini menghitung keseluruhan cube, sedangkan filter global hanya diterapkan ke data snapshot. Jangan menganggap kedua hasil memiliki filter yang sama. Pengujian eksekusi Q1–Q7 dan screenshot bukti masih perlu dilakukan terhadap server Mondrian yang asli.

## Deploy
- GitHub: gunakan repo `deakusuma05/Kel02-AdventureWork-DataWarehousePenjualanOnline`, branch `main`.
- Vercel Root Directory: `vercel-site`.
- Deploy dari commit baru; bila env diubah, lakukan **redeploy**.
- Cek `https://<domain-vercel>/api/olap/status`: `configured:false` = snapshot, `configured:true` = siap dicoba, **belum membuktikan MDX berhasil**.
- Cek halaman OLAP: badge `MDX LIVE` hanya setelah query sukses dan parsed XMLA memuat CellData.

## Lokal
Jalankan `python -m http.server 8911` dari dalam `vercel-site`. Pada server statis lokal, `/api` bukan fungsi Vercel; dashboard otomatis fallback ke snapshot. Untuk menguji API gunakan Node.js test mock pada `tests/` atau `vercel dev` dengan project terhubung.
