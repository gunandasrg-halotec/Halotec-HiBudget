# Catatan untuk Arsitek: Hasil Pembangunan dan Penerapan HiBudget, Sprint 1 sampai 9

**Tanggal:** 13 Desember 2026
**Untuk:** Arsitek HiBudget
**Dari:** sesi Claude Code (penutupan Sprint 9 dan penerapan produksi)
**Repositori:** gunandasrg-halotec/Halotec-HiBudget (`main` pada `831a321`)
**Situs produksi:** https://hibudget.halotec.my.id

Catatan ini merangkum apa yang sudah dibangun dan diterapkan pada Sprint 1 sampai 9, keputusan dan penyimpangan dari SRS yang menunggu pengesahan Anda, pertanyaan PO yang masih terbuka, celah yang diketahui, riwayat penerapan, dan usulan langkah berikutnya. Sumbernya adalah `DOCS/handover`, `DOCS/issues`, daftar PR, dan riwayat alur kerja "Deploy produksi". Dokumen di `DOCS/product`, `specs`, `design`, `decisions`, dan `planning` tidak diubah oleh sesi kode (K-02).

## 1. Ringkasan eksekutif

- Seluruh cerita pada backlog v1.0 (US-01 sampai US-68, sembilan sprint) sudah dikerjakan dan digabung ke `main` lewat 54 PR. Sprint 1 sampai 8 adalah R1, Sprint 9 adalah R2 (impor luring dan Excel).
- Sprint 1 sampai 8 sudah berjalan di produksi. Sprint 9 diterapkan pada 13 Desember 2026 (commit `831a321`, satu migrasi baru, pemeriksaan kesehatan 200); rinciannya ada di bagian 7.
- Tidak ada pertanyaan PO yang memblokir. Ada beberapa keputusan yang butuh pengesahan Anda karena mengubah SRS (bagian 4 dan 5).
- Celah terbesar: **MCP Jurnal belum terbit**, sehingga di produksi realisasi tidak tertarik otomatis. Jalur cadangan impor CSV (Sprint 9) adalah satu-satunya cara mengisi realisasi di produksi saat ini.

## 2. Arsitektur dan tumpukan teknologi

Sesuai SRS v1.0 dan K-28.

| Lapisan | Pilihan |
| :-- | :-- |
| Monorepo | pnpm workspace: `apps/api`, `apps/web`, `packages/shared` (dibangun ganda CJS dan ESM) |
| API | NestJS 11 dengan Fastify, Prisma 6, validasi Zod (`nestjs-zod`), galat seragam `{kode, pesan}` |
| Basis data | PostgreSQL 17; migrasi Prisma bernama `YYYYMMDDHHMMSS_us_xx_…`; indeks unik parsial dan pemicu ditulis di SQL migrasi |
| Web | React, Vite, TanStack Query, Tailwind (gaya disalin dari mockup), rute hash buatan sendiri |
| Antrean dan jadwal | pg-boss 10 (skema `pgboss` dibuat otomatis): sinkron Jurnal harian 06:00 WIB dan pengingat persetujuan hari kerja 07:00 WIB |
| Autentikasi | akun lokal, Argon2id, JWT akses 15 menit dan token penyegar buram 7 hari pada cookie `httpOnly`; tanpa SSO (K-37) |
| Notifikasi | tabel `notification`, lonceng dalam aplikasi, surel lewat nodemailer (`SMTP_*`; tanpa `SMTP_HOST` surel hanya ke log) |
| Ekspor | exceljs (XLSX) dan **pdfkit** (PDF, fon bawaan Helvetica) |
| Impor | `csv-parse` (CSV buku besar) dan exceljs (Excel anggaran tahunan) |
| Pengujian | Vitest (satuan), e2e dengan Testcontainers dan PostgreSQL 17 sungguhan; CI GitHub Actions: lint, format, tipe, uji, e2e, build citra Docker |
| Penerapan | `infra/docker/compose.prod.yml` (API, web, PostgreSQL 17 dalam kontainer); Caddy sebagai edge; alur kerja manual "Deploy produksi" |

Prinsip yang dijaga di seluruh kode:

