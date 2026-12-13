# Backlog Perbaikan HiBudget — setelah R1 dan R2 diterapkan

**Status** : BERLAKU · **Tanggal** : 2026-12-13 · **Pemilik produk** : Direktur PT Halotec Indonesia
**Acuan** : PRD v1.0 rev. 10 · SRS v1.0 rev. 10 · Mockup v1.0 rev. 1 · K-38 … K-41
**Pelaksana** : Claude Code

> Backlog v1.0 (US-01 … US-68) **selesai**. Daftar ini memuat pekerjaan yang lahir dari keputusan
> pemilik produk 13 Desember 2026 dan dari celah yang tercatat pada catatan serah terima Sprint 1–9.
> Aturan kerja, Definition of Ready, dan Definition of Done mengikuti
> `Backlog_dan_Sprint_HiBudget_v1.0.md` §1 tanpa perubahan.

## 1. Dari keputusan pemilik produk — kerjakan lebih dulu

Ketiganya menyentuh angka anggaran 2027, jadi harus selesai **sebelum siklus anggaran 2027 dikunci**.

| Cerita | Isi | Kriteria penerimaan | Ukuran |
| :--- | :--- | :--- | :--- |
| **PB-01** (K-38, RUL-31) | **Kewajiban awal tahun tidak terhitung dua kali di Januari.** Untuk tiap akun yang punya saldo pada potret D1, nilai Januari pada baris D2 dinolkan; aturan `nxt_*` normal mulai Februari. Tambahkan peringatan bila potret yang dipakai bertanggal sebelum 31 Desember. | Uji: potret berisi BPJS dan PPh 21 → Januari D2 untuk akun gaji nol, Februari tidak berubah, total kas tahunan turun persis sebesar saldo akun itu. Potret bertanggal 30 November → jawaban API dan layar memuat peringatan, perhitungan tetap jalan. Uji per akun, bukan per total. | M |
| **PB-02** (K-39, SRS-I12) | **Sinkron dan impor hanya mengganti bulan yang datanya benar-benar diterima.** Hapus-lalu-tulis dibatasi pada bulan yang dikembalikan sumber; bulan lain tetap utuh beserta `source` dan `sync_run_id`. | Uji: basis data berisi realisasi 2026 dari impor CSV; sinkron sumber yang hanya memuat 2027 dijalankan → seluruh baris 2026 utuh dan penandanya tetap CSV. Uji sebaliknya: impor CSV Januari–Maret tidak menyentuh April. | M |
| **PB-03** (K-41, RUL-32) | **Pengeluaran kas per minggu** dihitung dari mutasi kredit akun kas dan bank di buku besar, dikelompokkan per tanggal ke minggu 1–4. Pemindahan antarrekening sendiri dikeluarkan dengan memasangkan mutasi debit dan kredit bertanggal dan bernomor transaksi sama. Rincian per baris tetap "—". | Uji terhadap berkas buku besar nyata: jumlah pengeluaran empat minggu = pengeluaran bulan yang selama ini dihitung sebagai turunan, setelah pemindahan antarrekening dikeluarkan. Layar Laporan Kas Mingguan menampilkan angka per minggu, bukan "—". | L |

## 2. Celah yang sudah terpetakan — menunggu prioritas

| Cerita | Isi | Catatan |
| :--- | :--- | :--- |
| **PB-04** | **Pemilih tahun anggaran** pada bilah atas (mockup v1.0 rev. 1). | Tanpa ini, tahun yang sudah Ditutup tidak dapat dibuka kembali karena layar selalu pindah ke tahun terbaru yang belum ditutup — tombol "Buka kembali" tidak pernah terlihat. Nilai tinggi, pekerjaan kecil. |
| **PB-05** | **Kesiapan operasi**: cadangan terjadwal basis data dan uji pemulihan, pemantauan dan peringatan, pembatasan laju pada `POST /auth/login` dan `POST /auth/forgot-password`, penghapusan pengembalian tautan undangan di lingkungan non-produksi (SRS-O09, SRS-O10). | Wajib sebelum aplikasi dipakai sungguhan oleh banyak pengguna. |
| **PB-06** | **Rekonsiliasi buku besar terhadap neraca saldo** saat impor (SRS-I13, butir terakhir SRS-I08). | Menutup celah validasi impor. |
| **PB-07** | **Perapian kode galat** (RSK-06, SRS §7.8): ERR-01 kembali hanya 401, kode tersendiri untuk permintaan tidak valid, ERR-05 kembali 424 untuk "sumber tidak tersedia". | Menyentuh klien; kerjakan sekali, jangan ditambal sebagian. |
| **PB-08** | **Revisi versi dokumen tahunan** (versi 2 di samping versi 1 Berlaku). | Kode kini memakai pola "versi berlaku, selain itu terbaru" di tiga tempat yang harus diubah bersamaan. |
| **PB-09** | **Impor/ekspor Excel untuk CAPEX dan Kas Tahunan**; impor membuat akun baru di COA bila belum ada. | Melengkapi R2. |
| **PB-10** | **Hari libur nasional** untuk perhitungan hari kerja pengingat persetujuan. | Perlu tabel hari libur yang dapat dikelola Admin. |
| **PB-11** | **Ekspor PDF yang rapi**: logo HALOTEC, nama penanda tangan, dan ekspor Dasbor. | Kosmetik, tetapi terlihat saat dokumen dicetak untuk ditandatangani. |

## 3. Menunggu pihak luar, bukan pekerjaan Claude Code

| Hal | Yang ditunggu |
| :--- | :--- |
| **MCP Jurnal** | Kontrak tool domain (SRS-I02) dari pemilik MCP. Sampai terbit, realisasi produksi diisi lewat impor CSV, dan perlu ditetapkan siapa yang mengimpor serta seberapa sering. |
| **Ekspor Jurnal lanjutan** | Daftar invoice penjualan beserta produk, umur piutang per nomor invoice, dan daftar produk & kategori produk. Tanpa yang pertama, pendapatan per proyek tidak dapat ditarik pada jalur luring. |
| **UAT** | Peragaan R1 (siklus anggaran 2027 dari penyusunan sampai Ditutup) dan R2 (impor CSV dan Excel) bersama GAF Manajer, Asisten Manajer Finance, dan Direktur. |

## Riwayat dokumen

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 | 2026-12-13 | Versi pertama: PB-01 … PB-03 dari keputusan K-38 … K-41; PB-04 … PB-11 dari celah catatan serah terima Sprint 1–9. |
