# Catatan teknis Sprint 14 (US-83 s/d US-91)

Keputusan teknis dan penyimpangan kecil yang perlu diketahui pemilik produk. Dokumen acuan dan
mockup tidak diubah dari repositori kode (K-01, K-02).

1. **Proyeksi memakai `annual_budget_line` (US-86).** Pembaca baris penjualan (Laba Rugi, Anggaran
   Kas B2, Anggaran vs Realisasi, Penjualan, Dasbor, ekspor) tidak berubah; hanya sumbernya. Versi
   lama/terkunci tetap seperti saat dibuat karena hanya dokumen yang dipakai dan masih draf/berlaku
   yang ditulis ulang. Kode: `apps/api/src/proyek/proyeksi.ts`.
2. **Tidak ada alur "versi baru" yang menyalin dokumen.** US-85 butir 2 menyebut `transisi.service.ts`
   menyalin Target Penjualan ke versi baru; di kode saat ini tidak ada penyalinan versi, sehingga
   kolom `sales_target` hanya melekat pada baris dokumen. Bila alur versi baru dibuat kelak, kolom ini
   harus ikut disalin.
3. **Tipe web `targetPenjualan`, `hak.isiTarget`, `target`, `pencapaian` opsional.** Agar fixture uji
   lama tidak perlu diubah massal; API selalu mengirimnya.
4. **Nama kolom API RUL-12 tetap `anggaran`.** Teks layar dan pesan sudah "nilai proyek kategori"
   (US-86 butir 5); nama field tidak diganti agar kontrak API tidak berubah.
5. **Nama lembar Excel "Target Penjualan" dipertahankan** walaupun isinya kini nilai proyek per
   proyek (US-90). Spesifikasi hanya meminta kolom Kode Proyek; mengganti nama lembar akan merusak
   berkas lama. Usul: ganti menjadi "Nilai Proyek" pada sprint berikutnya bila disetujui.
6. **Mockup belum menggambarkan** tab Target Penjualan baru, blok pencapaian, form Tambah proyek
   dengan nilai bulanan, dan ringkasan kategori tiga kolom.
7. **Hak nilai awal pada Tambah proyek (US-89).** Menambah proyek tetap `kelola_master` (hanya AMF);
   AMF juga berhak `ubah_nilai_proyek`, sehingga tidak ada peran yang bisa menambah proyek tetapi
   tidak boleh mengisi nilainya. Isian nilai disembunyikan bila peran tidak berhak.
8. **US-91 berupa skrip, bukan migrasi Prisma**, karena sifatnya operasi data satu kali yang perlu
   ringkasan sebelum menulis. Dijalankan manual: `pnpm -F api db:kosongkan-penjualan -- --tulis`.
   Deploy tidak menjalankannya otomatis.