1. **Hak akses ditulis sekali** di `packages/shared/src/hak.ts` sebagai kemampuan (bukan daftar peran). Penjaga sesi, kemampuan, cakupan akun, dan keadaan dokumen dipasang global dan hanya aktif bila titik akhir memakai dekoratornya. Seluruh titik akhir tertutup secara bawaan.
2. **Cakupan melekat pada pengguna**, bukan perannya (K-30). Super User (Direktur, K-31) melewati pemeriksaan peran tetapi tidak keadaan dokumen.
3. **Audit hanya-tambah**: `audit_log` tidak dapat diubah atau dihapus (pemicu basis data), dan setiap perubahan menulis satu baris audit dalam transaksi yang sama.
4. **HiBudget tidak pernah menulis ke Jurnal** dan tidak menerima input realisasi (BR-14, K-14). Realisasi hanya dibaca lewat `JurnalGateway` (tiruan, MCP, atau berkas CSV).
5. **Perhitungan sebagai fungsi murni** atas `Prisma.Decimal` dengan uji satuan (laba rugi, kas tahunan, saldo kas mingguan, serapan, omzet, validasi impor).
6. Nilai uang di API berupa string rupiah penuh; layar menampilkan juta rupiah satu desimal (SRS-U07); XLSX memuat rupiah penuh sebagai angka.

## 3. Cakupan per sprint

| Sprint | Rilis | Isi | PR |
| :-- | :-- | :-- | :-- |
| 1 | R1 | Fondasi: kerangka monorepo, PostgreSQL dan Prisma, CI dan citra Docker, perkakas data uji dari berkas ekspor Jurnal nyata, pustaka komponen dari mockup, tata letak, masuk akun lokal, undangan dan aktivasi, setel ulang kata sandi, administrasi pengguna, penegakan peran dan cakupan, Super User Direktur, log audit (US-01 sampai US-12, US-68) | #1 sampai #15 |
| 2 | R1 | Tahun anggaran dan saldo kas awal, Daftar Akun (COA) dan lokasi akun, master proyek dan kategori pendapatan, aturan waktu kas, dokumen anggaran tahunan (versi, status), item aset CAPEX, tab Pendapatan, perpindahan kategori proyek memindahkan nilai (US-13 sampai US-20) | #16 sampai #25 |
| 3 | R1 | Tab HPP, Beban Operasional, Lain-lain, CAPEX, Laba Rugi otomatis, tambah baris akun dari COA, salin dari tahun lalu, mode presentasi, penyesuaian setelah Berlaku ditandai di audit (US-21 sampai US-27) | #26 sampai #33 |
| 4 | R1 | Alur persetujuan: ajukan, setujui berjenjang (GAF lalu Direktur) untuk tahunan, setuju paralel untuk kas, tolak, tutup, buka kembali (hanya Direktur), Kotak Persetujuan, riwayat keputusan, notifikasi surel dan lonceng (US-28 sampai US-34, US-61, US-62) | #34 sampai #44 |
| 5 | R1 | Anggaran Kas Tahunan sebagai tab: piutang dari Jurnal (B1), rencana invoice per invoice (B2), baris manual dan bunga bank, hutang akhir tahun lalu (D1), biaya lewat Aturan Waktu Kas, memo piutang dan hutang (US-35 sampai US-41). Di sini juga PR #45: alur kerja penerapan produksi | #45 sampai #50 |
| 6 | R1 | Anggaran Kas Mingguan: dokumen per bulan, saldo berantai, pembangkitan baris dari kas tahunan, pengisian per minggu, baris manual, penanda "di luar anggaran", ekspor PDF dan XLSX dengan kolom tanda tangan (US-42 sampai US-46) | #51 |
| 7 | R1 | Realisasi dari Jurnal: `JurnalGateway` dengan tiruan dan MCP, pekerjaan sinkron pg-boss, salinan realisasi `real_*`, gerbang realisasi RUL-25, layar Sinkronisasi, pemetaan produk ke proyek (US-47 sampai US-52) | #52 |
| 8 | R1 | Dasbor (pendapatan dan omzet, biaya dan laba, kas dan CAPEX, status dokumen), laporan Anggaran vs Realisasi, Pendapatan Invoice vs Kas, Laporan Kas Mingguan, ambang serapan K-23, ekspor laporan XLSX dan PDF, pengingat persetujuan lewat pg-boss (US-53 sampai US-60, US-63) | #53 |
| 9 | R2 | Impor CSV buku besar sebagai jalur cadangan (unggah, pemetaan kolom dan profil tersimpan, validasi dan pratinjau, terapkan dengan mengganti periode, penanda sumber data) dan impor/ekspor Excel anggaran tahunan (US-64 sampai US-67) | #54 |

