# Vercel: Kelompok 02

Proyek Vercel yang sudah ada: `viviovilalas-projects/kel02-online-sales-dashboard`
(alias `https://kel02-online-sales-dashboard.vercel.app`). Sembilan halaman dipertahankan.

## Mode data

Dashboard mendukung tiga mode:
1. **Snapshot** (fallback) - `assets/data/snapshot-anonymized.json` yang sudah dianonimkan.
2. **Live MySQL API** - `api/dashboard.php`, `api/orders.php` di origin LXC (di balik Cloudflare Access).
3. **Native Mondrian** - JPivot melalui `/mondrian/` di origin yang sama.

## Aturan keamanan

- Tidak ada kredensial di JavaScript klien.
- Tidak ada proxy anonim ke MySQL/Tomcat.
- Tidak ada hostname fiktif: hanya host yang benar-benar terkonfigurasi.
- API hanya dapat diakses melalui Access; origin tidak pernah publik langsung.

## Deploy

```bash
vercel --cwd vercel-site        # preview
vercel --cwd vercel-site --prod # produksi (butuh otorisasi pemilik)
```

Untuk menunjuk API live, set variabel lingkungan proyek (bukan di kode klien) ke
origin publik yang dilindungi Access, lalu uji setiap halaman setelah deploy.
