# Halaman PB: Analysis, Eksplorasi, dan API

Penomoran bisnis **PB-01..PB-07** adalah label utama. **Q** adalah alias teknis lama dan hanya
ditampilkan sebagai rujukan. Sumber tunggal pemetaan: `app/assets/data/pb-registry.json` dan
`app/assets/k02-pb.js` (JS) / `docs/MATRIKS-PERTANYAAN-BISNIS-FINAL.md` (dokumen).

## URL

- `/` - dashboard satu halaman (label PB di navigasi dan kartu jawaban).
- `/analysis` - tujuh kartu PB dengan anchor `#pb-01`..`#pb-07`, masing-masing berisi pertanyaan,
  periode/filter, nilai dan satuan, temuan, rekomendasi serta tautan ke JPivot.
- `/eksplorasi` - penelusuran hierarki snapshot (waktu, produk, pelanggan, wilayah, promosi,
  kurs, pengiriman) dengan tautan balik ke PB dan JPivot.
- `/olap/` - JPivot native; `/olap/index.jsp` mendaftar PB-01..PB-07 beserta alias Q.

## API `q=`

`/api/pb.php?q=<nama>` (Caddy: `@api_pb`) menerima `tren`, `produk_top`, `pelanggan_top`,
`wilayah`, `promosi`, `kurs`, `kirim`, plus filter opsional `year`, `region`, `category`.
Respons memuat `revenue_scaled` (skala 10000), `units`, `orders` dan total filter yang sama.
Label pelanggan selalu pseudonim dari `dim_customer_public`; tidak ada nama atau nomor akun.

## Halaman tanpa server

Analysis dan Eksplorasi membaca snapshot anonim lewat `fetch('/assets/data/snapshot-anonymized.json')`
dan menghitung di browser. Keduanya juga tersedia di hosting statis (Vercel) karena tidak
memerlukan PHP.