Pola kerja berubah di Sprint 5: Sprint 1 sampai 4 memakai satu PR per cerita, mulai Sprint 5 satu sprint adalah satu branch, satu PR, satu merge (satu commit per cerita).

Angka uji terakhir yang tercatat (akhir Sprint 7): 488 uji satuan (88 shared, 186 API, 214 web) dan 385 uji e2e dalam 44 berkas, seluruhnya hijau. Sprint 8 dan 9 menambah uji lagi, tetapi handover keduanya tidak mencatat totalnya; CI di `main` menjadi acuan.

### Migrasi basis data (18 berkas)

`us_02_identitas_awal`, `us_68_data_jurnal`, `us_06_sesi_dan_audit`, `us_07_undangan_sekali_pakai`, `us_15_master_proyek`, `us_18_aturan_waktu_kas`, `us_19_dokumen_anggaran_tahunan`, `us_17_item_aset_capex`, `us_20_baris_anggaran_tahunan`, `us_16_anggaran_proyek`, `us_61_notifikasi`, `us_28_persetujuan`, `us_30_anggaran_kas_bulanan`, `us_35_kas_tahunan`, `us_42_baris_kas_bulanan`, `us_49_salinan_realisasi`, `us_48_pemicu_sinkronisasi`, `us_64_impor_csv`.

Sprint 9 hanya menambah satu migrasi: `20261213100000_us_64_impor_csv` (tabel `csv_import` dan `csv_import_profile`, tipe `status_impor`), 50 baris SQL, bersifat menambah saja.

## 4. Keputusan penting dan penyimpangan dari SRS

Bagian ini yang paling perlu Anda tinjau. Butir bertanda **[SRS]** memerlukan penyesuaian SRS oleh Anda atau pemilik produk.

### 4.1 Skema dan data

1. **[SRS] Kolom `derived_total` pada ENT-21 `monthly_cash_line`** (Sprint 6): menyimpan total bangkitan awal sebuah baris kas mingguan agar penanda "di luar anggaran" (RUL-18) dapat dihitung terhadap total bangkitan. Penanda dihitung per baris bangkitan, bukan per akun anggaran tahunan, karena satu baris D2 mencakup banyak akun.
2. **[SRS] Kolom tambahan tanpa nomor entitas di SRS**: `real_invoice.paid_amount/account_id/jurnal_product_*`, `sync_run.trigger/triggered_by`, `ap_open.fiscal_year_id` dengan kendala salah satu dari `bill_number`, `account_id`, atau `supplier`, kolom `created_*/updated_*` pada ENT-17, kolom `subject/link/error/created_at/created_by` pada ENT-34, `Proyek.jurnalProductId`.
3. **[SRS] ENT-26 `csv_import`** menyimpan isi CSV di kolom `file_content` (maksimum 20 MB), bukan `file_path`, agar tidak bergantung pada volume server. Batas badan permintaan Fastify dinaikkan ke 32 MB.
4. **Indeks unik parsial dan pemicu hanya ada di SQL migrasi**, tidak di `schema.prisma` (`annual_budget_satu_berlaku_per_tahun`, `annual_budget_line_unik_*`, pemicu `audit_log`). Prisma 6 tidak menghapusnya, tetapi setiap migrasi baru harus diperiksa dengan `migrate diff`.
5. **Status tahap persetujuan tahunan diturunkan** dari persetujuan yang tercatat (tabel `approval`, INSERT-saja), bukan disimpan sebagai status tersendiri.
6. **ENT-31 `real_capex`** dibuat tanpa pengisi `capex_item_id` selain kecocokan nama aset dengan item CAPEX.

### 4.2 Hak akses

7. **[SRS] Kemampuan `isi_anggaran_kas`** (Asisten Manajer Finance) untuk mengisi Anggaran Kas Mingguan. SRS §6.2 tidak memuat hak ini; ditambahkan di `hak.ts` pada Sprint 6.
8. **[SRS] Hak kelola tahun anggaran** (GAF Manajer, Admin, Super User) mengikuti mockup, tidak ada di SRS §6.2.
9. **[SRS] Kemampuan baru lain**: `lihat_kotak_persetujuan`, `lihat_laporan` (Direktur, GAF Manajer, AMF, AMA; mengikuti menu mockup), `picu_sinkronisasi` (GAF Manajer, AMF, Admin; Direktur sebagai Super User, juga dipakai untuk impor CSV), `kelola_master` untuk pemetaan produk.
10. Dasbor memakai `lihat_anggaran` tanpa pembatasan cakupan, sehingga Staff Finance melihat angka seluruh perusahaan. Perlu keputusan (lihat 5).

