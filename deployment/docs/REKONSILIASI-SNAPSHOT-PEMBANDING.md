# Rekonsiliasi Snapshot Pembanding vs DW Canonical

Tanggal: 2026-12-20 (diperbarui 2026-12-22). Sumber DW: `adventureworks_dw_fp_final` (akun SELECT-only).
File pembanding: `KEL02-PEMBANDING-SNAPSHOT.csv` (341 baris, di Downloads; hanya pembanding tambahan).

## Kesimpulan
CSV pembanding adalah **arsip snapshot lama yang tanggalnya bergeser +1 hari**, bukan DW live.
Setelah snapshot diregenerasi dari DW canonical pada 2026-12-22, angka 2013 snapshot
**sama dengan CSV** dan keduanya cocok dengan DW; pergeseran +1 hari pada CSV hanya
memindahkan baris di batas tahun/bulan, bukan mengubah total.

- Snapshot rilis saat ini (`snapshot-anonymized.json`, dibuat 2026-12-22 dari DW canonical) **cocok persis** dengan DW:
  2013 = 12.584 pesanan / 10.732.127,3300.
- CSV: 2013 = 12.584 pesanan / 10.732.127,3300.
- Snapshot lama (2026-12-17, tanggal bergeser) melaporkan 2013 = 12.636 pesanan / 10.761.913,8829.

## Bukti per transaksi (batas tahun)
DW per 31 Desember:

| Tahun | Pesanan 31 Des | Nilai 31 Des |
|---|---|---|
| 2011 | 6 | 18.590,4482 |
| 2012 | 10 | 19.623,8971 |
| 2013 | 62 | 49.410,4500 |

Jika arsip bergeser +1 hari (tanggal arsip = tanggal asli + 1), maka:

| Tahun | CSV | DW | Rumus | Hasil |
|---|---|---|---|---|
| 2011 | 1.201 | 1.207 | 1207 - 6 | 1201 |
| 2012 | 2.743 | 2.747 | 2747 - 10 + 6 | 2743 |
| 2013 | 12.584 | 12.636 | 12636 - 62 + 10 | 12584 |
| 2014 | 11.131 | 11.069 | 11069 + 62 | 11131 |
| Total | 27.659 | 27.659 | - | 27659 |

Nilai juga cocok: 2011 -18.590,4482; 2012 -1.033,4489; 2013 -29.786,5529; 2014 +49.410,4500.

## Bukti batas bulan (PB-01)
- CSV puncak: 2014-05 = 1.951.195,90 (2.232 pesanan).
- DW Mei 2014 = 1.908.059,49 (2.218 pesanan); 30 Apr = 44.650,70 (48); 31 Mei = 1.514,29 (34).
- 1.908.059,49 - 1.514,29 + 44.650,70 = 1.951.195,90 dan 2.218 - 34 + 48 = 2.232. Cocok.
- Puncak tetap Mei 2014, tetapi nilainya yang benar adalah 1.908.059,49.

Pesanan 43697 pada DW bertanggal 2011-05-31 (CSV 2011-05-32 setara 2011-06-01, konsisten dengan +1 hari pada arsip lama; DW canonical berada pada 2011-05-31..2014-06-30).
Tidak ada pesanan yang tersebar di lebih dari satu tanggal (0 kasus), jadi pergeseran ini
hanya berpengaruh pada batas periode, bukan pada isi pesanan.

## Angka yang cocok persis (CSV vs DW)
- PB-02: Bikes 28.318.144,6507; Road Bikes 14.520.584,0363; produk 784 Mountain-200 Black, 46 = 1.373.469,5482.
- PB-03: pelanggan 12301 = 13.295,38 dengan 5 pesanan (ID anonim; bisa berbeda setelah regenerasi).
- PB-04: Australia 9.061.000,5844 / 6.718 pesanan; grup North America 11.367.634,3729.
- PB-05: tarif positif 2.151 detail / 2.051.070,1382; estimasi 48.530,236564; diskon tarif transaksi 0.
- PB-06: tanpa referensi 14.860 pesanan / 33.400 detail; dengan referensi 12.799 pesanan; AUD, GBP, CAD, DEM, FRF.
- PB-07: XRQ - TRUCK GROUND 27.659 pesanan.
