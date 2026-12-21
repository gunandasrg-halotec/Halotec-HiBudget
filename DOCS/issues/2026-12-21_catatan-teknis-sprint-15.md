# Catatan teknis Sprint 15 (US-92 … US-100)

Dibuat dari repositori kode; dokumen acuan (SRS, PRD, Mockup) tidak diubah.

## 1. Penyimpanan HPP: `project_amount`, bukan kolom `source`
SRS (rev. 21) mengusulkan `annual_budget_line.source` (`proyeksi` | `manual`). Backlog US-92 butir 2
mengizinkan pendekatan lain. Dipilih kolom `project_amount`: `amount` tetap nilai efektif yang dibaca
Laba Rugi, Anggaran Kas, Anggaran vs Realisasi, Dasbor, dan ekspor tanpa perubahan; HPP umum =
`amount − project_amount`. Satu baris per akun × bulan sehingga kunci unik yang ada tidak berubah.
Menulis ulang proyeksi = kurangi `project_amount` lama, tambah yang baru, dalam satu transaksi.

## 2. Keputusan atas pertanyaan terbuka
- K1: hak `ubah_hpp_proyek` untuk AMF, GAF, dan Direktur. K2: draf HPP lama dipertahankan sebagai HPP umum.
- K5: kolom margin ada di Proyek & Kategori dan laporan Penjualan; Dasbor tidak berubah.

## 3. Kode proyek lama
Proyek bergaya `P-27-xx` tidak diubah otomatis (client/jenis belum diketahui). Kode berubah saat client
dan jenis dilengkapi lewat edit proyek, selama belum ada transaksi bertag. Data uji dapat dikosongkan dengan
`pnpm -F api db:kosongkan`.

## 4. Realisasi per proyek dibaca dari buku besar, bukan daftar invoice/biaya
Tag transaksi sudah ada pada baris buku besar (`general_ledger`, kolom `tags`), termasuk biaya dari tagihan
pembelian dan jurnal umum. Karena itu ENT-29 diisi dari baris akun 4-*, 5-* (kecuali 5-4*), dan 6-*; jumlah
penjualan otomatis tanpa PPN (PPN ada di akun lain). Kolom `kind` memakai `penjualan` | `biaya` (SRS menyebut
`invoice` | `cost`). Margin realisasi memakai seluruh biaya bertag (HPP dan beban) sesuai RUL-38; kolom "HPP
realisasi" menampilkan bagian akun 5-*. Pemetaan produk (K-16) tetap berjalan untuk invoice tanpa tag
(laporan Penjualan), tetapi margin realisasi hanya dari transaksi bertag.

## 5. Tidak dapat dijalankan di lingkungan pengerjaan
- Spesifikasi e2e yang memakai Testcontainers/Docker langsung (`audit`, `auth`, `kesehatan`, `pengguna`,
  `undangan`, `setel-ulang`, `seed*`) tidak dapat dijalankan di sandbox; perlu dijalankan di CI.
- Perbandingan visual dengan Mockup rev. 7 pada 1440 px belum dilakukan.
- Format tag ketika ada banyak tag pada satu baris diasumsikan dipisah koma/titik koma; belum dicek terhadap
  data produksi (RSK-12). Layar Sinkronisasi menampilkan tag apa adanya agar mudah dicocokkan.
