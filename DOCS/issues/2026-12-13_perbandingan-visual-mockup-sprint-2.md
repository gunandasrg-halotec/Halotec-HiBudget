# Perbandingan visual layar Sprint 2 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-13 … US-20 (DoD perbandingan visual, dibawa dari handover Sprint 2 → 3)
- **Status**: Ditutup untuk yang diperbaiki; butir 5–7 dicatat untuk PO.

Cara: API dan web dijalankan lokal dengan `seed:jurnal` + `seed:dev`, tahun 2027 dibuat dan
diisi lewat API (empat akun pendapatan, dua proyek, tiga item CAPEX). Tiap layar ditangkap
sebagai Asisten Manajer Finance pada 1440×1000 dan disandingkan dengan `P.*` mockup pada peran
yang sama.

## Diperbaiki

1. **Satuan angka (SRS-U07).** Tab Pendapatan, Proyek & Kategori, dan Item Aset CAPEX
   menampilkan Rupiah penuh; mockup dan SRS-U07 memakai **juta rupiah satu desimal**. Kini
   tampil dan diisi dalam juta (`formatJutaRp`, `isianJuta`, `rupiahDariJuta` di
   `packages/shared/src/uang.ts`); penyimpanan tetap rupiah penuh dua desimal (SRS-A06).
   Sel yang tidak diubah tidak dikirim ulang, sehingga pembulatan tampilan tidak mengubah data.
2. **Cip kode acuan** di kepala layar: tebal 600, latar `#fafafb`, garis `#dcdde1`, warna
   `#55565d` seperti `.refs span` mockup.
3. **Aturan Waktu Kas**: kartu Penerimaan berada di bawah Pengeluaran (kolom kiri) dan kartu
   Cara kerja di kolom kanan, sesuai `grid g21` mockup; kolom Nilai ditambahkan pada Penerimaan
   (terisi setelah anggaran kas tahunan, Sprint 5).
4. Keterangan Anggaran Tahunan menyebut "Angka dalam jutaan Rupiah" seperti mockup.

## Dibiarkan (sudah diputuskan atau di luar Sprint 2)

5. **Daftar Akun — kolom Kelompok** menampilkan kategori akun Jurnal (`INCOME`,
   `COST OF SALES`), sedangkan mockup menampilkan akun induk (mis. *Purchasing*). Berkas COA
   Jurnal yang diterima tidak memuat kolom induk; lihat `2026-12-12_temuan-berkas-ekspor-jurnal.md`.
   Pertanyaan PO: perlukah ekspor COA dengan kolom akun induk?
6. **Daftar Akun — Lokasi** berupa pilihan bagi Asisten Manajer Finance/Admin (FR-05a, US-14),
   mockup hanya menampilkan cip. Disengaja.
7. **Tahun Anggaran** menampilkan saldo kas awal dalam Rupiah penuh dan kolom tambahan saldo
   (US-13, `2026-12-12_hak-tahun-anggaran.md`). Saldo kas ditampilkan dalam juta bersama
   anggaran kas tahunan (Sprint 5).
