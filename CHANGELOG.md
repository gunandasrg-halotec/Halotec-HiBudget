# Riwayat perubahan — HiBudget

Format: satu bagian per cerita (US-xx) sesuai `DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md`.
Dokumen acuan tidak pernah diubah dari repositori kode (K-01, K-02).

## Belum dirilis

### Sprint 15 — HPP per proyek, kode proyek sebagai tag Jurnal, margin realisasi (K-58 … K-60)

#### US-92 — Skema dan proyeksi HPP proyek

- Tabel `project_cost_line` (HPP per proyek × akun HPP × bulan) dan kolom `annual_budget_line.project_amount`
  (bagian proyeksi). `amount` tetap nilai efektif yang dibaca semua pembaca; HPP umum = `amount − project_amount`.
  Proyeksi ditulis ulang dari awal tiap biaya/kategori/akun proyek berubah (Carry Over, Berkontrak,
  Committed Work; Leads tidak). Akun 5-40000 selalu HPP umum. `PATCH /projects/:id/cost` (API-48),
  `POST /projects` menerima `hpp`, hak `ubah_hpp_proyek` (AMF, GAF, Direktur), audit `proyek.hpp_diubah`.

#### US-93 — Isian HPP proyek

- Dialog HPP proyek (akun × 12 bulan) dan tabel "Rencana proyek per bulan" pada form Tambah proyek
  (nilai, HPP per akun, total HPP, margin rencana dihitung saat diketik).

#### US-94 — Tab HPP

- Ringkasan HPP, rincian proyeksi hanya-baca per kategori → proyek → akun, dan HPP umum manual.

#### US-95 — Margin proyek

- Margin rencana (Rp dan %) per proyek, per kategori, dan total; "HPP belum diisi" bukan margin 100%.

#### US-96 — Excel HPP

- Lembar `Target Penjualan`, `HPP Proyek`, `HPP Umum`, `Beban Operasional`, `Lain-lain`; lembar lama
  `HPP` dibaca sebagai `HPP Umum`. Impor HPP proyek menolak utuh bila ada baris bermasalah.

#### US-97 — Kode proyek `#Client_Jenis_Nama_Tahun`

- Kode disusun otomatis (client, jenis, nama, tahun), unik tanpa membedakan huruf, dipakai sebagai tag
  di Jurnal; pemetaan jenis proyek → akun penjualan dapat diatur (`GET/PUT /projects/types`).

#### US-98 — Sinkron tag Jurnal

- Sinkron MCP membaca baris buku besar bertag (penjualan 4-_, biaya 5-_ kecuali 5-4*, dan 6-*) dan menulis
  ENT-29 `project_actual` serta ringkasan `jurnal_tag_seen` (idempoten per bulan). Tag dicocokkan persis
  dengan kode proyek; tag tak dikenal dilaporkan, tidak menghentikan sinkron; dua tag proyek → yang
  pertama menang. `GET /sync/project-tags` (API-49) dan kartu "Tag proyek di Jurnal". Kode proyek terkunci
  setelah ada transaksi bertag. Impor CSV tidak membawa tag.

#### US-99 — Margin realisasi

- RUL-38: invoice tanpa PPN − biaya bertag; ada di Proyek & Kategori, laporan Penjualan (per proyek dan
  kategori), dan ekspor PDF/Excel. "belum ada transaksi bertag" dan "—" untuk pembagi nol.

#### US-100 — Isian angka `#.###`

- Komponen `IsianUang` dan `formatKetikUang` (packages/shared): titik ribuan sambil diketik, kursor
  terjaga, hanya angka, kosong = 0; dipakai di seluruh layar berisian Rupiah.

### Pengosongan database sebelum go-live

- Skrip `pnpm -F api db:kosongkan` (`prisma/kosongkan-database.ts`, logika di
  `src/pemeliharaan/kosongkan-database.ts`): menghapus semua data kerja dalam satu transaksi
  (tahun anggaran, anggaran tahunan, proyek, kas, capex, realisasi, sinkronisasi, impor,
  notifikasi) dan mempertahankan COA (`account`, `account_group`), pengguna (`user`, `role`,
  `user_role`, `user_invitation`, `session`), konfigurasi bawaan (`cash_rule`, `cash_rule_account`,
  `csv_import_profile`), serta `audit_log` dan `approval`. Tanpa `--tulis` hanya ringkasan baris;
  `--tulis` meminta ketik HAPUS (`--yakin` melewati); `--termasuk-riwayat` mengosongkan juga
  `audit_log` dan `approval`. Aman diulang; menolak jalan bila ada tabel baru yang belum terdaftar.

### US-91 — Pengosongan data penjualan lama (draf)

- Skrip satu kali `pnpm -F api db:kosongkan-penjualan` (`prisma/kosongkan-penjualan-lama.ts`,
  logika di `src/proyek/kosongkan-penjualan.ts`): menghapus baris penjualan lama pada dokumen
  **draf** yang dipakai (cakupan awal 2027; `--tahun` untuk tahun lain) lalu membangun ulang proyeksi
  dari nilai proyek (US-86). Tanpa `--tulis` hanya menampilkan ringkasan (baris dihapus/dibuat, total
  sebelum → sesudah); dengan `--tulis` ringkasan ditampilkan lalu disimpan.
- Dokumen berlaku, diajukan, ditutup, atau draf yang bukan dokumen yang dipakai tidak disentuh dan
  dilaporkan sebagai temuan. Target Penjualan tidak berubah. Idempoten: dokumen yang sudah sama
  tidak diubah dan tidak dicatat. Tiap dokumen yang berubah dicatat di Log Audit
  (`anggaran_tahunan.penjualan_dikosongkan`).

### US-90 — Impor/ekspor Excel lembar penjualan per proyek

- Lembar penjualan berkas Excel kini per **proyek**: kolom **Kode Proyek** · Kode Akun · Nama Akun ·
  Kategori · Nama Proyek · Januari–Desember · Total (konstanta `KOLOM_PENJUALAN`). Nilai bulan =
  **nilai proyek** (ENT-09), termasuk Leads; impor menulisnya lalu membangun ulang proyeksi (US-86)
  dalam satu transaksi dan mencatat Log Audit per proyek. Lembar HPP, Beban Operasional, dan
  Lain-lain tidak berubah. Target Penjualan tidak ada di berkas.
- Baris tanpa Kode Proyek, dengan kode tak dikenal, akun atau kategori berbeda dari proyek, kode
  ganda, atau lembar tanpa kolom Kode Proyek menolak **seluruh** lembar penjualan; semua baris
  bermasalah dilaporkan sekaligus (lembar, nomor baris, sebab) dan tidak ada yang tersimpan sebagian.
- Hak mengimpor nilai penjualan mengikuti `ubah_nilai_proyek` (Asisten Manajer Finance, GAF Manajer,
  Direktur). Modul `impor/` (Jurnal) tidak memakai format ini dan tidak berubah.

### US-89 — Form Tambah proyek dengan nilai, dan ringkasan kategori

- Form **Tambah proyek** punya bagian opsional **Nilai proyek per bulan** (dua belas isian yang sama
  dengan dialog nilai; hanya untuk peran yang berhak mengubah nilai proyek). Kosong = nilai 0.
  `POST /projects` menerima `bulan`; nilai dan proyeksi ditulis dalam transaksi yang sama.
