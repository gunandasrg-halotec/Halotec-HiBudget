# Perbandingan visual layar Sprint 6 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-42 … US-46 (layar Anggaran Kas Mingguan)
- **Status**: Ditutup untuk yang diperbaiki; butir 1–6 dicatat untuk PO.

Cara: API dan web dijalankan lokal (`db:seed`, `seed:jurnal`, `seed:dev`). GAF Manajer membuat
tahun 2027 (saldo awal kas Rp 2.350 jt); Asisten Manajer Finance menarik piutang & hutang dari
Jurnal (API-21), membangkitkan kas Januari (API-23), dan menambah satu baris manual. Layar
`#/kas` ditangkap pada 1600 px (berkas proyek `sprint6-visual/01-kas-mingguan-januari-2027.png`)
dan dibandingkan dengan `P.kas`, `buildKas`, dan `kasTotals` pada mockup. Perbandingan dilakukan
terhadap kode mockup; tangkapan layar mockup sendiri tidak diambil.

## Sama dengan mockup

Judul "Anggaran Kas Mingguan 2027" dan cip kode acuan; dua belas tab bulan dengan titik status;
cip status, cip "Versi 1", dan teks persetujuan paralel; catatan menurut status (draf, diajukan,
disetujui, ditutup, dikembalikan dengan catatan); tabel A saldo awal, B penerimaan, C kas
tersedia, D pengeluaran, E saldo akhir dengan kolom Mg 1–4, Total bulan, Dari kas tahunan,
Selisih; penanda sumber ANGGARAN/JURNAL/MANUAL; sel kuning bila total berbeda dari nilai turunan;
baris manual "di luar anggaran"; tombol Ajukan, Tutup anggaran, Buka kembali, Setujui, Tolak.

## Berbeda, dicatat untuk PO

1. **Kolom Total bulan pada baris C (Total kas tersedia)** memakai nilai minggu 4; mockup
   menjumlahkan keempat minggu, yang tidak bermakna karena saldo awal minggu dihitung berulang.
2. **Pembagian minggu baris turunan** (US-43). Mockup memakai angka tetap; SRS RUL-14 hanya
   menyebut "dipetakan ke minggu menurut `timing`". Dipakai: B1 menurut tanggal jatuh tempo
   piutang (di luar bulan itu → minggu 1); B2 menurut aturan penagihan kategori; bunga B3 minggu
   4; D1 minggu 2; D4 dan baris manual B3 minggu 3 dan 2; D2/D3 menurut Aturan Waktu Kas.
3. **Baris manual dari kas tahunan (B3/D4)** dibawa ke kas mingguan sebagai baris `MANUAL`
   tetapi **tidak** ditandai "di luar anggaran" karena sudah ada di rencana kas tahunan; baris
   yang ditambah langsung pada kas mingguan selalu ditandai (RUL-17).
4. **Kolom `derived_total` ditambahkan pada ENT-21** (`monthly_cash_line`). SRS tidak
   menyebutnya, padahal kolom "Dari kas tahunan" dan "Selisih" (BR-13) membutuhkan nilai
   bangkitan yang disalin (RUL-14). Mohon SRS disesuaikan.
5. **Hak `isi_anggaran_kas`** (Asisten Manajer Finance) ditambahkan; SRS §6.2 hanya memuat "Mengisi
   anggaran kas tahunan". Penyuntingan setelah Disetujui tetap Asisten Manajer Finance (K-21);
   Direktur sebagai Super User juga dapat (K-31).
6. **Tombol "Bangkitkan dari kas tahunan"** dan **Ekspor PDF / Ekspor Excel** (dua tombol,
   mockup satu "Ekspor / cetak") serta pembuatan dokumen lewat tombol "Buat anggaran kas" pada
   bulan yang belum ada tidak tergambar di mockup. Pembuatan dokumen otomatis membangkitkan baris
   (RUL-14).
