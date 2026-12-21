# Cloudflare Tunnel & Access: Kelompok 02

Reuse tunnel yang SUDAH ADA di LXC `ildsrv`. Jangan membuat tunnel baru, jangan
mengubah firewall, jangan mengekspos MySQL (3306), Tomcat (8080) atau PHP-FPM (9000).

## Origin

- Caddy mendengarkan hanya `127.0.0.1:8081` (`bind 127.0.0.1`).
- Tunnel mengarahkan hostname publik ke `http://127.0.0.1:8081`.
- Caddy menolak Host header asing (403); hanya host publik terkonfigurasi,
  `localhost` dan `127.0.0.1` yang diterima.

## Langkah (setelah instalasi di LXC lulus gate)

1. Di Zero Trust Dashboard: Networks > Tunnels > tunnel yang ada > Public Hostname.
2. Tambahkan hostname (mis. `dwo.<domain>`):
   - Service: `HTTP`
   - URL: `127.0.0.1:8081`
   - Jangan tambahkan route untuk 3306, 8080 atau 9000.
3. Access > Applications > Add application (Self-hosted):
   - Domain: hostname di atas.
   - Policy: allow hanya email/akun pemilik Kelompok 02.
4. Uji: akses hostname dari luar harus menampilkan login Access; setelah lolos,
   dashboard tampil. `/olap/view.jsp?query=mondrian` tetap meminta login FORM Tomcat.

## Verifikasi lokal

```bash
bash /opt/kel02-dwo/current/scripts/verify-cloudflare-readiness.sh
```

Skrip ini hanya membaca konfigurasi lokal (origin, host allowlist, header keamanan,
bindings loopback) dan TIDAK mengubah Cloudflare.

Catatan: perubahan Cloudflare memerlukan otorisasi pemilik; jangan mengubah route
yang sudah ada.
