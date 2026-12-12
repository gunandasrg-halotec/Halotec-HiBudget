# Isian nilai anggaran proyek (US-16)

- **Tanggal**: 2026-12-12
- **Cerita**: US-16 (FR-04a, BR-10, BR-11, K-26, ENT-09, API-07)
- **Status**: Terbuka — untuk konfirmasi PO; pekerjaan berlanjut memakai asumsi di bawah.

## Temuan

1. FR-04a menyebut "tiap proyek memiliki akun pendapatan dan nilai anggaran per bulan", tetapi
   mockup v1.0 tidak punya tempat mengisi nilai itu — `P.proyek` hanya menampilkan
   `Nilai anggaran 2027` hasil alokasi ilustrasi. Ditambahkan:
   - titik akhir `PATCH /projects/:id/budget` `{ year, bulan[12] }` (di bawah API-07, yang di
     SRS hanya menyebut `GET/POST/PATCH /projects` dan `PATCH /projects/:id/category`);
   - angka di kolom **Nilai anggaran** menjadi tautan (hanya bagi Asisten Manajer Finance /
     Direktur) yang membuka modal dua belas bulan.
2. Nilai proyek adalah **rincian** anggaran kategori × akun, bukan sumbernya: mengisi nilai
   proyek tidak mengubah tab Pendapatan. Selisihnya tampil sebagai **Belum dirinci per proyek**
   pada tabel ringkasan (FR-04a). Selisih dapat negatif bila nilai proyek melebihi anggaran
   kategori; tidak ditolak.
3. Saat kategori diubah, nilai proyek dipindahkan dari baris kategori lama ke kategori baru
   pada akun pendapatan proyek, bulan per bulan (seperti `projKat` di mockup). Baris kategori
   lama boleh menjadi negatif bila sebelumnya diisi lebih kecil dari nilai proyek.
4. Mengganti akun pendapatan proyek (`PATCH /projects/:id`) tidak memindahkan nilai antarakun.

## Pertanyaan untuk PO

- Perlukah nilai proyek dibatasi agar tidak melebihi anggaran kategori pada akun yang sama?
- Bila akun pendapatan proyek diganti, apakah nilainya harus ikut pindah akun?