- Angka di kolom "Nilai proyek" bertanda pensil (✎) bagi yang berhak.
- Tabel ringkasan kategori menjadi Kategori · Jumlah proyek · Nilai proyek dengan baris "Total nilai
  proyek"; kolom "Anggaran kategori" dan "Belum dirinci per proyek" dihapus (juga dari API).
- Halaman memuat Target Penjualan dan blok pencapaian bertingkat serta catatan bahwa nilai proyek
  bukan target.

### US-88 — Pencapaian terhadap target, serapan tahunan, dan tiga angka Penerimaan Kas

- **Blok pencapaian bertingkat** (`BlokPencapaian`): (a) Carry Over + Berkontrak, (b) + Committed
  Work sebagai angka utama, (c) + Leads sebagai potensi; tiap tingkat menampilkan jumlah, persen, dan
  sisa terhadap Target Penjualan ("Target belum diisi" bila kosong). Tampil di tab Target Penjualan
  dan Dasbor; API `GET projects` dan Dasbor mengembalikan `pencapaian`.
- **Serapan penjualan** kini = penjualan tanpa PPN tahun berjalan s.d. bulan terakhir realisasi ÷
  Target Penjualan (Dasbor, Penjualan, Anggaran vs Realisasi). Rasio invoice/kas terhadap anggaran
  per kategori dihapus; diganti perbandingan **invoice terhadap nilai proyek** (hanya proyek yang
  tertaut ke Jurnal).
- **Penerimaan Kas tiga angka**: (1) dari invoice terbit tahun berjalan, (2) dari invoice tahun
  lalu, (3) total. Ekspor PDF/Excel mengikuti; label "Rencana penjualan (nilai proyek)".

### US-87 — Tab Target Penjualan baru

- Tab Target Penjualan (Anggaran Tahunan): kartu **Target Penjualan {tahun}** (satu nilai, tanpa PPN;
  "Target belum diisi" bila kosong; tombol Isi/Ubah hanya Direktur, terkunci saat diajukan atau
  ditutup) dan **rincian rencana penjualan** per kategori lalu per proyek (kode, nama, akun, bulan,
  total), hanya-baca, terlipat lebih dulu (`aria-expanded`). Leads ditandai di luar rencana.
- "+ Tambah akun penjualan" dan semua isian sel penjualan dihapus; kategori tanpa proyek tampil 0
  dengan tautan "+ Tambah proyek". Blok pencapaian bertingkat menyusul di US-88.

### US-86 — Rencana penjualan bulanan bersumber dari nilai proyek

- Baris penjualan dokumen tahunan (ENT-15) kini **proyeksi** nilai proyek (ENT-09): ditulis ulang
  dari awal (`apps/api/src/proyek/proyeksi.ts`) dalam transaksi yang sama setiap kali nilai,
  kategori, atau akun proyek berubah, atau proyek ditambah. Carry Over, Berkontrak, dan Committed
  Work diproyeksikan; **Leads tidak**. Mengganti akun memindahkan nilainya ke akun baru.
- Alasan memakai `annual_budget_line` sebagai proyeksi (keputusan teknis Claude Code): Laba Rugi,
  Anggaran Kas B2, Anggaran vs Realisasi, Penjualan, Dasbor, dan ekspor membaca tabel itu dan tidak
  berubah; dokumen versi lama/terkunci tetap seperti saat dibuat karena hanya dokumen yang sedang
  dipakai (`dokumenTahun`: berlaku, selain itu terbaru) dan masih draf/berlaku yang ditulis ulang.
  Dokumen diajukan/ditutup menolak (ERR-03).
- Jalur lain yang menulis baris penjualan dihapus: `PATCH /annual/:year/lines` dan
  `POST …/lines/add-account` menolak akun penjualan (ERR-04, 422). Impor Excel lembar penjualan
  menyusul di US-90.
- RUL-12 (Anggaran Kas B2) membandingkan Σ nilai invoice direncanakan dengan **nilai proyek
  kategori**; keterangan layar kini "Nilai proyek kategori …".
- Kemampuan baru `ubah_nilai_proyek` (Asisten Manajer Finance, GAF Manajer, Direktur) untuk
  `PATCH /projects/:id/budget`; menambah proyek dan mengubah kategori tetap `kelola_master`.
- Kode lama `tambahNilaiPendapatan` (penambahan selisih) dihapus.

### US-85 — Target Penjualan satu nilai per tahun (Direktur)

- Migrasi `20261219100000_us_85_target_penjualan` menambah `annual_budget.sales_target`
  (DECIMAL(18,2), boleh kosong; `down.sql` tersedia). Target mengikuti dokumen anggaran tahunan
  (status, pengajuan, persetujuan, penguncian) dan tanpa PPN (K-53).
- API `PUT /annual/:year/sales-target` (`{ nilai }`, `null` mengosongkan) dan `targetPenjualan`
  pada API-11. Kemampuan baru `isi_target_penjualan` hanya untuk Direktur; hak dokumen `isiTarget`
  hanya saat draf atau berlaku. Dokumen diajukan/ditutup menolak (ERR-03). Tiap perubahan tercatat
  di Log Audit (`anggaran_tahunan.target_penjualan_diubah`, nilai lama → baru, penanda Berlaku).
- Catatan: kode belum memiliki alur "versi baru" dokumen (hanya versi 1 yang dibuat); kolom
  menempel pada baris dokumen sehingga ikut versi bila alur itu kelak menyalinnya.

### US-84 — Istilah "Nilai proyek" di halaman Proyek & Kategori (K-51)

- Kolom, judul dialog, `aria-label`, toast, keterangan, dan catatan kaki memakai "nilai proyek"
  (bukan "nilai anggaran"); ringkasan Log Audit **baru** ikut ("Mengubah nilai proyek …"), catatan
  lama tidak diubah. Pemilih "Tahun anggaran" tidak berubah. Kolom "Anggaran kategori" tetap sampai
  US-89 menghapusnya. Uji penjaga teks: "Nilai anggaran" tidak boleh muncul.

### US-83 — Hapus "Salin dari tahun lalu"

- API-16 `POST /annual/:year/copy-from` dihapus beserta DTO dan layanan salin; rute lama menjawab 404. Catatan Log Audit lama (`anggaran_tahunan.disalin`) tidak diubah.
- Web: tombol dan modal "Salin dari tahun lalu" (anggaran maupun realisasi, termasuk baris HPP dan
  beban) dihapus; teks bantuan pengisian tidak lagi menyebutnya.

### US-82 — Potret piutang dan hutang per 31 Desember dengan peringatan (K-52, FR-35a)

- API-21 menjawab `peringatan: ['potret_belum_31_desember']` pada bagian piutang/hutang bila
  tanggal potret (`snapshot_date`) lebih awal dari 31 Desember tahun sebelumnya; perhitungan tetap
  berjalan. Jalur MCP memakai posisi terbuka saat ditarik dan mencatat tanggalnya sebagai potret.
- Tab Kas Tahunan menampilkan catatan "Posisi per tanggal tarik, bukan 31 Desember — tarik ulang
  setelah tutup buku." pada bagian piutang (B1) dan hutang (D1) yang sudah berisi baris dari
  Jurnal, serta pada ringkasan penarikan. Catatan hilang setelah tarik ulang pada atau sesudah
  31 Desember.

### US-81 — Penjualan dari invoice termasuk PPN; serapan dari penjualan tanpa PPN (K-53, K-54)

