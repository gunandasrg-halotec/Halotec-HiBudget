# Pertanyaan dan asumsi untuk Pemilik Produk — Sprint 9

- **Tanggal**: 2026-12-13
- **Cerita**: US-64…US-67
- **Status**: Terbuka; tidak ada yang memblokir. Semua dikerjakan dengan asumsi di bawah.

## Impor CSV buku besar (US-64…US-66)

1. **Baris identik bukan galat.** Berkas nyata (30/11/2026) memuat 15 baris yang identik pada (tanggal, jenis, nomor, akun, keterangan, nilai) namun tetap seimbang; itu transaksi sah. Baris ganda hanya **peringatan**, tetap dihitung. Bila ekspor digabung dari dua unduhan, pengguna perlu memeriksanya sendiri. Perlu dijadikan galat atau dibuang otomatis?
2. **Akun tidak dikenal = peringatan**, bukan galat: akun ditambahkan ke daftar akun saat impor diterapkan (seperti sinkron MCP). Tanpa ini impor mustahil pada basis data tanpa COA.
3. **Periode** dipilih pengguna (bawaan terdeteksi dari tanggal transaksi pertama–terakhir) dan **seluruh bulan pada periode ditimpa**, termasuk bulan pertama/terakhir yang mungkin tidak lengkap. Peringatan muncul bila transaksi terakhir > 7 hari sebelum akhir bulan. Satu berkas = satu tahun.
4. **Gerbang tetap berlaku** (RUL-25): impor hanya menulis bulan tahun Berlaku/Ditutup yang sudah dimulai, dan kas hanya bulan Disetujui/Ditutup (BR-22). Bulan yang tertahan disebutkan di pratinjau.
5. **Invoice dari buku besar tanpa produk/pelanggan.** Pemetaan proyek invoice yang sudah ada dipertahankan menurut nomor invoice saat periode diganti; invoice baru tanpa pemetaan masuk daftar "belum terpetakan" (RSK-02, RSK-03).
6. **CAPEX dari buku besar** = mutasi bersih debit pada akun `1-2xxxx` selain akun akumulasi penyusutan, digabung per tanggal+nomor+akun. Aturan ini belum ada di SRS; mohon dikonfirmasi.
7. **Piutang/hutang terbuka (aging) tidak ditimpa** oleh impor (BR-29); data aging terakhir dari sinkron MCP atau seed tetap dipakai.
8. **Saldo bank** hanya dihitung bila kolom Saldo dipetakan dan berkas memuat baris Saldo Awal; selain itu saldo bank periode itu tidak diganti dan pratinjau memperingatkan.
9. **Rekonsiliasi dengan neraca saldo** (SRS-I08, "bila berkasnya diunggah") belum dikerjakan; hanya keseimbangan debit–kredit total dan per transaksi.
10. **Hak**: memakai `picu_sinkronisasi` (GAF Manajer, Asisten Manajer Finance, Admin; Direktur sebagai Super User), sama dengan FR-36a. Pratinjau hanya dapat dibatalkan pengunggahnya.
11. **Penyimpanan berkas**: isi CSV disimpan di kolom `csv_import.file_content` (bukan sistem berkas, SRS menyebut `file_path`), maksimum 20 MB, agar tidak bergantung pada volume server. Pratinjau yang ditinggalkan dibuang saat dialog ditutup; yang diterapkan disimpan sebagai lampiran impor.
12. **Penanda sumber** (FR-36b) memakai sinkron/impor terakhir yang berhasil: MCP yang berhasil sesudah impor mengambil alih penandaan; data bulan yang tidak ditimpa MCP tetap bersumber CSV pada baris `real_*`-nya. Titik akhir baru `GET /sync/source` (hak `lihat_anggaran`) memberi penanda kepada semua pelihat laporan, dan chip bilah atas kini memakainya (menyelesaikan butir 9 Sprint 8).
13. Titik akhir pendukung tanpa nomor API di SRS: `GET /imports`, `GET /imports/:id`, `PATCH /imports/:id` (pemetaan/periode/profil), `DELETE /imports/:id`, `GET /imports/profiles`, `GET /sync/source`.
14. Batas badan permintaan API dinaikkan menjadi 32 MB (unggahan CSV dikirim sebagai JSON teks); `csv-parse` dan `exceljs` dipindah dari devDependencies ke dependencies karena dipakai kode produksi.

## Excel anggaran tahunan (US-67)

15. **Cakupan Excel = empat tab isian** (Pendapatan, HPP, Beban Operasional, Lain-lain), satu lembar per tab, nilai **rupiah penuh** (layar memakai juta). CAPEX dan Kas Tahunan tidak ikut (nilainya bukan baris akun × bulan sederhana). Perlu?
16. **Impor semua-atau-tidak-sama-sekali**: satu galat menolak seluruh impor. Sel kosong = tidak diubah (bukan nol). Baris diidentifikasi dari kode akun + kategori; nama dan kolom lain diabaikan.
17. **Hak per baris** mengikuti SRS-S05: staf hanya akun lokasinya, pendapatan hanya penyusun utama; akun yang belum ada pada anggaran hanya dapat ditambah lewat impor oleh Asisten Manajer Finance (atau Direktur sebagai Super User). Keadaan dokumen sama dengan penyuntingan layar (Draf/Berlaku boleh, Diajukan/Ditutup 409). Log audit: aksi `anggaran_tahunan.impor_excel` dengan ringkasan "Impor Excel — …" (dan penanda penyesuaian setelah Berlaku, K-24).
18. Ekspor dapat diunduh semua pemegang `lihat_anggaran`; tombol Impor hanya tampil bagi yang punya hak isi.
