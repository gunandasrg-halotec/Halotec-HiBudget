# CURRENT — Versi Dokumen yang Berlaku

Daftar ini adalah acuan tunggal versi dokumen Aplikasi HiBudget. Berkas yang tidak tercantum di
sini tidak berlaku untuk implementasi.

| Dokumen | Berkas berlaku | Versi | Status | Tanggal |
| :--- | :--- | :--- | :--- | :--- |
| PRD | `product/PRD_HiBudget_v1.0.md` | 1.0 (rev. 17) | BERLAKU — memuat impor COA (K-46), MCP Jurnal terbit, dan pengeluaran kas per minggu | 2026-12-17 |
| Mockup | `design/mockup/index.html` (satu berkas HTML) | 1.0 (rev. 4) | BERLAKU — acuan utama (K-01); selaras PRD v1.0 rev. 17 dan SRS v1.0 rev. 18; istilah Target Penjualan / Penjualan / Penerimaan Kas (K-51); angka uang tampil utuh (K-50). **Kartu Siklus Kas di Dasbor dan layar Laporan Berkala masih USULAN**, menunggu persetujuan pemilik produk | 2026-12-17 |
| SRS | `specs/SRS_HiBudget_v1.0.md` | 1.0 (rev. 18) | BERLAKU — memuat API-06a (impor COA) dan pemetaan akhir tool connector (SRS-I02) | 2026-12-17 |
| Backlog & Sprint | `planning/Backlog_dan_Sprint_HiBudget_v1.0.md` | 1.0 (rev. 1) | SELESAI — US-01 … US-68 dibangun, S1–S9 diterapkan ke produksi 13 Des 2026 | 2026-12-13 |
| Backlog perbaikan | `planning/Backlog_Perbaikan_HiBudget.md` | 1.0 | BERLAKU — PB-01 … PB-11 untuk Claude Code | 2026-12-13 |
| Backlog Sprint 10 | `planning/Sprint_10_Backlog_HiBudget.md` | 1.0 | SELESAI — US-69 … US-72 digabung lewat PR #58 | 2026-12-14 |
| Backlog Sprint 11 | `planning/Sprint_11_Backlog_HiBudget.md` | 1.0 | SELESAI — US-73 … US-75 tercatat di `CHANGELOG.md` | 2026-12-14 |
| Backlog Sprint 12 | `planning/Sprint_12_Backlog_HiBudget.md` | 1.0 | SELESAI — US-76 … US-78 digabung ke `main` lewat PR #65 (connector MCP Jurnal mekari-halotec); menunggu *repository secrets* dan sinkron pertama | 2026-12-17 |
| Backlog Sprint 13 | `planning/Sprint_13_Backlog_HiBudget.md` | 1.0 | SELESAI — US-79 … US-82 digabung ke `main` lewat PR #68 (istilah penjualan, angka utuh, PPN, potret 31 Desember) | 2026-12-18 |
| Backlog Sprint 14 | `planning/Sprint_14_Backlog_HiBudget.md` | 1.0 | DRAF — US-83 … US-91 (Target Penjualan satu nilai dari Direktur; rencana bulanan dari nilai proyek; pencapaian, serapan, dan tiga angka Penerimaan Kas; hapus salin tahun lalu; impor Excel per proyek); menunggu konfirmasi K1 … K3 | 2026-12-19 |
| Panduan connector | `guides/Connector_Mekari_Halotec.md` | — | BERLAKU — MCP Jurnal (connector mekari-halotec): endpoint, autentikasi, batas akses | 2026-12-16 |
| Aturan perintah sprint | `guides/Aturan_Perintah_Claude_Code.md` | — | BERLAKU — aturan dan templat perintah sprint untuk Claude Code (K-45) | 2026-12-14 |
| Catatan serah terima | `handover/2026-12-13_catatan-arsitek-sprint-1-9.md` | — | Rangkuman pembangunan dan penerapan Sprint 1–9 dari sesi Claude Code | 2026-12-13 |
| Dataset | lihat `data/README.md` | — | — | — |

## Keputusan yang berlaku

