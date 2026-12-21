# evidence/

Berkas bukti (healthcheck JSON, security gate, regresi) hasil instalasi disimpan
di sini saat runtime oleh skrip paket. Direktori ini sengaja dikirim bersama
paket agar struktur wajib `verify-package.sh` selalu lengkap; bukti lingkungan
nyata tidak disimpan di Git dan tidak boleh memuat rahasia, HAR mentah, cookie
atau body login.

Lihat `DEPLOYMENT-STATUS.md` dan `docs/FINAL-ACCEPTANCE.md` untuk daftar bukti
yang harus dikumpulkan per lingkungan (Windows lokal, Ubuntu uji, LXC aktual).
