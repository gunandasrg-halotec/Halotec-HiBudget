# Pertanyaan pemilik produk dan penyimpangan spesifikasi — Sprint 4 (alur persetujuan)

- **Tanggal**: 2026-12-13
- **Cerita**: US-28 … US-34, US-61, US-62
- **Status**: Terbuka. Tidak ada yang memblokir; tiap butir sudah dikerjakan dengan pilihan di
  bawah dan dapat diubah bila PO memutuskan lain.

## A. Perlu keputusan PO

1. **Lonceng notifikasi tidak ada di mockup** (US-62). Diletakkan di kepala halaman sebelum blok
   pengguna. Setujui posisinya, atau tambahkan ke mockup sebagai acuan (K-01)?
2. **Tahun aktif setelah ditutup.** Setelah 2027 ditutup, layar pindah ke tahun terbaru yang belum
   ditutup (mis. 2026), sehingga Direktur tidak melihat tombol "Buka kembali" 2027. Perlu pemilih
   tahun di kepala halaman? (lihat `2026-12-13_perbandingan-visual-mockup-sprint-4.md` butir 11)
3. **Penerima notifikasi tutup/buka kembali** tidak disebut spesifikasi. Dipilih: tutup → AMF, GAF
   Manajer, dan Direktur selain pelaku; buka kembali → AMF dan GAF Manajer selain pelaku.
4. **Anggaran kas: penyetuju yang sudah menyetujui tidak dapat lagi menolak** (409), mengikuti
   mockup yang menyembunyikan Tolak setelah kursinya terisi. Perlukah penarikan persetujuan?
5. **Catatan penutupan hanya tersimpan di Log Audit**; ENT-14/ENT-20 tidak punya kolomnya. Tombol
   konfirmasi dialog tutup berlabel "Simpan" (bawaan mockup); "Tutup dan kunci" lebih jelas, tetapi
   perlu perubahan mockup lebih dulu.
6. **Super User tanpa peran Direktur** (bila kelak ada) dapat memutuskan tahap 2 dan membuka
   kembali, mengikuti pintasan `bolehKemampuan` (K-31). Konfirmasi.
7. **Kotak Persetujuan**: tahun yang sudah ditutup tidak tampil; AMF melihat seluruh dokumen kas
   draf (mockup hanya bulan berjalan); bila tidak ada yang menunggu pengguna, dokumen pertama
   menurut tahun naik terpilih — sebaiknya dokumen yang sedang berproses?
8. **Setelah ditolak**, `submitted_at/by` dipertahankan (penyusun tetap diketahui); ringkasan API
   masih membawa tanggal pengajuan lama.
9. **Buka kembali mengosongkan `closed_at/by`**; penutupan sebelumnya tetap ada di Log Audit dan
   Riwayat keputusan.

## B. Penyimpangan dari SRS (perlu disesuaikan di SRS oleh arsitek)

10. **Pengiriman surel berjalan langsung** setelah transaksi, belum lewat pekerjaan pg-boss (API-37);
    pg-boss belum terpasang. Kegagalan kirim tercatat `gagal` tanpa percobaan ulang; lonceng tetap
    terisi sebagai jalur cadangan.
11. **Undangan dan setel ulang kata sandi**: bila SMTP dikonfigurasi dan gagal, API kini menjawab
    500 (sebelumnya pengiriman log tidak pernah gagal). Tautan undangan di luar produksi masih
    dikembalikan (dipakai uji e2e) — perlu keputusan kapan dihapus.
12. **ENT-34** diberi kolom tambahan `subject`, `link`, `error`, `created_at`, `created_by` (untuk
    lonceng). Titik akhir tambahan `POST /notifications/read-all`.
13. **ENT-20** diberi `submitted_at/by` seperti ENT-14; tanpa kolom `version` walau mockup menulis
    "— v1". US-42 wajib memakai tabel `monthly_cash_budget` ini.
14. **Titik akhir baru tanpa nomor API**: `GET /approvals/inbox` (Kotak Persetujuan) dan
    `GET /approvals/:jenis/:id/history` (riwayat). Kemampuan baru `lihat_kotak_persetujuan`
    (dir, gaf, amf, ama — dari PRD §4 dan menu mockup) belum ada di matriks SRS §6.2.
15. **Kode galat bulan di luar 1–12** pada API-25 dijawab 400 (pola kode yang ada), SRS menulis 422.
16. **Pengingat > 2 hari kerja** (FR-28, US-63) belum dijadwalkan; perihal surel sudah disiapkan.