### 4.3 Titik akhir tanpa nomor API di SRS

`PATCH /annual/:year/capex`, `POST/DELETE /annual/:year/cash/lines`, `GET/POST /cash/:year/:month` dan `…/lines`, `GET /realization/:year/gate`, `GET/POST/DELETE /sync/…product-mapping`, `GET /sync/unmapped-products`, `GET /sync/source`, `GET/PATCH/DELETE /imports…`, `GET /imports/profiles`, `GET /annual/:year/lines/export` dan `POST …/lines/import`, `POST /users/:id/reset-password` (mengikuti mockup, API-04a belum menyebutnya), `PATCH /projects/:id/budget`. Kode galat juga sedikit berbeda dari SRS §7.8: validasi dijawab 400 `ERR-01` dan "tanpa potret" 422 `ERR-04`, sedangkan SRS menulis ERR-01 sebagai 401 dan validasi 422; ERR-05 (424) lebih cocok untuk "sumber tidak tersedia".

### 4.4 Perilaku bisnis yang diputuskan sesi kode

11. **Realisasi hanya "—", tidak pernah 0**, bila tidak tersedia; di API bernilai `null`. Dua gerbang berlaku: akrual mengikuti tahun Berlaku/Ditutup (BR-25), kas dan omzet mengikuti bulan kas Disetujui/Ditutup (BR-22). Gerbang kas menahan **penarikan**, bukan hanya tampilan (RUL-25 menulis "ditampilkan").
12. **Salin dari realisasi** memasukkan pendapatan ke kategori Berkontrak karena realisasi Jurnal tidak berkategori. Penyalinan menimpa seluruh baris laba rugi; CAPEX dan nilai proyek tidak disalin.
13. **Penyuntingan setelah Berlaku/Disetujui** tidak memicu persetujuan ulang (K-21) tetapi ditandai di audit. Dokumen Diajukan atau Ditutup menolak semua penulisan nilai dengan 409 (ERR-03), termasuk pindah kategori proyek.
14. **Sinkron dan impor mengganti isi periode** (SRS-I04, BR-28): data `real_*` periode itu dihapus lalu ditulis ulang dalam satu transaksi, dengan penarikan penuh lebih dulu sehingga galat sumber tidak merusak data lama (SRS-I05). Sinkron berjalan lebih dari 15 menit dianggap macet; dua sinkron bersamaan ditolak 409.
15. **Aturan CAPEX dari buku besar** (impor CSV): mutasi bersih debit pada akun `1-2xxxx` selain akumulasi penyusutan, digabung per tanggal, nomor, dan akun. Aturan ini belum ada di SRS.
16. **Impor Excel**: empat tab isian saja, semua-atau-tidak-sama-sekali, sel kosong berarti tidak diubah, hak per baris mengikuti SRS-S05, audit `anggaran_tahunan.impor_excel`.
17. Pengingat persetujuan: satu pengingat per dokumen per penyetuju per masa tunggu (lebih dari dua hari kerja, Senin sampai Jumat WIB), tanpa pengulangan dan tanpa hari libur nasional.

## 5. Pertanyaan PO yang masih terbuka

Tidak ada yang memblokir; semuanya dikerjakan dengan asumsi tertulis. Rincian ada di `DOCS/issues/2026-12-1x_pertanyaan-po-sprint-N.md` dan butir `2026-12-12_*`. Yang paling berdampak:

