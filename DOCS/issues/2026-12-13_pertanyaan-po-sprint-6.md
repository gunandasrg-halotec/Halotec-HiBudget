# Isu Arsitek — Pertanyaan PO dari Sprint 6 (anggaran kas mingguan)

**Untuk** : Arsitek / Pemilik produk · **Dari** : sesi Claude Code Sprint 6
**Tanggal** : 2026-12-13
**Acuan** : PRD v1.0 FR-15…FR-23c, BR-13 · SRS v1.0 RUL-14…RUL-18, ENT-21, ENT-22, API-22…API-26
**Status** : Terbuka — tidak memblokir; semua dikerjakan dengan asumsi di bawah
**Memblokir** : Tidak

## Kondisi sekarang

1. **Hitung ganda Januari** (lanjutan butir 1 pertanyaan PO Sprint 5). Pembangkitan Januari
   memakai D2 dari kas tahunan (akrual Desember tahun lalu bila ada, selain itu nol) dan D1 dari
   `ap_open`. Bila keduanya terisi untuk kewajiban yang sama, Januari terhitung dua kali. Belum
   ada keputusan; perilaku kas tahunan dipakai apa adanya.
2. **Pembangkitan ulang menimpa baris turunan** pada dokumen draf, termasuk nilai yang sudah
   diubah pengguna; hanya baris manual buatan pengguna yang dipertahankan. Alternatifnya
   mempertahankan sel yang sudah disunting.
3. **Saldo awal bulan tanpa dokumen bulan sebelumnya** memakai saldo akhir kas tahunan bulan
   itu (K-18); SRS RUL-16 hanya menyebut saldo akhir minggu 4 bulan sebelumnya.
4. **Penanda "di luar anggaran" (RUL-18)** dihitung terhadap total bangkitan baris itu, bukan
   terhadap anggaran tahunan per akun (satu baris D2 mencakup banyak akun).
5. **Ekspor PDF** memakai tata letak sederhana (A4 lanskap, tanpa logo); nama penanda tangan
   tidak dicetak, hanya jabatan dan garis tanda tangan.
6. **Realisasi per minggu** belum ada (Sprint 7); layar hanya menampilkan proyeksi.

## Yang diharapkan dokumen

RUL-14 menyalin nilai bangkitan; RUL-15/16 saldo berantai; RUL-17/18 penanda di luar anggaran;
FR-23 lembar bertanda tangan GAF Manajer. Butir di atas adalah celah yang tidak dijawab dokumen.

## Usulan

Putuskan butir 1 dan 2; selaraskan SRS (kolom `derived_total`, hak mengisi kas mingguan,
pemetaan minggu per sumber baris).

## Keputusan

_(diisi arsitek/pemilik produk)_
