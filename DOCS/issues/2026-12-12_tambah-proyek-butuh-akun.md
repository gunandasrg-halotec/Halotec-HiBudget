# Isu Web — Modal "Tambah proyek" di mockup tidak memilih akun pendapatan

**Untuk** : Arsitek · Pemilik produk · **Dari** : sesi Claude Code (US-15)
**Tanggal** : 2026-12-12
**Acuan** : Mockup v1.0 modal `addProj`, `P.proyek` kolom Akun · SRS v1.0 ENT-07 `revenue_account_id` · FR-04a
**Status** : Terbuka
**Memblokir** : Tidak

## Kondisi sekarang

Modal mockup hanya meminta Nama proyek, Kategori pendapatan, dan Produk di Jurnal. Tabel
proyek di mockup menampilkan kolom **Akun**, ENT-07 mewajibkan `revenue_account_id`, dan
FR-04a menyatakan nilai anggaran proyek berpindah "pada akun yang sama". Tanpa akun, proyek
tidak dapat dianggarkan.

## Yang dikerjakan

Modal Tambah proyek diberi satu isian tambahan **Akun pendapatan** (pilihan dari akun
pendapatan COA), diletakkan setelah Kategori. Isian lain tetap seperti mockup.

## Usulan

Tambahkan isian Akun pendapatan pada modal `addProj` di mockup.

## Keputusan

<diisi arsitek/pemilik produk>