| # | Pertanyaan | Asal |
| :-- | :-- | :-- |
| 1 | **Hitung ganda Januari**: aturan `nxt_*` memakai akrual Desember tahun lalu (D2), sementara D1 menarik kewajiban akhir tahun dari `ap_open` dan neraca; kewajiban yang sama dapat terhitung dua kali. Dikerjakan sesuai SRS apa adanya. | Sprint 5 dan 6 |
| 2 | Pembangkitan ulang baris kas mingguan menimpa sel turunan yang sudah disunting pengguna; haruskah sel yang disunting dipertahankan? | Sprint 6 |
| 3 | Sinkron MCP menimpa periode yang berasal dari impor CSV. Perlu aturan prioritas sumber? | Sprint 7 dan 9 |
| 4 | Realisasi per baris dan per minggu kas mingguan tidak dapat diturunkan dari `real_*`. Perlukah ekspor kas keluar per tanggal dari Jurnal? | Sprint 8 |
| 5 | Hak lihat Dasbor tanpa pembatasan cakupan; hak "lihat saja" layar Sinkronisasi; pemilih tahun belum ada. | Sprint 4, 7, 8 |
| 6 | Baris identik pada impor CSV hanya peringatan (berkas nyata memuat 15 baris identik yang sah); akun baru dibuat otomatis; periode ditimpa utuh termasuk bulan awal/akhir yang tidak lengkap. | Sprint 9 |
| 7 | Rekonsiliasi buku besar terhadap neraca saldo saat impor (SRS-I08, butir terakhir) belum dikerjakan. | Sprint 9 |
| 8 | Akun neraca yang membentuk D1 (PPN tidak dinetokan, 2-11 hanya bila umur hutang kosong); satu proyek hanya satu produk Jurnal. | Sprint 5 dan 7 |
| 9 | Pengingat tanpa pengulangan dan tanpa hari libur nasional; lonceng notifikasi belum ada di mockup; tombol dialog tutup berlabel "Simpan". | Sprint 4 dan 8 |
| 10 | Temuan ekspor Jurnal (tujuh butir, antara lain total buku besar terpotong, toleransi rekonsiliasi Rp 5, tanda saldo kewajiban, sekitar 10% `Receive Payment` tanpa tahun pada nomor invoice). Empat usulannya mengubah backlog atau SRS. | Sprint 1 |
| 11 | Nama tool domain MCP Jurnal (SRS-I02) belum ditetapkan. | Sprint 7 |

## 6. Celah yang diketahui

1. **MCP Jurnal belum terbit.** `JurnalGatewayMcp` hanya menjaga tempat dan selalu melapor tidak tersedia. Di produksi `JURNAL_SUMBER` tidak diisi sehingga bawaannya `mcp`: layar Sinkronisasi menampilkan mode cadangan (FR-37) dan tombol "Sinkronkan sekarang" nonaktif. Realisasi di produksi hanya dapat diisi lewat impor CSV.
2. **Laporan Kas Mingguan: realisasi per baris dan per minggu menampilkan "—".** Yang tampil hanya penerimaan per minggu, saldo awal dan akhir dari `real_bank_balance`, dan pengeluaran bulan sebagai turunan. Kolom realisasi pada layar Anggaran Kas Mingguan (FR-23b) belum ditambahkan dengan alasan yang sama.
3. Rekonsiliasi neraca saldo pada impor CSV belum ada; aging piutang dan hutang tidak diganti oleh impor (BR-29).
4. Excel hanya untuk empat tab isian; CAPEX dan Kas Tahunan belum. Impor Excel tidak membuat akun baru di COA.
5. Revisi versi dokumen tahunan (versi 2 di samping versi 1 Berlaku) belum punya alur; kode memakai "versi berlaku, selain itu terbaru" pada tiga tempat yang harus diubah bersamaan.
6. Pemilih tahun belum ada: setelah dokumen ditutup, layar pindah ke tahun terbaru yang belum ditutup, sehingga tombol "Buka kembali" tahun tertutup tidak terlihat.
7. WhatsApp (FR-28) tetap ditunda; surel dikirim langsung setelah transaksi, tanpa percobaan ulang (kegagalan tercatat `gagal`, lonceng menjadi jalur cadangan). Kegagalan SMTP pada undangan kini menjawab 500, dan tautan undangan masih dikembalikan di luar produksi.
8. Pembatasan laju `POST /auth/forgot-password` belum ada.
9. Ekspor PDF sederhana: A4 lanskap, tanpa logo, tanpa nama penanda tangan; Dasbor tidak punya ekspor.
10. Hari libur nasional belum dikenali untuk menghitung hari kerja pengingat.
11. Perbandingan visual dengan mockup sudah dilakukan per sprint (tangkapan layar di berkas proyek `sprint4-visual` sampai `sprint9-visual`), tetapi Sprint 2 dan 3 dibandingkan lewat struktur dan uji, bukan tangkapan layar penuh. Layar Masuk dan Aktivasi tidak ada di mockup; diterima apa adanya oleh pemilik produk.
12. UAT dengan pengguna sungguhan belum dilakukan; peragaan hanya lewat uji e2e dan data uji dari ekspor Jurnal 30/11/2026.

