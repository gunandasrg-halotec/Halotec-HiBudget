# Isu — Keputusan kecil Sprint 3 yang perlu dikonfirmasi pemilik produk

**Untuk** : Arsitek · Pemilik produk · **Dari** : sesi Claude Code (Sprint 3, US-22…US-27)
**Tanggal** : 2026-12-13
**Acuan** : Mockup v1.0 `P.tahunan` (`capexTab`, `lrTab`, tombol kepala) · PRD v1.0 FR-12, K-24, K-26 · SRS v1.0 API-15, API-16, ENT-27, BR-02
**Status** : Terbuka
**Memblokir** : Tidak — semua sudah dikerjakan dengan pilihan di bawah; mudah diubah.

## 1. Salin dari realisasi: pendapatan masuk kategori apa? (US-25)

Realisasi Jurnal (ENT-27) per akun × bulan tidak punya kategori pendapatan, padahal baris
pendapatan wajib berkategori (SRS-S05). **Yang dikerjakan:** pendapatan realisasi ditaruh pada
kategori **Berkontrak**; penyusun lalu memindahkan per sel. **Pilihan lain:** Carry over,
Leads, atau dibagi menurut proyek/invoice (butuh pemetaan proyek, Sprint 8).

## 2. Tombol "Salin dari realisasi tahun lalu" menjadi "Salin dari tahun lalu" (US-25)

Mockup hanya punya sumber realisasi, sedangkan FR-12 meminta dua sumber (anggaran **atau**
realisasi tahun lalu). Tombol diberi label "Salin dari tahun lalu" dan modal memilih sumbernya,
dengan peringatan bahwa nilai ditimpa. **Usulan:** samakan label di mockup.

## 3. Cakupan penimpaan salinan (US-25)

Salinan mengganti **seluruh** baris laba rugi dokumen tahun ini (akun yang tidak ada di sumber
ikut hilang). Akun COA nonaktif atau kelompok dilewati dan disebutkan. **CAPEX dan nilai
proyek tidak disalin** karena melekat pada item/proyek tahun berjalan.

## 4. Pindah kategori proyek ikut terkunci saat dokumen diajukan/ditutup (US-27)

Kategori proyek menentukan rincian pendapatan (K-26, FR-04a). API kini menolak pindah kategori
(409 ERR-03) selama anggaran tahunan diajukan atau ditutup, sama seperti nilai proyek.

## 5. Penanda penyesuaian setelah Berlaku di Log Audit (US-27)

Setiap perubahan nilai pada dokumen **berlaku** diberi akhiran ringkasan audit
"— penyesuaian setelah Berlaku (K-24)" agar mudah disaring. Mockup tidak menunjukkan bentuknya.

## 6. Hak sunting tab CAPEX (US-22)

Mengikuti mockup `capexTab`: hanya Asisten Manajer Finance / Super User yang mengisi sel CAPEX;
staf hanya melihat. API baru `PATCH /annual/:year/capex` belum bernomor di SRS (usul: tambahkan
sebagai bagian API-08 atau API baru).

## Keputusan

<diisi arsitek/pemilik produk>