| Berkas | Isi |
| :--- | :--- |
| `decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md` | K-01: mockup acuan utama, pembagian sesi arsitek vs Claude Code. K-02: versi dokumen hanya naik atas instruksi pemilik produk. K-03: data lintas aplikasi hanya lewat API/MCP tool domain. K-04: persetujuan tahunan berjenjang, kas paralel. K-05: kas diturunkan dari anggaran tahunan + manual. K-06: basis akrual, struktur `IS (Rp)` + CAPEX. K-07: realisasi dari Mekari Jurnal, pendapatan dua basis (invoice & kas), tiga kategori pendapatan. K-08: tujuh peran pengguna (asisten manajer lintas unit). K-09: anggaran pendapatan per kategori × akun; master proyek tetap ada untuk memetakan proyek ke kategori. K-10: CAPEX per item aset, tanpa penyusutan. K-11: anggaran kas dipecah mingguan. K-12: kas disetujui bila kedua penyetuju menyetujui. K-13: aturan waktu kas dipelihara Asisten Manajer Finance. K-14: tidak ada input realisasi di HiBudget. K-15: Staff Finance hanya akun/lokasi miliknya. K-16: proyek di Jurnal = produk, dikelompokkan sebagai kategori produk. K-17: dasbor memisahkan HPP dan Beban Operasional. K-18: anggaran kas tahunan sebagai tab pada Anggaran Tahunan; penerimaan kas dari dua sumber (invoice tahun lalu dan tahun berjalan); kas mingguan diturunkan darinya. K-19: penagihan invoice tahun berjalan per invoice; BPJS dan PPh 21 hanya pada akun gaji. K-20: anggaran kas mingguan dinamis setelah disetujui, terkunci saat ditutup, dibuka kembali hanya oleh Direktur. K-21: perubahan setelah disetujui tanpa persetujuan ulang, penutupan cukup oleh salah satu penyetuju, penyunting tetap Asisten Manajer Finance. K-22: peran Manajer Keuangan diganti nama menjadi GAF Manajer. K-23: ambang serapan <70% merah, 70–90% kuning, >90% hijau, peringatan <50%, tanpa blokir pagu. K-24: status anggaran tahunan sama dengan anggaran kas. K-25: aturan waktu kas dapat ditambah, diubah, dan dihapus. K-27: impor CSV buku besar sebagai jalur cadangan saat MCP tidak tersedia (ditunda ke R2). K-32: notifikasi lewat surel dulu, WhatsApp kemudian. K-33: istilah Contracted Work/Committed Work/Leads disetujui. K-34: mata uang tunggal Rupiah. K-35: pendapatan dibedakan dari omzet. K-36: PRD disetujui Direktur sebagai pemilik produk. K-37: autentikasi akun lokal, tanpa SSO pada v1.0. K-31: Direktur berperan Super User. K-30: setiap pengguna wajib bercakupan Semua unit/Kantor Medan/Kantor Jakarta. K-29: anggaran tanpa dimensi tag, pusat biaya melekat pada akun COA. K-28: tumpukan teknologi — PostgreSQL ditetapkan pemilik produk; NestJS + Prisma + React/Vite + pg-boss dipilih arsitek, ditetapkan di SRS v1.0. K-26: kategori pendapatan menjadi empat dengan tambahan Leads (tanpa probabilitas); nilai anggaran ikut berpindah saat kategori proyek diubah. K-42: kode acuan dokumen tidak ditampilkan kepada pengguna. K-43: isian kata sandi dapat ditampilkan/disembunyikan. K-44: desain baru layar akses (dua panel, motif sirkuit) dan syarat kata sandi ditandai langsung. K-45: tiap US satu commit; satu sprint satu PR dan satu merge. K-46: COA diperbarui lewat unggah Excel ekspor Daftar Akun Jurnal (impor tidak menghapus akun). K-47: akun hilang dari ekspor tidak dinonaktifkan. K-48: (digantikan K-53). K-49: turunan kas lama dipertahankan. K-50: angka uang tampil utuh. K-51: istilah Target Penjualan, Penjualan, Penerimaan Kas menggantikan Anggaran Pendapatan, Pendapatan, Omzet. K-52: potret piutang/hutang per 31 Desember. K-53: Target Penjualan tanpa PPN, Penjualan (invoice) termasuk PPN. K-54: serapan, varians, dan laba dari penjualan tanpa PPN. |

## Riwayat