## 7. Riwayat penerapan produksi

Penerapan memakai alur kerja manual **Deploy produksi** (`workflow_dispatch`, tidak ada penerapan otomatis). Urutannya: periksa rahasia, siapkan SSH, `rsync` kode ke `/var/www/hibudget`, tulis `.env`, `docker compose build`, jalankan basis data, jalankan migrasi (`--profile migrate`), naikkan `api` dan `web`, arahkan Caddy edge, lalu periksa `GET /api/v1/health` sampai menjawab 200. Seluruh rahasia ada di *repository secrets* GitHub.

| Tanggal (UTC) | Commit | Isi yang diterapkan | Hasil |
| :-- | :-- | :-- | :-- |
| 13 Des 06:23 | `8774f35` (PR #45) | Sprint 1 sampai 5 (workflow deploy pertama) | berhasil |
| 13 Des 08:29 | `058503c` (PR #51) | Sprint 6 | berhasil |
| 13 Des 09:06 | `d45ee9a` (PR #52) | Sprint 7 | berhasil |
| 13 Des 09:39 | `37ef042` (PR #53) | Sprint 8 | berhasil |
| 13 Des 11:20 | `831a321` (PR #54) | **Sprint 9** (impor CSV buku besar dan Excel anggaran tahunan). Dijalankan dari `main`; 18 migrasi ditemukan, satu migrasi baru diterapkan: `20261213100000_us_64_impor_csv`; seluruh migrasi berhasil. Kontainer sehat, `/api/v1/health` menjawab 200 lewat https://hibudget.halotec.my.id. Lama proses sekitar 13 menit. | berhasil |

Catatan produksi:

- Pengguna basis data harus boleh `CREATE SCHEMA` karena pg-boss membuat skema `pgboss` sendiri.
- Pemeriksaan akhir alur kerja memakai `/api/v1/health` saja; belum ada pemantauan, cadangan terjadwal, atau pemulihan yang dicatat di repositori.
- Migrasi berjalan otomatis pada setiap penerapan (`db:deploy`); tidak ada migrasi turun.

## 8. Langkah berikutnya yang disarankan

1. **Tetapkan kontrak MCP Jurnal** (nama tool domain, SRS-I02) agar `JurnalGatewayMcp` dapat diisi dan sinkron otomatis berjalan di produksi. Sampai itu terbit, tetapkan siapa yang mengimpor CSV dan seberapa sering.
2. **Putuskan pertanyaan PO yang mengubah hitungan**: hitung ganda Januari (1), prioritas sumber CSV lawan MCP (3), dan kas keluar per tanggal untuk realisasi kas mingguan (4).
3. **Sesuaikan SRS** dengan penyimpangan di bagian 4 (`derived_total`, `isi_anggaran_kas`, hak kelola tahun, titik akhir baru, kode galat, `csv_import.file_content`, aturan CAPEX dari buku besar). Kode sudah menyebut kode spesifikasi, jadi penyesuaian cukup di dokumen.
4. **Jalankan UAT dengan data nyata**: peragaan R1 (siklus anggaran 2027 dari penyusunan sampai Ditutup) dan R2 (impor CSV, impor Excel) bersama GAF Manajer, Asisten Manajer Finance, dan Direktur.
5. **Kesiapan operasi**: cadangan dan pemulihan basis data, pemantauan dan peringatan, pengiriman surel sungguhan (`SMTP_*` belum tentu terisi), pembatasan laju endpoint masuk dan lupa kata sandi, dan penghapusan pengembalian tautan undangan di luar produksi.
6. **Rekonsiliasi neraca saldo pada impor** (SRS-I08) dan pilihan perlakuan baris identik.
7. **Perbaikan yang sudah terpetakan**: pemilih tahun, revisi versi dokumen tahunan, kolom realisasi pada kas mingguan setelah data kas keluar tersedia, Excel untuk CAPEX dan Kas Tahunan, hari libur nasional untuk pengingat.
8. **Pertimbangkan react-router** bila layar terus bertambah (rute hash buatan sendiri masih dipakai).