- Migrasi `20261217100000_us_81_ppn_invoice` menambah `real_invoice.tax_amount` (bawaan 0; `down.sql`
  tersedia). `amount` tetap total invoice termasuk PPN.
- Penarikan MCP mengisi PPN dari `tax_amount` invoice Mekari (dibagi berbobot ke baris invoice);
  impor CSV mengisinya dari kredit akun PPN keluaran `2-12100` pada transaksi Sales Invoice
  bernomor sama. CSV tanpa akun itu memberi peringatan bahwa PPN tak terpisah.
- Serapan, varians, laba kotor/operasional, dan rasio HPP/beban memakai penjualan tanpa PPN
  (invoice − PPN); Target Penjualan tanpa PPN. Layar tetap menampilkan penjualan termasuk PPN
  dengan baris PPN dan penjualan tanpa PPN terpisah (Dasbor, Penjualan, Anggaran vs Realisasi
  beserta memo PPN) dan ekspor PDF/Excel mengikuti.
- Bulan yang punya invoice tetapi tanpa nilai PPN ditandai "PPN belum terisi".

### US-80 — Angka uang tampil utuh dalam Rupiah (K-50)

- Semua angka uang memakai titik ribuan tanpa "jt"/"M" di tabel, grafik, isian, dan ekspor
  (`formatUang` di paket shared); isian menerima titik ribuan dan koma desimal.

### US-79 — Istilah Target Penjualan, Penjualan, dan Penerimaan Kas (K-51)

- Layar, ekspor, dan pesan server memakai istilah baru; "omzet" dan "Anggaran Pendapatan" tidak
  muncul lagi (uji penjaga `istilah-penjualan.test.ts`). Lembar Excel lama bernama "Pendapatan"
  tetap terbaca saat impor.

### US-78 — Konfigurasi produksi dan pesan ketersediaan (FR-37, K-42)

- `deploy.yml` dan `compose.prod.yml` meneruskan `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN` dari
  _repository secrets_ ke `.env` server dan kontainer API (opsional, pola `SMTP_*`); `.env.example`
  diperbarui.
- Pesan tak tersedia memakai bahasa pengguna tanpa nama variabel, alamat, atau token. Log server
  memuat sebab teknis dan membedakan token salah (404/401), server tak terjangkau, dan galat sumber;
  keadaan ketersediaan hanya dicatat saat berubah.
- Lencana sumber menampilkan "MCP tersedia — sinkron otomatis" dan tombol "Sinkronkan sekarang"
  aktif saat Jurnal tersedia; mode cadangan tidak berubah.
- Galat tak terduga dari pemetaan dibungkus menjadi galat sumber berpesan pengguna.

### US-77 — Metode realisasi `JurnalGatewayMcp` (FR-31 … FR-35a, RUL-32)

- Laba rugi, saldo bank, dan pengeluaran kas dihitung dari buku besar Mekari per bulan dengan
  aturan yang sama seperti impor CSV; derau pecahan angka mentah dibulatkan ke sen.
- Invoice penjualan (satu entri per baris, total bersama pajak, sisa pembulatan ke baris terakhir),
  penerimaan pembayaran (per alokasi invoice), perolehan aset, umur piutang dan hutang per dokumen.
- Fixture contoh respons dan uji e2e sinkronisasi dengan server MCP palsu lokal; uji tidak memanggil
  server produksi. Tool `profit_loss_list` dan `bank_summary_bank_summary` tidak dipakai (lihat
  `DOCS/issues/2026-12-16_temuan-awal-sprint-12-connector-mekari.md`).

### US-76 — `JurnalGatewayMcp` tersambung ke connector mekari-halotec (SRS-I01, SRS-I02)

- Klien MCP (Streamable HTTP) dengan daftar izin tool baca, timeout, retry 429/5xx berbackoff
  (404 tidak diulang), antrean satu per satu, paginasi, dan penyamaran token.
- Tanpa `MCP_JURNAL_URL`/`MCP_JURNAL_TOKEN` perilaku tetap: modul realisasi nonaktif (FR-37).

### Impor Daftar Akun (COA) dari berkas ekspor Jurnal (ENT-05, ENT-06, FR-02, BR-04)

- `POST /accounts/import` (hak `picu_sinkronisasi`): berkas `.xlsx` ekspor Daftar Akun Jurnal
  (base64). `terapkan: false` memeriksa dan memberi pratinjau akun baru, berubah, tetap, dan yang
  tidak ada di berkas; `terapkan: true` menulis kelompok dan akun dalam satu transaksi dengan satu
  baris audit `akun.coa_diimpor`. Tidak menghapus akun dan tidak mengubah lokasi akun yang ada;
  akun baru diberi lokasi tebakan dari nama (Medan/Jakarta/Bersama).
- Layar Daftar Akun: tombol "Impor COA dari Jurnal" dengan modal pratinjau lalu terapkan.
- `bacaCoa` menerima isi berkas, memeriksa kepala kolom, dan tidak lagi menandai baris tunggal
  tanpa anak (mis. `5-40000 Income Tax (PPh 22/23)`) sebagai kelompok.

### US-75 — Aktivasi, Setel ulang, dan Tautan tidak berlaku (FR-44f, FR-44g)

- `HalamanAktivasi` memakai tata letak akses untuk keadaan memeriksa tautan, borang, berhasil, dan
  tautan tidak berlaku (judul "Tautan tidak berlaku"; empat pesan sebab tetap dipakai).
- Daftar syarat "Minimal 12 karakter" dan "Kedua kata sandi sama" berubah hijau saat terpenuhi;
  tombol simpan redup (`aria-disabled`) sampai keduanya terpenuhi, bila ditekan lebih dulu muncul
  pesan syarat yang kurang tanpa permintaan ke server. Label tombol: "Simpan dan aktifkan" (aktivasi)
  dan "Simpan kata sandi" (setel ulang); keadaan berhasil berjudul "Kata sandi tersimpan".

### US-74 — Tata letak baru layar Masuk dan Lupa kata sandi (FR-44f)

- Komponen bersama `tataletak/TataLetakAkses.tsx`: panel merek gelap bermotif sirkuit
  ("Rencanakan, Pantau, Kendalikan.") dan panel isian terang berlogo HALOTEC; ≤ 900 px panel merek
  menjadi pita ringkas. Space Grotesk disertakan lewat `@fontsource/space-grotesk` (tanpa CDN).

### US-73 — Isian kata sandi selebar borang

- `IsianKataSandi` kini `w-full`; isian dan tombol mata mengisi lebar kartu.

### US-72 — Pesan server dan berkas ekspor tanpa kode acuan (NFR-06)

- Alasan realisasi kosong (`packages/shared/src/realisasi.ts`), catatan kaki ekspor PDF/XLSX
  (Anggaran Kas, Anggaran vs Realisasi, Pendapatan), pesan validasi impor, pesan galat, dan
  ringkasan Log Audit **baru** tidak lagi memuat kode acuan dokumen (`BR-`, `K-`, `FR-`, dll.).
  Catatan audit lama tidak diubah; kode galat internal `ERR-01`…`ERR-06` tetap ada. Tanpa migrasi.

### US-71 — Teks layar web tanpa kode acuan (NFR-06)

