# Perbandingan visual layar Sprint 7 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-51 (layar Sinkronisasi Jurnal) dan US-52 (kartu pemetaan produk)
- **Status**: Ditutup untuk yang diperbaiki; butir 1–5 dicatat untuk PO.

Cara: API dan web dijalankan lokal (`db:seed`, `seed:jurnal`, `seed:dev`), `JURNAL_SUMBER`
bawaan (tiruan), pg-boss aktif. Tahun 2027 dibuat Berlaku, kas Januari Ditutup, Februari
Disetujui, Maret Diajukan, lalu salinan realisasi ditarik dari tiruan dengan tanggal 5 Apr 2027
(`SalinanRealisasiService.tarik`). Layar `#/sync` sebagai Asisten Manajer Finance ditangkap pada
1440 px (berkas proyek `sprint7-visual/01-sinkronisasi-jurnal.png`) dan dibandingkan dengan
`P.sync` pada mockup. Perbandingan dilakukan terhadap kode mockup; tangkapan layar mockup
sendiri tidak diambil. Tangkapan diambil sebelum perbaikan rata kanan kolom angka (butir
diperbaiki di bawah).

## Sama dengan mockup

Judul "Sinkronisasi Jurnal" dengan cip kode FR-30, FR-36, FR-36a, FR-37, K-03, K-27; tombol
aksi di kanan atas ("Impor CSV buku besar", "Sinkronkan sekarang"); tiga kartu KPI (Sumber data
realisasi, Pembaruan terakhir, Periode realisasi tercakup) dengan garis merek di atas; catatan
merah saat MCP tidak tersedia dan teks FR-37; tabel "Data yang dipakai HiBudget"; kartu langkah
impor CSV; tombol Sinkronkan hanya untuk peran berhak.

## Diperbaiki

- Kolom angka (Tersimpan, Invoice, Nilai) kini rata kanan dan bertabular-nums.
- Keterangan jadwal tidak lagi memakai huruf kecil ("wib" → "WIB").

## Berbeda, dicatat untuk PO

1. **Tabel "Data yang dipakai"** menampilkan jumlah baris tersimpan di basis data, bukan
   "Terakhir / sumber" per jenis data seperti mockup. Satu `sync_run` hanya mencatat satu waktu,
   jadi waktu per jenis data tidak ada.
2. **Riwayat sinkronisasi** (waktu, pemicu, periode, oleh, hasil) ditambahkan; mockup hanya
   memuat riwayat impor CSV. Sinkron terjadwal ditampilkan sebagai "Terjadwal 06:00", oleh
   "Sistem".
3. **Impor CSV buku besar** (FR-36a) ditandai R2 di PRD: tombol dan kartu langkah tampil tetapi
   tombolnya nonaktif dengan keterangan "R2 — ditunda". Mockup menampilkannya aktif.
4. **Kartu "Pemetaan produk Jurnal → proyek"** (US-52) tidak ada di mockup. Ditambahkan di
   bawah riwayat agar invoice tanpa pemetaan (SRS-I06, RSK-03) terdaftar dan dapat dipetakan
   Asisten Manajer Finance. Mohon mockup disesuaikan bila bentuk ini diterima.
5. **Chip "Jurnal: sinkron …" di bilah atas** masih diambil dari kesiapan API (Sprint 1), bukan
   dari `GET /sync/status`, karena status itu hanya terbuka bagi GAF Manajer, Asisten Manajer
   Finance, dan Admin. Perlu keputusan hak lihat status bagi peran lain sebelum dasbor
   (US-53) memakainya.