| Tanggal | Perubahan |
| :--- | :--- |
| 2026-12-12 | Struktur folder dan aturan dokumen dibuat (meniru Barumun-RKAP). |
| 2026-12-12 | PRD v0.1 DRAFT ditambahkan. |
| 2026-12-12 | PRD v0.1 DRAFT direvisi (rev. 2) menyerap jawaban pemilik produk; K-04–K-08 ditambahkan; sumber data didaftar di `data/README.md`. |
| 2026-12-12 | PRD v0.1 DRAFT rev. 3; K-09–K-11 ditambahkan. |
| 2026-12-12 | PRD v0.1 DRAFT rev. 4; K-09/K-10 direvisi; K-12–K-14 ditambahkan. |
| 2026-12-12 | PRD v0.1 DRAFT rev. 5; K-15, K-16 ditambahkan. |
| 2026-12-12 | Mockup v0.1 DRAFT (`design/mockup/index.html`) ditambahkan. |
| 2026-12-12 | PRD v0.1 DRAFT rev. 6 diselaraskan dengan mockup (Dasbor, peta layar); K-17 ditambahkan. |
| 2026-12-12 | PRD v0.1 DRAFT rev. 6: ditambah FR-57 (filter periode dasbor); mockup Dasbor diberi filter periode. |
| 2026-12-12 | Anggaran Tahunan: tab Laba Rugi dijadikan tab pertama dengan format laporan laba rugi, ditambah mode presentasi (FR-14a–FR-14c). |
| 2026-12-12 | Anggaran Kas Tahunan ditambahkan (tab Kas Tahunan); PRD FR-14d–FR-14h, BR-18–BR-20, Q-21, Q-22; K-18. |
| 2026-12-12 | Penagihan invoice tahun berjalan dirinci per invoice; baris BPJS dan PPh 21 dihapus dari anggaran kas (K-19). Q-21 dan Q-22 ditutup. |
| 2026-12-12 | Tampilan seluruh tabel diseragamkan mengikuti pola Barumun-RKAP: kepala tabel warna merek, garis kolom tegas, baris selang-seling, dan sorot baris saat ditunjuk. |
| 2026-12-12 | Mockup: tombol tambah baris akun (dari COA Jurnal) pada tab anggaran, tambah rencana invoice dan baris pajak pada Kas Tahunan; PRD FR-06a. |
| 2026-12-12 | Review layar Anggaran Tahunan selesai; PRD rev. 6 ditambah FR-14i dan urutan FR-14a–FR-14i dirapikan. |
| 2026-12-12 | Anggaran Kas Mingguan: status Ditutup dan Buka kembali ditambahkan; realisasi hanya untuk dokumen disetujui atau ditutup (FR-23a–FR-23c, K-20). |
| 2026-12-12 | Asumsi siklus anggaran kas ditutup lewat K-21; penanda [Asumsi] pada FR-22, FR-23a, dan FR-23c dihapus. |
| 2026-12-12 | Peran Manajer Keuangan diganti nama menjadi GAF Manajer di PRD, keputusan, dan mockup; Q-18 ditutup (K-22). |
| 2026-12-12 | Ambang serapan ditetapkan (K-23) dan siklus anggaran tahunan disamakan dengan anggaran kas (K-24); Q-06 dan Q-07 ditutup. |
| 2026-12-12 | Aturan Waktu Kas: item aturan dapat ditambah dan dihapus; akun yang belum tercakup ditandai (FR-17a, K-25). |
| 2026-12-12 | Mode presentasi ditambahkan pada layar Anggaran vs Realisasi. |
| 2026-12-12 | Posisi tombol tindakan halaman diseragamkan di kanan atas kepala halaman, mengikuti layar Anggaran vs Realisasi. |
| 2026-12-12 | Laporan Kas Mingguan dirinci per baris (proyeksi, realisasi, selisih per minggu) dan diberi mode presentasi (FR-56). |
| 2026-12-12 | Mode presentasi Laporan Kas Mingguan dirapikan (pemindah bulan dalam satu baris alat) dan total bulan baris saldo diperbaiki. |
| 2026-12-12 | Kategori pendapatan Leads ditambahkan; perpindahan kategori proyek memindahkan nilai anggarannya (FR-04, FR-04a, K-26). |
| 2026-12-12 | Kolom probabilitas dihapus dari halaman Proyek & Kategori; probabilitas tidak dicatat di v0.1 (K-26). |
| 2026-12-12 | Sinkronisasi Jurnal: jalur cadangan impor CSV buku besar (FR-36a, FR-36b, K-27). |
| 2026-12-12 | Panduan ekspor Mekari Jurnal untuk impor offline ditambahkan di `data/Panduan_Ekspor_Jurnal.md`. |
| 2026-12-12 | **PRD dinaikkan ke v1.0 (BERLAKU)** atas instruksi pemilik produk; v0.1 dipindahkan ke `archive/product/`. Sinkronisasi luring (FR-36a, FR-36b) dan impor/ekspor Excel (FR-13) ditandai [R2] dan ditunda. |
| 2026-12-12 | **SRS v1.0 diterbitkan** (`specs/SRS_HiBudget_v1.0.md`): arsitektur, tumpukan teknologi, ENT-01–ENT-33, RUL-01–RUL-26, API-01–API-36, hak akses, integrasi MCP, rencana implementasi T1–T9. K-28 ditambahkan. |
| 2026-12-12 | Q-02 ditutup (K-29): anggaran tanpa dimensi tag; kolom lokasi/pusat biaya ditampilkan pada Daftar Akun; PRD v1.0 rev. 1 dan SRS v1.0 rev. 1. |
| 2026-12-12 | Halaman Pengguna & Peran berfungsi (tambah, ubah peran dan cakupan, nonaktifkan); cakupan wajib per pengguna (K-30); Direktur sebagai Super User (K-31). PRD v1.0 rev. 2, SRS v1.0 rev. 2. |
| 2026-12-12 | Alur undangan dan aktivasi pengguna ditambahkan (FR-44d, SRS-S09, API-04a); PRD v1.0 rev. 3, SRS v1.0 rev. 3. |
| 2026-12-12 | Penyelarasan akhir: label mockup menunjuk PRD/SRS v1.0; panduan ekspor didaftarkan di `data/README.md`; ketertelusuran SRS dilengkapi. |
| 2026-12-12 | Q-08, Q-14, dan Q-19 ditutup (K-32, K-33, K-34); PRD v1.0 rev. 4, SRS v1.0 rev. 4. |
| 2026-12-12 | Q-20 ditutup (K-35): realisasi kas dipecah menjadi pembayaran invoice tahun lalu dan tahun ini di Dasbor dan layar Pendapatan; PRD v1.0 rev. 5, SRS v1.0 rev. 5. |
| 2026-12-12 | Q-01 dan Q-09 ditutup (K-36, K-37). Seluruh pertanyaan terbuka PRD selesai; PRD v1.0 rev. 6, SRS v1.0 rev. 6. |
| 2026-12-12 | Mockup dinaikkan ke **v1.0** atas instruksi pemilik produk (K-02); rujukan di PRD dan SRS disesuaikan. |
| 2026-12-12 | Product backlog dan rencana sprint diterbitkan: 11 epik, US-01–US-67, 9 sprint (S1–S8 = R1, S9 = R2). |
| 2026-12-12 | Berkas ekspor nyata dari Mekari Jurnal diterima dan disimpan di `data/` (buku besar Jan–Nov 2026, neraca, umur piutang, umur hutang, daftar akun); hasil pemeriksaan kolom dicatat di `data/Panduan_Ekspor_Jurnal.md`. |
| 2026-12-12 | Dokumen disesuaikan dengan temuan berkas ekspor nyata: PRD v1.0 rev. 8, SRS v1.0 rev. 8, backlog rev. 1 (US-68 ditambahkan). |
| 2026-12-13 | Sprint 1–9 selesai dibangun (54 PR) dan diterapkan ke produksi <https://hibudget.halotec.my.id>; catatan serah terima diterima di `handover/2026-12-13_catatan-arsitek-sprint-1-9.md`. |
| 2026-12-13 | **Dokumen diselaraskan dengan keadaan terbangun.** SRS v1.0 rev. 9 (skema, aturan hitung, kemampuan hak akses, §7.8 dan §7.9, integrasi, operasional, risiko). PRD v1.0 rev. 9 (FR-23b, FR-28, FR-37 ditandai celah; §11 dibuka kembali dengan Q-23 … Q-33). Mockup v1.0 rev. 1 (pemilih tahun anggaran, lonceng notifikasi, pemetaan produk Jurnal → proyek, ekspor lembar kas mingguan). |
| 2026-12-13 | **Menunggu keputusan pemilik produk**: Q-23 (hitung ganda Januari), Q-24 (prioritas sumber CSV lawan MCP), Q-25 (cakupan hak lihat Dasbor), Q-26 (realisasi kas mingguan per minggu). |
| 2026-12-13 | **Q-23 … Q-26 diputuskan pemilik produk** → K-38 (saldo neraca menang di Januari; potret wajib 31 Desember setelah tutup buku), K-39 (sinkron dan impor hanya mengganti bulan yang datanya diterima), K-40 (Dasbor tetap terbuka untuk seluruh pelihat anggaran), K-41 (realisasi kas mingguan bertahap: per minggu dulu, per baris menyusul MCP). PRD v1.0 rev. 10, SRS v1.0 rev. 10. |
| 2026-12-13 | Backlog perbaikan diterbitkan: PB-01 … PB-03 dari keputusan di atas (wajib selesai sebelum siklus anggaran 2027 dikunci), PB-04 … PB-11 dari celah Sprint 1–9. |
| 2026-12-13 | Alamat pengirim notifikasi ditetapkan: `hibudget@halotec-indonesia.com`; rahasia `SMTP_*` dipasang di *repository secrets*. Reply-To diatur pada akun surel, tanpa perubahan kode. SRS v1.0 rev. 11. |
| 2026-12-14 | **Sprint 10 (perbaikan setelah review)**: K-42 (kode acuan tidak ditampilkan), K-43 (lihat/sembunyikan kata sandi). PRD v1.0 rev. 11, SRS v1.0 rev. 12, mockup v1.0 rev. 2; backlog Sprint 10 diterbitkan. |
| 2026-12-14 | Desain layar akses (K-44): Mockup rev. 3, PRD rev. 12, SRS rev. 13, Backlog Sprint 11 (US-73 … US-75). |
| 2026-12-14 | K-45: satu sprint satu PR, tiap US satu commit; Backlog Sprint 11 dan backlog induk disesuaikan. |
| 2026-12-16 | MCP Jurnal terbit sebagai connector mekari-halotec: panduan `guides/Connector_Mekari_Halotec.md` dan Backlog Sprint 12 (US-76 … US-78) ditambahkan. Sprint 11 ditandai selesai. |
| 2026-12-17 | **Penyelarasan dengan catatan Claude Code**: K-46 (impor COA lewat Excel); PRD rev. 13, SRS rev. 14, Mockup rev. 4 (tombol Impor COA, judul berkas v1.0, catatan realisasi per baris kas mingguan, teks sumber MCP). Sprint 12 selesai; SRS-I02 dan RSK-01 diperbarui. Pertanyaan baru Q-34 … Q-37 menunggu pemilik produk. |
| 2026-12-17 | **Keputusan pemilik produk**: K-47 (akun hilang dari ekspor tidak dinonaktifkan; Q-34 ditutup), K-48 (pendapatan tanpa PPN; Q-35 ditutup, Q-38 ditambahkan), K-49 (turunan kas lama dipertahankan; Q-37 ditutup), K-50 (angka uang tampil utuh). PRD rev. 14, SRS rev. 15; Mockup rev. 4 menampilkan Rupiah penuh. Q-36 masih menunggu. |
| 2026-12-17 | **Istilah diseragamkan (K-51)**: Anggaran Pendapatan → Target Penjualan, Pendapatan → Penjualan, Omzet → Penerimaan Kas, di mockup, PRD rev. 15, dan SRS rev. 16. K-52: potret piutang dan hutang per 31 Desember (Q-36 ditutup). Q-39 ditutup lewat K-54. |
| 2026-12-17 | **K-53 (PPN)** menggantikan K-48: Target Penjualan tanpa PPN, Penjualan (invoice) termasuk PPN agar sinkron dengan Penerimaan Kas. Q-35 dan Q-38 ditutup; Q-39 ditambahkan. PRD rev. 16, SRS rev. 17. |
| 2026-12-17 | **K-54**: serapan, varians, dan laba penjualan dihitung dari penjualan tanpa PPN (Q-39 ditutup, opsi a); layar menampilkan penjualan termasuk PPN dengan baris PPN. PRD rev. 17, SRS rev. 18. |
| 2026-12-17 | Backlog Sprint 13 diterbitkan (US-79 … US-82) dari K-50 … K-54. |
| 2026-12-19 | Backlog Sprint 14 diterbitkan lalu direvisi (US-83 … US-91): Target Penjualan menjadi satu nilai per tahun dari Direktur, terpisah dari nilai proyek; rencana bulanan Laba Rugi dan Anggaran Kas dari nilai proyek; pencapaian bertingkat, serapan, dan tiga angka Penerimaan Kas; "Salin dari tahun lalu" dihapus; impor Excel per proyek. Sprint 13 ditandai selesai (PR #68). Aturan perintah sprint ditambahkan di `guides/`. PRD, SRS, dan mockup menunggu diselaraskan arsitek. |