- Kode acuan dibuang dari keterangan, catatan, kaki tabel, petunjuk isian, label dialog, tooltip,
  dan teks layar "belum tersedia"; kalimat penjelas tetap utuh. Komentar dan nama uji tidak diubah.
- Uji penjaga `apps/web/src/tanpa-kode-acuan.test.ts` gagal bila teks di luar komentar memuat pola
  kode acuan.

### US-70 — Cip kode acuan di kepala layar dihapus (NFR-06)

- `KepalaLayar` tidak lagi menerima prop `kode`; cip kode juga dihapus dari layar Pengguna dan
  Log Audit.

### US-69 — Tampilkan/sembunyikan kata sandi (FR-44e)

- Komponen `IsianKataSandi` (tombol mata, bawaan tersembunyi, `type="button"`, label
  "Tampilkan/Sembunyikan kata sandi") dipakai pada layar Masuk dan Aktivasi/setel ulang (kata
  sandi baru dan pengulangannya diatur sendiri-sendiri).

### PB-04 — Pemilih tahun anggaran

- Bilah atas memuat **pemilih tahun anggaran** (mockup v1.0 rev. 1): daftar tahun beserta statusnya
  ("2026 — Ditutup"). Layar Anggaran Tahunan, Anggaran Kas, Proyek, Aset & CAPEX, Dasbor,
  Pendapatan, Anggaran vs Realisasi, dan Laporan Kas Mingguan mengikuti tahun terpilih; kunci
  permintaan memuat tahun sehingga angka satu tahun tidak tampil di tahun lain.
- Tahun Ditutup terbuka sebagai hanya-baca; tombol **Buka kembali** tetap hanya untuk Direktur
  (K-20, K-24; hak datang dari API per dokumen). Sebelumnya layar selalu pindah ke tahun terbaru
  yang belum ditutup sehingga tombol itu tidak pernah terlihat.
- Pilihan hanya di memori peramban dan direset saat keluar; tanpa pilihan, tahun aktif seperti
  sebelumnya. Tanpa perubahan API dan tanpa migrasi basis data.

### PB-03 — Pengeluaran kas per minggu (K-41, RUL-32)

- Migrasi `20261213160000_pb_03_pengeluaran_kas`: tabel baru `real_cash_out` (tanggal, nomor
  transaksi, jumlah, `source`, `sync_run_id`); hanya menambah tabel, aman atas data yang ada.
- `JurnalGateway.pengeluaranKas` (berkas CSV: `hitungPengeluaranKas`, `jurnal/pengeluaran-kas.ts`):
  mutasi kredit akun `1-11xxx` per tanggal dan nomor transaksi; pemindahan antarrekening dikeluarkan
  dengan memasangkan debit dan kredit bertanggal dan bernomor sama (sisa kredit, mis. biaya admin
  transfer, tetap pengeluaran). Ditulis oleh `SalinanRealisasiService` hanya untuk bulan yang
  diterima (SRS-I12). MCP belum terbit: metode itu menjawab "tidak tersedia".
- Laporan Kas Mingguan: baris TOTAL PENGELUARAN memuat realisasi per minggu 1–4 (RUL-13) dan total
  bulan = jumlah empat minggu bila bulan memuat mutasi kas; selain itu tetap turunan lama dan "—".
  Rincian per baris anggaran tetap "—" dengan penjelasan.
- Temuan: jumlah ini lebih besar dari turunan lama pada buku besar nyata, lihat
  `DOCS/issues/2026-12-13_pengeluaran-kas-per-minggu-vs-turunan.md`.

### PB-02 — Sinkron dan impor hanya mengganti bulan yang datanya diterima

- `SalinanRealisasiService.tarik` (dipakai sinkron MCP dan impor CSV) kini menghapus lalu menulis
  tabel `real_*` (akun per bulan, invoice, CAPEX, penerimaan, saldo bank)
  **hanya untuk bulan yang benar-benar dikembalikan sumber**; bulan lain tetap utuh beserta
  `source` dan `sync_run_id`-nya. Tidak ada prioritas antarsumber: sumber terakhir yang mengirim
  data sebuah bulan menjadi pemilik bulan itu (K-39, SRS-I12, SRS-I04).
- Sebelumnya sinkron yang hanya memuat 2027 menghapus seluruh rentang tahun, termasuk realisasi
  2026 hasil `seed:jurnal` atau impor CSV.
- Tanpa migrasi basis data. Uji: `test/sinkron-per-bulan.e2e-spec.ts`. `test/bantu-e2e.ts` boleh
  memakai PostgreSQL sendiri lewat `E2E_PG_URL` bila Docker tidak tersedia.

### US-26 — Mode presentasi Anggaran Tahunan

- Tombol **⛶ Mode presentasi** di kepala Anggaran Tahunan (mockup `.fsmode`): layar penuh
  peramban bila diizinkan, bilah judul dengan versi, status, dan pemindah tab, tabel lebih
  besar, baris tombol isian disembunyikan. Keluar dengan **Esc**, tombol **✕ Keluar (Esc)**,
  atau saat peramban meninggalkan layar penuh.

### US-25 — Salin dari anggaran/realisasi tahun lalu

- API-16 `POST /annual/:year/copy-from` (`sumber: anggaran|realisasi`, `timpa: true` wajib):
  menimpa seluruh baris laba rugi dokumen tahun ini dengan anggaran tahun lalu (kategori ikut)
  atau realisasi Jurnal tahun lalu (pendapatan ke kategori Berkontrak). Akun nonaktif/kelompok
  dilewati dan disebutkan; CAPEX dan nilai proyek tidak disalin. Hanya penyusun utama; dicatat
  di Log Audit (`anggaran_tahunan.disalin`) dengan total sebelum/sesudah.
- Web: tombol **Salin dari tahun lalu** di kepala Anggaran Tahunan dengan modal pilihan sumber
  dan peringatan penimpaan.
- Keputusan kecil Sprint 3 dicatat di `DOCS/issues/2026-12-13_pertanyaan-po-sprint-3.md`.

### US-27 — Penyuntingan setelah Berlaku dan pencatatan audit

- Dokumen **berlaku** tetap dapat disunting (K-24); setiap perubahan nilai (baris anggaran,
  tambah akun, CAPEX, item aset, nilai dan kategori proyek) diberi akhiran ringkasan audit
  "— penyesuaian setelah Berlaku (K-24)".
