# Keamanan: Kelompok 02

## Model ancaman & kontrol

- **Isolasi jaringan**: MySQL (3306), Tomcat (8080) dan PHP-FPM (9000) hanya mendengarkan
  loopback. Satu-satunya origin web adalah Caddy di `127.0.0.1:8081` (`bind 127.0.0.1`).
- **Host allowlist**: Caddy menolak Host header asing (403). API juga memeriksa Host
  dan `REMOTE_ADDR` (loopback).
- **Autentikasi OLAP**: Tomcat memakai FORM auth; semua path non-allowlist (manager,
  host-manager, mdxquery, xmla, examples, docs) di balik login, tidak pernah terbuka.
- **Allowlist query**: JPivot testpage hanya menerima Q0-Q7 (`kel02-0[0-7]_query`).
- **Akun non-root**: `kel02-web`, `kel02-olap`, `kel02-db` (nologin) dengan unit systemd
  terpisah, hardening (ProtectSystem, NoNewPrivileges, Resource limits).
- **Secret**: `/opt/kel02-dwo/private` mode 751 root:root; subdirektori per layanan 750;
  file secret mode 400 milik akun yang memakai. Tidak pernah dicetak atau di-commit.
- **Database**: akun aplikasi read-only (`kel02_local_olap_ro`) dengan objek yang
  diizinkan; view INVOKER; data pelanggan dipseudonymisasi di server. Level JPivot
  `Pelanggan` memakai `dim_customer_public.customer_pseudonym`, bukan `customer_name`
  (lihat `docs/TEMUAN-PRIVASI-PELANGGAN.md`).
- **API**: hanya empat entry point PHP (`/api/dashboard.php`, `/api/orders.php`,
  `/api/olap/live-status`, `/api/pb.php`); sumber PHP tidak pernah disajikan statis; CSRF via
  `Sec-Fetch-Site`; parameter divalidasi; tidak ada PII di respons.
- **Dependensi**: FOP 0.94 PrintServlet (CVE-2017-5661) dihapus; scan OSV terlampir di
  `security/osv-dependency-scan.json`.

## Gate wajib sebelum publikasi

```bash
bash /opt/kel02-dwo/current/scripts/security-gate.sh
bash /opt/kel02-dwo/current/scripts/regression-test.sh
```

`security-gate.sh` harus PASS sebelum dashboard dipublikasikan. Deployment tetap
`STAGING ONLY - DEPLOYMENT BLOCKED - DO NOT PUBLISH` sampai gate produksi lulus.

## Pelaporan

Jangan menempelkan kredensial di issue/chat. Laporkan ke pemilik proyek dengan
langkah reproduksi dan dampak.
