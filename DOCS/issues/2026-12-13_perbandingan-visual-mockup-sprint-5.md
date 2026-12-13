# Perbandingan visual layar Sprint 5 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-35 … US-41 (tab Kas Tahunan pada Anggaran Tahunan)
- **Status**: Ditutup untuk yang diperbaiki; butir 5–9 dicatat untuk PO (lihat juga
  `2026-12-13_pertanyaan-po-sprint-5.md`).

Cara: API dan web dijalankan lokal dengan `db:seed` + `seed:jurnal` + `seed:dev`. Tahun 2027
dibuat lewat API (GAF Manajer, saldo awal kas Rp 2.350 jt), Asisten Manajer Finance menyalin
realisasi 2026 (API-16), menarik piutang & hutang dari Jurnal (API-21, potret 30/11/2026),
menambah tiga rencana invoice per kategori, dan satu baris D4 "Setoran PPN masa" Rp 35 jt per
bulan. Tab Kas Tahunan ditangkap pada 1600×1400 sebagai AMF dengan bagian B1, B2, B3, D1, D2,
D4 terbuka, disandingkan dengan `kasTahunanTab` mockup (peran AMF, bagian yang sama terbuka).
Tangkapan layar di berkas proyek `sprint5-visual/` (`01-…` atas tabel, `02-…` bawah tabel).

## Diperbaiki

1. **Kolom Uraian.** Tab ini tidak punya kolom kode; mockup memakai `.st2.l0` (lekat di kiri
   0). Sebelumnya kolom Uraian lekat pada `left: 84px` sehingga ada celah kosong dan kolom
   Sumber tertimpa saat digulir. Ditambah kelas `.lekat2.kiri0`.
2. **Baris hasil hitung (D2, D3, bunga B3)** tidak lagi digambar abu-abu "terkunci"; mockup
   hanya mengunci baris isian (`RE`) bila tidak boleh menyunting.
3. **Nama bagian yang dapat dibuka** bergaris bawah seperti tautan `tgl()` mockup.
4. **Teks bawaan tahun lalu** disembunyikan bila piutang dan hutang bawaan keduanya nol (tahun
   lalu tanpa rencana kas).

## Sama dengan mockup

Susunan A–F + memo, judul bagian B/D, penanda sumber ANGGARAN/JURNAL/MANUAL beserta teksnya,
kelompok B2 per kategori dengan kotak warna dan "Anggaran pendapatan … · nilai invoice
direncanakan … · selisih …", "+ rencana invoice", "+ baris" D4, baris D2 per Aturan Waktu Kas
dengan nama waktunya, D3 tanpa rincian, memo piutang/hutang, kalimat penutup "Saldo kas
terendah pada …".

## Berbeda, dicatat untuk PO

5. **Tombol "Tarik piutang & hutang dari Jurnal"** tidak ada di mockup (mockup menganggap
   B1/D1 sudah terisi). Diletakkan di baris aksi tab, hanya untuk AMF.
6. **"+ baris" juga di B3** (mockup B3 hanya satu baris manual tetap). Backlog US-38 meminta
   baris dapat ditambah/dihapus.
7. **Tombol ✕ hapus** pada baris manual B3/D4 dan rencana invoice B2 (mockup tidak
   menampilkan; diambil dari pola kas mingguan `delKas`).
8. **Modal rencana invoice** berbeda dari `addInv` mockup (nomor otomatis, pola tertagih
   55/35/10): aplikasi meminta nomor, proyek opsional, bulan terbit, nilai; jadwal awal dari
   aturan penagihan kategori. Modal "+ baris" hanya meminta Uraian (mockup juga nilai & bulan).
9. **Peringatan RUL-06 pada D2** (akun beranggaran tanpa aturan) tampil sebagai teks kecil di
   kolom Sumber; mockup tidak punya teks ini.