- Dokumen **diajukan**/**ditutup** menolak seluruh penyuntingan nilai dengan 409 ERR-03,
  termasuk pindah kategori proyek yang sebelumnya lolos; Super User tidak melewati (SRS-S08).
- Uji e2e baru `penyesuaian-berlaku.e2e-spec.ts` mencakup semua titik akhir penyuntingan.

### US-23 — Tab Laba Rugi

- API-15 `GET /annual/:year/income-statement`: laba rugi hasil hitung dari baris anggaran
  (RUL-01 pendapatan atas seluruh kategori, RUL-02 laba kotor/operasional/sebelum pajak,
  RUL-03 CAPEX sebagai memo). Perhitungan berupa fungsi murni dengan uji satuan.
- Web: tab **Laba Rugi** sesuai `lrTab` mockup — susunan `IS (Rp)`, kelompok akun yang dapat
  dibuka, baris laba disorot, nilai negatif merah, memo CAPEX, dan tautan ke tab isian.

### US-22 — Tab CAPEX

- API baru `PATCH /annual/:year/capex` (AMF / Super User, dokumen draf atau berlaku) mengubah
  nilai CAPEX per item aset × bulan; sel tanpa perubahan dilewati, perubahan tercatat di Log
  Audit (`capex.nilai_diubah`) dengan nilai sebelum/sesudah.
- Web: tab **CAPEX** sesuai `capexTab` mockup — catatan K-10, tombol **+ Tambah item aset**
  (modal yang sama dengan layar Item Aset CAPEX, kini komponen bersama), baris per item dengan
  cip kategori, sel isian juta rupiah, Total, dan baris TOTAL CAPEX.

### US-24 — Tambah baris akun dari COA

- Tab HPP, Beban Operasional, dan Lain-lain mendapat tombol **+ Tambah baris akun** (mockup
  `addRow`): jumlah akun COA bagian itu yang belum dianggarkan, modal pemilihan akun, dan baris
  baru bernilai nol (API-14, sudah ada sejak US-20). Hanya penyusun utama; bila semua akun
  sudah dianggarkan, layar memberi tahu tanpa membuka modal.
- Modal tambah akun pendapatan memakai label dan catatan BR-04 dari mockup `addRev`.

### US-21 — Tab HPP, Beban Operasional, Lain-lain

- API-12 menyertakan `induk` per baris: akun induk menurut susunan `IS (Rp)` (`5-31100` →
  `5-30000`; bagian 8/9 → `8-00000`/`9-00000`, seperti `G` mockup).
- Web: tab **HPP**, **Beban Operasional**, dan **Lain-lain** sesuai `costTab` mockup — baris
  bagian, kelompok dengan jumlah per bulan yang dapat dibuka/ditutup, akun dengan cip lokasi,
  sel isian juta rupiah, baris terkunci di luar cakupan staf (K-15), dan TOTAL bagian.

### Perbandingan visual Sprint 2

- Angka anggaran ditampilkan dan diisi dalam **juta rupiah satu desimal** (SRS-U07) pada tab
  Pendapatan, Proyek & Kategori, dan Item Aset CAPEX; disimpan tetap rupiah penuh.
- Cip kode acuan dan susunan kartu Aturan Waktu Kas disamakan dengan mockup
  (`DOCS/issues/2026-12-13_perbandingan-visual-mockup-sprint-2.md`).

### US-16 — Perpindahan kategori memindahkan nilai anggaran proyek

- Migrasi `us_16_anggaran_proyek`: ENT-09 `project_budget_line` (proyek × tahun × bulan).
- `PATCH /projects/:id/budget` mengisi nilai anggaran proyek dua belas bulan (Asisten Manajer
  Finance, Direktur lewat Super User; hanya selama anggaran tahunan dapat disunting).
- `PATCH /projects/:id/category` kini memindahkan nilai proyek dari kategori lama ke kategori
  baru pada akun pendapatan proyek, bulan per bulan, dalam satu transaksi; total pendapatan
  tidak berubah (FR-04a, BR-11, K-26). Audit mencatat nilai yang dipindahkan dan akunnya.
- `GET /projects` menyertakan nilai per proyek dan ringkasan per kategori (nilai proyek
  terdaftar, belum dirinci per proyek, anggaran kategori).
- Web: tabel ringkasan kategori dan kolom nilai anggaran pada layar **Proyek & Kategori**;
  modal isian nilai per bulan (`DOCS/issues/2026-12-12_isian-nilai-anggaran-proyek.md`).

### US-20 — Tab Pendapatan (kategori × akun × bulan)

- Migrasi `us_20_baris_anggaran_tahunan`: ENT-15 `annual_budget_line` (dokumen, akun,
  kategori — wajib untuk akun pendapatan, bulan 1–12, nilai). Keunikan (dokumen, akun,
  kategori, bulan) dijaga dua indeks unik parsial karena kategori kosong untuk akun lain.
- API-12 `GET /annual/:year/lines?tab=`: baris per akun (dan per kategori untuk pendapatan)
  dengan nilai 12 bulan, total, dan hak sunting per baris.
- API-13 `PATCH /annual/:year/lines`: penyuntingan massal, semua atau tidak sama sekali.
  Hak per baris ditegakkan di API (SRS-S05): pendapatan hanya Asisten Manajer Finance
  (Direktur lewat Super User); akun lain menurut cakupan lokasi pengguna. Ditolak saat
  dokumen diajukan atau ditutup (BR-02). Satu catatan audit per penyimpanan, berisi sel lama
  dan baru.
- API-14 `POST /annual/:year/lines/add-account`: akun COA laba rugi yang aktif dan belum
  dianggarkan ditambah sebagai baris bernilai nol (FR-06a). Daftar Akun kini menandai akun
  yang **belum dianggarkan** pada tahun aktif.
- Web: tab **Pendapatan** sesuai `revTab` mockup — baris akun, empat baris kategori yang
  dapat diisi per bulan, total per kategori, TOTAL PENDAPATAN, dan modal **+ Tambah akun
  pendapatan**.

### US-17 — Item aset CAPEX

- Migrasi `us_17_item_aset_capex`: ENT-10 `capex_item` (kode `A-n`, nama, kategori aset) dan
  ENT-16 `capex_line` (dokumen tahunan × item × bulan 1–12, unik).
- API-08 `GET /capex-items?year=` (nilai per bulan dari dokumen tahun itu dan total CAPEX),
  `POST` (item baru + nilai pada bulan perolehan), `PATCH /capex-items/:id`,
  `DELETE /capex-items/:id?year=`. Mengubah: Asisten Manajer Finance (Direktur lewat Super
  User); tambah/hapus hanya selama dokumen tahunan dapat disunting (BR-02). Audit tiap
  perubahan. Item yang bernilai pada dokumen lain tidak dapat dihapus
  (`DOCS/issues/2026-12-12_item-aset-capex-ubah-hapus.md`).
- Web: layar **Item Aset CAPEX** sesuai `P.aset` dengan modal tambah (nama, kategori, bulan
  perolehan, nilai) serta tindakan Ubah · Hapus. `TombolTautan` dipindah ke `komponen/`.

### US-19 — Dokumen anggaran tahunan

- Migrasi `us_19_dokumen_anggaran_tahunan`: ENT-14 `annual_budget` (versi, status
  `draf/diajukan/berlaku/ditutup`, jejak persetujuan GAF dan Direktur, penutupan). Indeks unik
  parsial menjaga satu versi berlaku per tahun (BR-01). Tahun yang sudah ada mendapat versi 1.
- Membuat tahun anggaran sekaligus membuat dokumen versi 1 berstatus draf; status tahun
  mengikuti dokumen. `GET /fiscal-years` menyertakan `versiBerlaku`.
- API-11 `GET /annual/:year`: dokumen berlaku (atau versi terbaru), status tampil
  (menunggu GAF/Direktur), hak pengguna (isi, ajukan, setujui, tutup, buka kembali), dan
  cakupan pengisian (K-15). Penjaga keadaan mengenali dokumen `anggaran_tahunan` (BR-02).
- Web: kerangka layar **Anggaran Tahunan** sesuai `P.tahunan` — cip versi dan status, alur
  persetujuan, catatan sesuai keadaan, dan tujuh tab (Laba Rugi lebih dulu, FR-14a). Isi tab
  menyusul di US-20 s.d. US-23 dan US-35.

### US-18 — Aturan waktu kas

- Migrasi `us_18_aturan_waktu_kas`: ENT-11 `cash_rule`, ENT-12 `cash_rule_account`, ENT-13
  `revenue_collection_rule`, enum `waktu_kas` dengan sebelas pilihan mockup
  (`DOCS/issues/2026-12-12_pilihan-waktu-kas.md`).
- API-09 `GET/POST/PATCH/DELETE /cash-rules`, `GET /cash-rules/uncovered`; API-10
  `GET/PATCH /revenue-collection-rules`. Mengubah: Asisten Manajer Finance (Direktur lewat
  Super User). Audit tiap perubahan.
- **Akun biaya belum tercakup** (RUL-06) dan **akun tercakup dua aturan** (FR-17a)
  dikembalikan bersama daftar aturan. Hapus aturan mengembalikan jumlah akun terdampak.
- Aturan bawaan `KAS_RULES` mockup dipasang `pnpm seed:jurnal` bila belum ada aturan.
- Web: layar **Aturan Waktu Kas** sesuai `P.aturan`. Kolom nilai per bulan terisi setelah
  anggaran tahunan dan kas tahunan dibangun.

### US-15 — Master proyek & kategori pendapatan

- Migrasi `us_15_master_proyek`: ENT-07 `project`, ENT-08 `project_year` (kategori unik per
  proyek × tahun anggaran), enum `kategori_pendapatan` dengan empat kategori (FR-04, K-26).
- API-07 `GET /projects?year=` (seluruh peran), `POST /projects`, `PATCH /projects/:id`
  (menautkan produk Jurnal, BR-10), `PATCH /projects/:id/category` — Asisten Manajer Finance
  (Direktur lewat Super User), hanya selama tahun anggarannya dapat disunting. Audit tiap
  perubahan.
- Proyek tanpa produk Jurnal diperbolehkan (K-16). Kode mengikuti mockup: `P-27-01`.
- Akun proyek wajib akun pendapatan COA (ERR-04).
- Web: layar **Proyek & Kategori** sesuai `P.proyek`; modal Tambah proyek diberi isian akun
  pendapatan (`DOCS/issues/2026-12-12_tambah-proyek-butuh-akun.md`).

### US-14 — Daftar akun (COA) dan lokasi akun

- API-06 `GET /accounts?section=&unbudgeted=&q=` — akun laba rugi (pendapatan, HPP, beban
  operasional, lain-lain) beserta kelompok, lokasi, dan penanda **belum dianggarkan** (FR-06a).
  Penanda baru hidup setelah tahun aktif punya dokumen anggaran (US-19/US-20).
- `PATCH /accounts/:id/location` — satu-satunya perubahan akun di HiBudget (FR-05a, BR-04);
  Admin dan Asisten Manajer Finance (kemampuan `kelola_lokasi_akun`), bercakupan (SRS-S05),
  dengan audit sebelum/sesudah.
- **Menutup uji negatif cakupan US-10 lewat HTTP**: staf Medan dan AMF bercakupan Medan
  ditolak pada akun Jakarta dan akun bersama.
- Web: layar **Daftar Akun (COA)** sesuai `P.akun`; pilihan lokasi hanya bagi yang berhak
  dan hanya pada akun di dalam cakupannya.
- Tanpa migrasi Prisma: ENT-05 dan ENT-06 sudah ada sejak US-68.

### US-13 — Tahun anggaran

- API-05 `GET /fiscal-years` (seluruh peran), `POST /fiscal-years` (GAF Manajer, Admin,
  Direktur lewat Super User), `PATCH /fiscal-years/:year` untuk saldo kas awal (juga Asisten
  Manajer Finance). Setiap perubahan menulis satu baris audit dalam transaksi yang sama.
- **Satu tahun aktif**: tahun terbaru yang belum ditutup, dihitung (`tahunAktif` di
  `@hibudget/shared`), tidak disimpan. Bilah atas kini memakai tahun aktif dari API, bukan
  angka 2027 yang ditulis tetap.
- Tahun baru selalu berstatus `penyusunan`; perubahan saldo kas awal ditolak bila tahunnya
  `diajukan` atau `ditutup` (ERR-03), Super User pun.
- Kemampuan baru `kelola_tahun_anggaran` mengikuti mockup; dicatat di
  `DOCS/issues/2026-12-12_hak-tahun-anggaran.md`.
- Web: layar **Tahun Anggaran** sesuai `P.tahun` (Tahun · Status · Versi Berlaku · Catatan).
- Pembantu uji e2e bersama `apps/api/test/bantu-e2e.ts` untuk cerita Sprint 2.
- Tanpa migrasi Prisma: ENT-04 sudah ada sejak US-02.

### US-12 — Log audit hanya-tambah dan layarnya

- API-36 `GET /audit?entity=&entityId=&from=&to=&limit=&cursor=` — hanya GAF Manajer dan Admin
  (Direktur lewat Super User). Dibaca dari yang terbaru, berhalaman dengan kursor 50 baris.
- Log audit **tidak punya titik akhir tulis, ubah, maupun hapus**. Penulisannya selalu
  menyertai tindakan yang dicatatnya, dalam transaksi yang sama (SRS-A05).
- Nama pelaku diambil terpisah dari tabel pengguna; `audit_log` sengaja menyimpan
  `actor_user_id` tanpa kunci asing agar baris audit tetap utuh walau penggunanya kelak dihapus.
- Peristiwa tanpa sesi — percobaan masuk gagal, permintaan setel ulang untuk surel tak dikenal —
  tetap tercatat dan terbaca, ditandai **Sistem**.
- Web: layar **Log Audit** sesuai mockup (Waktu · Pelaku · Kegiatan) dengan muat lebih banyak.
  Kolom Pelaku menyebut nama orang, bukan hanya peran; lihat
  `DOCS/issues/2026-12-12_layar-log-audit-menyebut-orang.md`.
- Uji e2e membuktikan `UPDATE` dan `DELETE` pada `audit_log` ditolak **basis data** (SRS-D05),
  termasuk `DELETE` tanpa syarat, sehingga log tidak dapat dikosongkan.
- Tanpa migrasi Prisma: tabel, pemicu, dan penulisannya sudah ada sejak US-06.

### US-11 — Super User (Direktur)

- Urutan persetujuan ditulis sebagai kebijakan bersama (`persetujuan.ts`): tahap anggaran
  tahunan berjenjang (GAF Manajer → Direktur, K-04) dan anggaran kas paralel (K-12).
- **Direktur tidak dapat memutuskan tahap `menunggu_gaf`** walau seluruh tindakan lain
  terbuka baginya (SRS-S08, K-31). Pada anggaran kas ia mengisi kursi Direktur saja; kursi
  yang sudah terisi tidak dapat diisi dua kali, sehingga satu orang tidak menempati dua kursi.
- `peranAktor()` memilih peran pelaku secara pasti untuk `audit_log`, dengan peran Super User
  selalu menang — penanda peran yang diminta SRS-S08. Sebelumnya peran pelaku diambil dari
  urutan abjad daftar peran dengan cadangan `'admin'`, sehingga Direktur yang juga Admin
  tercatat sebagai Admin, dan pengguna tanpa peran tercatat sebagai Admin pula.
- Seluruh menu terbuka bagi Direktur sejak US-05, dan pemeriksaan peran dilewatinya sejak
  US-10; keduanya tetap diuji di sini.

### US-10 — Penegakan peran × cakupan di API

- Matriks hak akses SRS §6.2 dipindahkan ke `@hibudget/shared` sebagai daftar **kemampuan**
  (`bolehKemampuan`), dipakai bersama oleh API dan layar. Titik akhir menyebut kemampuan,
  bukan peran, sehingga matriksnya hanya ada di satu tempat.
- `PenjagaKemampuan` menggantikan penjaga peran sederhana dari US-07; `@Butuh('…')` dipasang
  pada titik akhir pengguna dan undangan.
- `PenjagaCakupan` (ScopeGuard, SRS-S05): membandingkan `user.scope` dengan `account.location`.
  Cakupan Kantor Medan/Jakarta hanya akun berlokasi sama; akun **bersama** hanya untuk cakupan
  Semua unit. Cakupan melekat pada pengguna, bukan perannya (K-30) — Asisten Manajer Finance
  bercakupan Medan pun ditolak di akun Jakarta.
- `PenjagaKeadaanDokumen` (DocumentStateGuard, SRS-S06): tindakan hanya pada keadaan dokumen
  yang diizinkan, dengan ERR-03. Pencari keadaan pertama: tahun anggaran (ENT-04).
- Ketiganya dipasang menyeluruh dan tidak melakukan apa pun tanpa dekoratornya, sehingga titik
  akhir baru cukup menambahkan dekorator.
- **Super User (SRS-S08):** Direktur melewati pemeriksaan peran, tetapi tidak melewati
  pemeriksaan keadaan dokumen dan tidak dapat memutuskan tahap persetujuan milik GAF Manajer.
- Uji negatif cakupan ada pada tingkat penjaga; bentuk HTTP-nya menunggu rute bercakupan
  pertama — lihat `DOCS/issues/2026-12-12_uji-negatif-cakupan-belum-lewat-http.md`.

### US-09 — Administrasi pengguna

- API-04 `GET /users`, `POST /users`, `PATCH /users/:id/roles`, `PATCH /users/:id/scope`,
  `PATCH /users/:id/status` — hanya Admin; Direktur lolos sebagai Super User (K-31).
- Pengguna baru lahir berstatus `menunggu_aktivasi` **tanpa kata sandi** dan langsung menerima
  tautan undangan, seperti pada mockup (FR-44b, FR-44d, K-37).
- Surel ganda ditolak, termasuk yang hanya berbeda huruf besar; `GET /users` menyebut peran
  yang tidak dipegang satu pun pengguna aktif agar layar dapat memperingatkannya (FR-44b).
- Menonaktifkan pengguna mencabut seluruh sesinya dan tautan undangannya saat itu juga.
  Mengaktifkan kembali pengguna yang belum pernah menetapkan kata sandi mengembalikannya ke
  `menunggu_aktivasi`, bukan `aktif`.
- Admin tidak dapat menonaktifkan akunnya sendiri maupun mencabut peran Admin/Direktur dari
  dirinya sendiri — tanpa itu tidak ada jalan kembali lewat layar mana pun.
- `POST /users/:id/reset-password` mengirim tautan setel ulang dari layar admin dan mencatat
  Admin sebagai pelakunya; lihat `DOCS/issues/2026-12-12_setel-ulang-dari-layar-admin.md`.
- Setiap perubahan ditulis ke `audit_log` dalam transaksi yang sama, lengkap dengan nilai
  sebelum dan sesudah (SRS-A05).
- Web: layar **Pengguna & Peran** sesuai mockup — tabel pengguna dengan peran dan cakupan yang
  dapat diubah di tempat, modal tambah pengguna tanpa isian kata sandi, peringatan peran tanpa
  pengguna aktif, dan tabel "Hak tiap peran".
- Tanpa migrasi Prisma: seluruh kolom yang dipakai sudah ada sejak US-02 dan US-07.

### US-08 — Setel ulang kata sandi lewat tautan

- `POST /auth/forgot-password` dan `POST /auth/reset-password` (API-04a), memakai mekanisme
  tautan sekali pakai yang sama dengan undangan (SRS-S09).
- Jawaban permintaan selalu sama untuk surel terdaftar maupun tidak; permintaan untuk surel
  tak dikenal atau akun nonaktif tetap dicatat di log audit.
- Setelah kata sandi diganti: kata sandi lama tidak berlaku, seluruh sesi dicabut, dan akun
  yang terkunci karena salah berulang ikut terbuka.
- Web: tautan "Lupa kata sandi?" di layar masuk dan layar setel ulang yang memakai halaman
  tautan yang sama dengan aktivasi.

### US-07 — Undangan dan aktivasi akun

- `POST /users/:id/invite` (Admin dan Super User) mengirim tautan aktivasi; `GET /auth/invitation/:token`
  memeriksa tautan; `POST /auth/activate` menetapkan kata sandi.
- Tautan diacak 32 byte, berlaku 72 jam, sekali pakai, dan hanya hash SHA-256-nya yang disimpan.
  Undangan baru membatalkan undangan lama yang masih hidup (SRS-S09).
- Kata sandi hanya ditetapkan pemiliknya sendiri; Admin tidak pernah mengetahuinya (FR-44d, K-37).
- Aktivasi mengaktifkan akun, menghapus hitungan gagal, dan mencabut seluruh sesi lama.
- Antarmuka `SaluranNotifikasi` (FR-28) dengan implementasi log; pengiriman surel sesungguhnya US-61.
- Penjaga peran sederhana `@Peran()` yang meloloskan Super User (K-31); penegakan penuh US-10.
- Web: layar aktivasi pada `#/aktivasi?token=…`, dengan ulangi kata sandi dan pesan untuk tautan
  kedaluwarsa, sudah dipakai, atau dibatalkan.
- Migrasi `US-07_undangan_sekali_pakai`: kolom `purpose` dan `revoked_at` pada `user_invitation`.

### US-06 — Masuk dengan akun lokal

- API-01 `POST /auth/login`, API-02 `POST /auth/refresh` dan `/auth/logout`, API-03 `GET /me`.
- Kata sandi Argon2id dengan parameter SRS-S01 (m=64MB, t=3, p=4), minimal 12 karakter.
- Sesi memakai JWT akses 15 menit dan token penyegar 7 hari pada cookie `httpOnly`,
  `SameSite=Lax`, `Secure` di produksi (SRS-S02). Token penyegar diputar setiap pembaruan;
  hanya hash SHA-256-nya yang disimpan di tabel `session`, sehingga sesi dapat dicabut.
- Lima percobaan gagal berturut-turut mengunci akun 15 menit; setiap percobaan, penguncian,
  masuk, dan keluar tercatat di `audit_log` (SRS-S04).
- Penyedia autentikasi berada di balik antarmuka `PenyediaAuth` (SRS-S03), sehingga penyedia
  lain dapat ditambahkan tanpa mengubah pengendali maupun penjaga.
- Seluruh titik akhir tertutup secara bawaan; `@Publik()` membuka yang perlu terbuka.
- Validasi masukan memakai Zod lewat `nestjs-zod`; galat mengikuti bentuk baku `ERR-01`.
- Migrasi `US-06_sesi_dan_audit`: tabel `session`, tabel `audit_log` (ENT-24) beserta pemicu
  yang menolak `UPDATE` dan `DELETE` (SRS-D05), serta kolom penguncian pada `user`.
- Web: layar masuk, gerbang sesi yang mencoba `refresh` sekali sebelum meminta masuk ulang,
  identitas dan tombol keluar di kepala halaman; pemilih peran sementara US-05 dicabut.
- `pnpm seed:dev` membuat tujuh pengguna contoh untuk pengembangan.

### US-05 — Kerangka tata letak aplikasi

- `apps/web/src/tataletak/`: menu samping (kelompok dan 15 menu dari mockup, lengkap dengan
  peran yang boleh melihatnya), kepala halaman dengan cip tahun anggaran, remah jalur,
  lencana status Jurnal, dan identitas pengguna.
- Rute berbasis tanda pagar (`#/dasbor`) tanpa pustaka perute; jalur yang tidak dikenali atau
  yang di luar hak lihat dialihkan ke menu pertama peran tersebut.
- Layar yang belum dibangun menampilkan penanda cerita pembangunnya; galeri komponen US-04
  pindah ke `#/galeri`.
- Sesi pengguna sementara dengan pemilih peran di kepala halaman, sampai US-06 tersedia.
- 14 uji baru: hak lihat tiap peran, jalur aktif, pengalihan, dan pergantian peran.

### US-04 — Token desain dan komponen dasar

- `apps/web/src/index.css`: token HALOTEC dari mockup v1.0 sebagai `@theme` Tailwind 4
  (merah #D52B39, arang #3a3b40, status, kategori pendapatan, radius, bayangan, huruf),
  utilitas `.angka` (SRS-U06), dan gaya tabel seragam `.tabel`.
- `apps/web/src/komponen/`: Tombol, Kartu, Cip, Catatan, Kpi, Tab, Segmen, Tabel/Baris,
  BilahKemajuan, Bidang isian, Modal, dan Toast — seluruhnya diturunkan dari mockup.
- `apps/web/src/halaman/GaleriKomponen.tsx`: galeri yang memperlihatkan token dan komponen
  berdampingan untuk dibandingkan dengan mockup.
- Uji komponen dengan Vitest + jsdom + Testing Library (18 uji).
- `packages/shared` kini juga membangun keluaran ESM, agar dapat dipaket oleh Vite.

### US-68 — Perkakas data uji dari berkas Jurnal nyata

- `apps/api/src/jurnal/`: pengurai buku besar Jurnal (`pengurai-buku-besar.ts`) serta pembaca
  daftar akun XLSX, neraca, dan umur piutang. Seluruh uang dihitung dengan Decimal (SRS-A06).
- `pnpm seed:jurnal`: mengisi basis data pengembangan dari berkas di `DOCS/data/` — 197 akun,
  tahun anggaran 2026 beserta kas awal, realisasi per akun per bulan, invoice, penerimaan,
  saldo kas/bank akhir bulan, dan piutang terbuka per pelanggan. Dapat dijalankan berulang.
- Rekonsiliasi dijalankan sebelum menulis dan gagal nyaring bila meleset: total debit = total
  kredit (Rp 100.628.743.657,65), saldo 37 akun cocok dengan neraca 30/11/2026, dan umur
  piutang cocok dengan saldo piutang usaha (toleransi Rp 5). Diuji di
  `src/jurnal/rekonsiliasi.test.ts` dan `test/seed-jurnal.e2e-spec.ts` (SRS-T04).
- Migrasi `US-68_data_jurnal`: `fiscal_year` (ENT-04), `account_group` (ENT-06), `account`
  (ENT-05), `sync_run` (ENT-25), `real_account_month` (ENT-27), `real_invoice` (ENT-28),
  `real_payment` (ENT-29), `real_bank_balance` (ENT-30), `ar_open` (ENT-32).
- Temuan atas berkas ekspor dicatat di
  `DOCS/issues/2026-12-12_temuan-berkas-ekspor-jurnal.md`.

### US-03 — CI GitHub Actions

- `.github/workflows/ci.yml`: dijalankan pada setiap PR dan dorongan ke `main`. Pekerjaan
  **Lint, tipe, dan uji** menjalankan `pnpm lint`, `format:check`, `typecheck`, `test`,
  uji API (Testcontainers), lalu `pnpm build`. PR gagal bila salah satu langkah gagal.
- Pekerjaan **Bangun citra Docker** membangun citra API dan web (tanpa mendorong ke registry),
  dengan cache GitHub Actions.
- `infra/docker/api.Dockerfile`: Node 22 Alpine, dua tahap, menjalankan `node apps/api/dist/main.js`.
- `infra/docker/web.Dockerfile` + `Caddyfile`: berkas statis disajikan Caddy, `/api/*`
  diteruskan ke wadah API (SRS-O01).
- `prisma generate` dipindahkan dari skrip akar ke `postinstall` `apps/api`, agar pemasangan
  yang hanya mencakup web tidak ikut memerlukan Prisma.

### US-02 — PostgreSQL + Prisma + migrasi awal + seed peran

- `infra/docker/docker-compose.yml`: PostgreSQL 17 untuk pengembangan, dengan healthcheck dan
  volume data (SRS-O01); nama proyek compose `hibudget`.
- Skema Prisma pertama (SRS §4): ENT-02 `role`, ENT-01 `user`, ENT-03 `user_role`, dan tabel
  pendamping `user_invitation` (SRS-S09). Cap waktu `timestamptz`, kunci utama `uuid`.
- Migrasi `US-02_identitas_awal`; selalu maju (SRS-O03).
- `PrismaModule`/`PrismaService` global; kegagalan sambungan tidak mematikan API.
- `GET /api/v1/health` kini melaporkan keadaan basis data (`ok` / `tidak tersedia`).
- Seed idempotent (SRS-O04): tujuh peran dengan `dir` sebagai Super User (K-31) dan satu
  pengguna Admin berstatus _menunggu aktivasi_, tanpa kata sandi (FR-44d, K-37).
- Uji Testcontainers menjalankan `prisma migrate deploy` dan seed dua kali pada PostgreSQL
  sungguhan, memeriksa jumlah baris dan penolakan surel ganda.
- Perintah baru: `pnpm db:up`, `db:down`, `db:deploy`, `db:migrate`, `db:seed`.

### US-01 — Kerangka repositori monorepo

- Workspace pnpm: `apps/api`, `apps/web`, `packages/shared`, `infra/docker` (SRS §3.1).
- `apps/api`: NestJS 11 dengan adapter Fastify, awalan `/api/v1`, modul Kesehatan
  (`GET /api/v1/health`), `@nestjs/config`, uji satuan Vitest, uji API Supertest.
- `apps/web`: React 19 + Vite 6 + Tailwind 4 + TanStack Query; halaman sementara menampilkan
  status API. Token desain HALOTEC menyusul di US-04.
- `packages/shared`: konstanta peran, cakupan, dan lokasi akun (ENT-01, ENT-02, ENT-05, K-08,
  K-30, K-31), penyajian angka Rupiah Indonesia (SRS-U06, SRS-U07, K-34), dan fungsi
  `cakupanMencakupAkun` (SRS-S05) beserta ujinya.
- Perkakas: TypeScript 5.7, ESLint 9 (flat config), Prettier, Vitest.
- `.env.example` di akar dan di `apps/api` mendaftarkan seluruh variabel lingkungan (SRS-O02);
  tidak ada rahasia di repositori.
- `README.md` menjelaskan `pnpm install`, `pnpm dev`, dan perintah wajib sebelum PR.
