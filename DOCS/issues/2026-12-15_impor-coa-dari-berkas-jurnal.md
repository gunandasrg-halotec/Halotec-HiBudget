# Isu Arsitek — Impor COA dari berkas ekspor Jurnal belum ada di dokumen

**Untuk** : Arsitek · **Dari** : Claude Code
**Tanggal** : 2026-12-15
**Acuan** : PRD v1.0 FR-02, BR-04 · SRS v1.0 ENT-05, ENT-06, API-06 · Mockup `P.akun`
**Status** : Menunggu keputusan
**Memblokir** : Tidak

## Kondisi sekarang
Produksi tidak punya jalan resmi mengisi COA: deploy hanya menjalankan `db:seed` (peran dan Admin),
`seed:jurnal` menolak berjalan di produksi, impor CSV buku besar hanya membuat akun yang punya
transaksi (tanpa kelompok), dan gateway MCP Jurnal belum terbit (RSK-01).

Atas permintaan pemilik produk (2026-12-15, pilihan "Unggah Excel COA di layar Akun"), kode menambah
`POST /accounts/import` dan tombol "Impor COA dari Jurnal" pada layar Daftar Akun. COA tetap salinan
Jurnal (BR-04): impor hanya membaca berkas ekspor Daftar Akun dari Jurnal, tidak menghapus akun, dan
tidak mengubah lokasi akun yang ada.

Aturan kelompok juga diperbaiki: baris tanpa indentasi yang tidak punya anak berindentasi dan bukan
induk menurut pola kode (mis. `5-40000 Income Tax (PPh 22/23)`, realisasi 2026 ± Rp 819 jt) sekarang
akun rinci yang dapat dianggarkan; sebelumnya ditandai kelompok sehingga tersembunyi dari Daftar Akun.

## Yang diharapkan dokumen
Backlog US-14: "Akun hanya-baca … Data awal dari `data/jurnal_chart_of_accounts_2026-12-12.xlsx`".
Mockup `P.akun` tidak memuat tombol impor.

## Usulan
1. Tambahkan tombol impor COA ke mockup `P.akun` dan FR/API terkait di PRD/SRS.
2. Tetapkan apakah akun yang tidak lagi ada di ekspor Jurnal perlu dinonaktifkan (`is_active = false`);
   sekarang dibiarkan dan hanya disebut di pratinjau.

## Keputusan
<diisi arsitek/pemilik produk>
