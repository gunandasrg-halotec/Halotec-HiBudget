# Pertanyaan dan asumsi untuk Pemilik Produk — Sprint 8

- **Tanggal**: 2026-12-13
- **Cerita**: US-53…US-60, US-63
- **Status**: Terbuka; tidak ada yang memblokir. Semua dikerjakan dengan asumsi di bawah.

## Dasbor (US-53…US-55)

1. **Bulan terealisasi memakai dua gerbang.** Akrual (pendapatan, biaya) mengikuti gerbang tahun (BR-25); omzet dan saldo bank mengikuti gerbang kas per bulan (BR-22). Bulan yang akrualnya tampil tetapi kas belum Disetujui menampilkan omzet/saldo bank "—". Mockup memperlakukan keduanya sama. Sesuai?
2. **Hak lihat Dasbor** memakai `lihat_anggaran`, tanpa pembatasan cakupan: Staff Finance melihat angka seluruh perusahaan. Perlu dibatasi?
3. **Pemilih tahun** belum ada; Dasbor dan laporan memakai tahun aktif.
4. **Invoice/kas tanpa pemetaan produk** tampil pada baris "Belum terpetakan ke proyek" (tidak ada di mockup, RSK-03).
5. **Kelompok akun** HPP/Operasional mengikuti `account_group` hasil impor Jurnal, bukan daftar tetap mockup.
6. **Proyeksi saldo kas** memakai dokumen kas bulanan bila ada, selain itu saldo akhir kas tahunan (K-18).
7. **Status tahunan** pada kartu Status dokumen memakai status mentah (Draf/Diajukan/Berlaku/Ditutup), bukan tahap "Menunggu GAF/Direktur".
8. Omzet dengan tahun invoice tak dikenal dihitung ke "tahun ini" (RUL-27); belum ditampilkan terpisah.
9. Chip "Jurnal: sinkron …" bilah atas belum memakai `GET /sync/status` (hak lihat status peran lain belum diputuskan, lihat pertanyaan Sprint 7).

## Anggaran vs Realisasi (US-57)

10. Akun tanpa anggaran tetapi berrealisasi: serapan "—" (pembagi nol), realisasi tetap tampil.
11. Hak `lihat_laporan` (Direktur, GAF Manajer, AMF, AMA) mengikuti menu mockup; kemampuan baru di `hak.ts`.

## Pendapatan (US-58)

12. Piutang per kategori kumulatif dari 0 dalam rentang (seperti mockup); piutang awal tahun hanya pada baris total.
13. Kas per kategori hanya untuk pembayaran invoice tahun ini yang terpetakan; pembayaran invoice tahun lalu hanya muncul di Omzet.
14. Tabel memakai 12 kolom bulan (mockup hanya Jan–Mar).
15. Kolom "% thd anggaran" tanpa warna K-23 (seperti mockup).

## Laporan Kas Mingguan (US-59)

16. **Realisasi per baris dan per minggu** tidak dapat diturunkan dari salinan `real_*` (tidak ada kas per akun per tanggal). Yang tampil: penerimaan per minggu (`real_payment`), saldo awal/akhir dari `real_bank_balance`, dan pengeluaran bulan = saldo awal + penerimaan − saldo akhir (termasuk transfer antar rekening). Selebihnya "—". Perlukah ekspor kas keluar per tanggal dari Jurnal?
17. Kolom realisasi pada layar Anggaran Kas Mingguan (FR-23b) belum ditambahkan karena alasan yang sama.
18. Proyeksi memakai dokumen kas apa pun statusnya; realisasi hanya bila Disetujui/Ditutup.

## Ekspor (US-60)

19. XLSX memuat rupiah penuh bertipe angka; PDF dalam juta rupiah seperti layar. Laporan kas mingguan diekspor sebagai satu tabel lebar tanpa warna selisih.
20. Ekspor laporan tanpa kolom tanda tangan/logo; Dasbor tidak punya ekspor (FR-42 hanya menyebut laporan). Perlu?

## Pengingat (US-63)

21. Satu pengingat per dokumen per penyetuju per masa tunggu (tanpa pengulangan). Perlu diulang tiap 2 hari kerja?
22. Hari kerja = Senin–Jumat WIB; hari libur nasional belum dikenali (belum ada tabel).
