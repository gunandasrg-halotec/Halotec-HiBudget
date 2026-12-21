# SRS — HiBudget v1.0

**Status** : BERLAKU — dasar implementasi, **disesuaikan dengan keadaan terbangun** · **Tanggal** : 2026-12-21 (rev. 21) · **Penyusun** : Arsitek (sesi perencanaan)
**Acuan** : PRD HiBudget v1.0 (`product/PRD_HiBudget_v1.0.md`) · Mockup v1.0 (`design/mockup/index.html`)
**Keputusan terkait** : `decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md` (K-01 … K-60)

> **Urutan acuan (K-01).** Mockup adalah acuan utama perilaku dan tampilan; PRD menjelaskan kebutuhan;
> SRS ini menetapkan detail teknis yang tidak tergambar di mockup. Bila SRS bertentangan dengan mockup,
> mockup yang menang dan SRS diperbaiki.
> Setiap `ENT-`/`API-` menelusur ke `FR-` pada PRD (§14).
>
> **Keadaan terbangun (rev. 19).** Sprint 10–13 juga selesai dan diterapkan ke produksi (Sprint 13 digabung lewat PR #68, 18 Des 2026): istilah penjualan, angka Rupiah utuh, PPN pada invoice, dan potret 31 Desember. Dasarnya `handover/2026-12-17_handover-sprint-13.md` dan `issues/2026-12-17_catatan-teknis-sprint-13.md`.
>
> **Keadaan terbangun (rev. 20).** Sprint 14 (US-83 … US-91) juga selesai dan digabung ke `main`: Target Penjualan satu nilai per tahun (`annual_budget.sales_target`, API-47), nilai proyek terpisah dan menjadi sumber **proyeksi** baris penjualan (`apps/api/src/proyek/proyeksi.ts`), pencapaian bertingkat, serapan tahunan, invoice terhadap nilai proyek, Penerimaan Kas tiga angka, API-16 dihapus, dan impor Excel penjualan per proyek. Dasarnya `issues/2026-12-19_catatan-teknis-sprint-14.md` dan `CHANGELOG.md`.
>
> **Usulan Sprint 15 (rev. 21, belum terbangun).** HPP per proyek (K-58): ENT-09a, ENT-15 (kolom `source`), RUL-35 dan RUL-36, API-48, hak `ubah_hpp_proyek`, RSK-11, ditandai *usulan Sprint 15*. Ditambah K-59 dan K-60: ENT-07 `code` sebagai tag Jurnal, ENT-29, RUL-37, RUL-38, API-49, SRS-I07, RSK-12.
>
> **Keadaan terbangun (rev. 9).** Sprint 1–9 selesai, digabung ke `main`, dan diterapkan ke produksi
> (<https://hibudget.halotec.my.id>) pada 13 Desember 2026. Rev. 9 menyelaraskan dokumen ini dengan yang
> benar-benar dibangun, berdasarkan `handover/2026-12-13_catatan-arsitek-sprint-1-9.md`. Butir yang ditandai
> **(terbangun)** menjelaskan keadaan kode sekarang, bukan rancangan yang belum dikerjakan.

## 1. Pendahuluan

### 1.1 Tujuan dokumen
Menetapkan arsitektur, tumpukan teknologi, model data, antarmuka program, aturan perhitungan, keamanan,
dan rencana penerapan HiBudget, sehingga pengerjaan kode (oleh Claude Code di repositori kode) dapat
dimulai tanpa menafsirkan ulang kebutuhan.

### 1.2 Ruang lingkup
Aplikasi web internal HALOTEC untuk menyusun, menyetujui, dan mengendalikan anggaran tahunan akrual,
anggaran kas tahunan, dan anggaran kas mingguan, serta membandingkannya dengan realisasi dari Mekari Jurnal.
HiBudget **tidak pernah menulis** ke Mekari Jurnal dan **tidak menerima input realisasi** (BR-04, BR-14).

### 1.3 Istilah

| Istilah | Arti |
| :--- | :--- |
| Dokumen anggaran | Satu kesatuan yang disusun dan disetujui: anggaran tahunan (termasuk kas tahunan) atau anggaran kas satu bulan |
| Serapan | Realisasi ÷ anggaran pada periode yang dipilih (BR-12, K-23) |
| Aturan waktu kas | Aturan yang mengubah nilai akrual suatu kelompok akun menjadi pengeluaran kas pada minggu/bulan tertentu (K-13, K-25) |
| MCP Jurnal | Server MCP milik HALOTEC yang menyediakan tool domain bernama untuk membaca data Mekari Jurnal (K-03) |
| R1 / R2 | Lingkup rilis pertama / rilis berikutnya (PRD §Lingkup rilis) |

## 2. Arsitektur sistem

### 2.1 Gambaran

```
                 ┌──────────────────────────────────────────────┐
  Pengguna ─────▶│  Web (React SPA)                             │
  (browser)      │  - layar anggaran, kas, dasbor, master       │
                 └───────────────┬──────────────────────────────┘
                                 │ HTTPS / REST + cookie sesi
                 ┌───────────────▼──────────────────────────────┐
                 │  API (NestJS)                                │
                 │  ┌────────────┬─────────────┬──────────────┐ │
                 │  │ Penganggar.│ Persetujuan │ Pelaporan    │ │
                 │  ├────────────┴─────────────┴──────────────┤ │
                 │  │ JurnalGateway (klien MCP)  │ Importer R2 │ │
                 │  ├────────────────────────────┴─────────────┤ │
                 │  │ Penjadwal pekerjaan (pg-boss)            │ │
                 │  └──────────────────────────────────────────┘ │
                 └───────────────┬──────────────────────────────┘
                                 │ SQL (Prisma)
                 ┌───────────────▼──────────────┐      ┌──────────────────┐
                 │  PostgreSQL 17               │      │  MCP Jurnal      │
                 │  anggaran · realisasi · audit│◀────▶│  (Mekari Jurnal) │
                 └──────────────────────────────┘ baca └──────────────────┘
```

### 2.2 Prinsip arsitektur
- **SRS-A01 Satu basis data, satu sumber kebenaran.** Seluruh anggaran dan salinan realisasi disimpan di PostgreSQL. Tidak ada perhitungan anggaran yang hanya hidup di layar.
- **SRS-A02 Realisasi disalin, bukan dipanggil saat render.** Setiap sinkronisasi menulis salinan realisasi ke tabel `realization_*`. Layar membaca salinan itu, sehingga laporan tetap tampil saat MCP mati dan waktu muat tidak bergantung pada Jurnal.
- **SRS-A03 Perhitungan turunan di satu tempat.** Aturan turunan (laba rugi, kas dari akrual, pemecahan mingguan, serapan) diterapkan di lapisan domain di API, bukan di frontend maupun di SQL tersebar. Frontend hanya menampilkan.
- **SRS-A04 Integrasi hanya lewat `JurnalGateway`.** Tidak ada modul lain yang memanggil MCP langsung; tidak ada SQL ke basis data aplikasi lain (K-03).
- **SRS-A05 Semua perubahan tercatat.** Penulisan pada dokumen anggaran, keputusan persetujuan, penutupan, pembukaan kembali, sinkronisasi, dan impor menulis `audit_log` dalam transaksi yang sama.
- **SRS-A07 Mata uang tunggal.** Seluruh nilai disimpan dan ditampilkan dalam **Rupiah** (K-34). Tidak ada kolom mata uang, kurs, maupun konversi di model data; bila kelak dibutuhkan laporan Euro, itu ditangani sebagai penyajian terpisah, bukan dengan mengubah penyimpanan.
- **SRS-A06 Angka uang bertipe desimal.** `numeric(18,2)` di basis data, `Prisma.Decimal` di API, string pada JSON API. Tidak ada aritmetika uang memakai `number` JavaScript.

## 3. Tumpukan teknologi

Basis data **PostgreSQL** ditetapkan pemilik produk; selebihnya dipilih arsitek dengan alasan di bawah.

| Lapisan | Pilihan | Versi | Alasan |
| :--- | :--- | :--- | :--- |
| Basis data | **PostgreSQL** | 17 | Ditetapkan pemilik produk. Mendukung `numeric` presisi, transaksi kuat, materialized view, dan dipakai sekaligus sebagai antrean pekerjaan |
| Antrean/penjadwal | **pg-boss** | 10 | Pekerjaan terjadwal (sinkron harian 06:00) memakai PostgreSQL yang sudah ada — tidak perlu Redis, infrastruktur tetap dua wadah |
| ORM & migrasi | **Prisma** | 6 | Skema deklaratif, migrasi terversi, tipe TypeScript otomatis, dukungan `Decimal` |
| API | **NestJS** (adapter Fastify) | 11 | Struktur modul yang jelas untuk 7 modul PRD, dukungan DTO/validasi, OpenAPI otomatis, cocok dikerjakan bertahap |
| Bahasa | **TypeScript** | 5.x | Satu bahasa untuk API dan web; tipe dibagi lewat paket `shared` |
| Validasi | **Zod** + `nestjs-zod` | 3.x | Skema validasi dipakai ulang di API dan di formulir web |
| Frontend | **React** + **Vite** | 19 / 6 | Tabel besar dan banyak keadaan; ekosistem matang |
| Data layar | **TanStack Query** | 5 | Cache, pembatalan, dan pemuatan ulang setelah mutasi |
| Tabel | **TanStack Table** + virtualisasi | 8 | Tabel anggaran 12 bulan × ratusan baris, kolom beku, baris kelompok yang dapat dibuka |
| Gaya | **Tailwind CSS** | 4 | Token warna HALOTEC dari mockup dipindahkan menjadi token Tailwind |
| Grafik | **Recharts** | 2 | Grafik batang dan garis sederhana seperti di mockup |
| Formulir | react-hook-form + Zod | — | Formulir impor, master, dan dialog persetujuan |
| Autentikasi | Argon2id + JWT pada cookie `httpOnly` | — | Akun lokal dulu; penyedia OIDC (Google Workspace) disiapkan sebagai modul terpisah (Q-09) |
| Klien MCP | `@modelcontextprotocol/sdk` | terbaru | Memanggil tool domain Jurnal (K-03) |
| Berkas CSV **[R2]** | `csv-parse` aliran | — | Impor buku besar besar tanpa memuat seluruh berkas ke memori |
| Berkas Excel/PDF | `exceljs`, `pdfkit` | — | Ekspor laporan (FR-42) dan lembar kas bertanda tangan (FR-23) |
| Log | `pino` | — | Log terstruktur, mudah dikirim ke berkas atau agregator |
| Pengujian | Vitest, Supertest, Testcontainers, Playwright | — | Unit, API, basis data nyata, dan alur layar |
| Penerapan | Docker Compose + Caddy | — | Satu VM internal HALOTEC; TLS otomatis; sederhana untuk tim kecil |
| CI | GitHub Actions | — | Lint, uji, bangun citra, migrasi |

**Alasan tidak memilih alternatif.** Python/Django dipertimbangkan karena tim HALOTEC akrab dengan Python,
tetapi bagian terberat aplikasi ini ada di **antarmuka tabel** dan di **aturan turunan**, sehingga satu bahasa
TypeScript di kedua sisi mengurangi duplikasi tipe dan aturan. Redis tidak dipakai karena volume pekerjaan kecil
dan PostgreSQL sudah cukup. Microservice tidak dipakai: satu API modular jauh lebih murah dirawat untuk puluhan
pengguna internal (NFR-02).

### 3.1 Struktur repositori kode

```
apps/
  api/            NestJS: modul domain, Prisma, klien MCP, pekerjaan terjadwal
  web/            React + Vite: layar, komponen tabel, token desain
packages/
  shared/         Tipe, skema Zod, dan konstanta yang dipakai api & web
infra/
  docker/         Dockerfile api & web, docker-compose.yml, konfigurasi Caddy
```

## 4. Model data

Semua tabel memakai kunci utama `id uuid` (`gen_random_uuid()`), kolom `created_at`, `updated_at`, dan
`created_by`/`updated_by` kecuali disebut lain. Nilai uang `numeric(18,2)`. Bulan disimpan `smallint 1..12`.
Minggu disimpan `smallint 1..4` (K-11).

### 4.1 Pengguna dan periode

| Entitas | Kolom inti | Catatan | FR |
| :--- | :--- | :--- | :--- |
| **ENT-01 `user`** | `email` unik, `name`, `password_hash` (kosong sampai aktivasi), `status` (`menunggu_aktivasi`,`aktif`,`nonaktif`), `last_login_at`, **`scope`** (`all`,`medan`,`jakarta`); tabel pendamping `user_invitation` | Argon2id. `scope` wajib dan melekat pada pengguna, bukan pada peran (K-30). Kata sandi ditetapkan pengguna lewat tautan undangan (SRS-S09) | FR-44, FR-44a |
| **ENT-02 `role`** | `code` (`dir`,`gaf`,`amf`,`ama`,`staff_mdn`,`staff_jkt`,`admin`), `name`, `is_super` | Tujuh peran (K-08, K-22); `dir` bernilai `is_super = true` (K-31) | FR-44, FR-44c |
| **ENT-03 `user_role`** | `user_id`, `role_id` | Satu pengguna dapat memegang lebih dari satu peran | FR-44 |
| **ENT-04 `fiscal_year`** | `year` unik, `status` (`penyusunan`,`diajukan`,`berlaku`,`ditutup`), `opening_cash` | Saldo kas awal Januari | FR-01, FR-16 |

### 4.2 Master dari Jurnal dan master lokal

| Entitas | Kolom inti | Catatan | FR |
| :--- | :--- | :--- | :--- |
| **ENT-05 `account`** | `code` unik, `name`, `type` (`revenue`,`cogs`,`opex`,`other_income`,`other_expense`,`asset`,`liability`,`equity`), `group_code`, `is_active`, `jurnal_id`, `synced_at`, **`location`** (`medan`,`jakarta`,`bersama`) | Salinan COA Jurnal, hanya-baca di HiBudget (BR-04). `group_code` mengikuti kelompok `IS (Rp)`. `location` dipelihara di HiBudget (bukan dari Jurnal) dan menegakkan cakupan Staff Finance (K-29) | FR-02, FR-05a, FR-06a |
| **ENT-06 `account_group`** | `code` unik, `name`, `section` (`hpp`,`opex`,`lain`,`revenue`), `sort` | Kelompok tampilan pada laba rugi dan dasbor (FR-48). Diisi juga oleh impor COA (API-06a). Aturan kelompok: baris tanpa indentasi yang tidak punya anak berindentasi dan bukan induk menurut pola kode adalah **akun rinci**, bukan kelompok (mis. `5-40000 Income Tax (PPh 22/23)`) | FR-07, FR-48, FR-02a |
| **ENT-07 `project`** | `code` unik (**= tag transaksi Jurnal**, pola `#Client_Jenis_Nama_Tahun`, K-59), `client`, `project_type` (Autogate, BPA, Maintenance, M2M, Lainnya), `name`, `start_year`, `jurnal_product_id` (nullable), `jurnal_product_category`, `revenue_account_id` | Kode diketik pengguna lewat empat isian lalu dinormalkan: tiap bagian menjadi huruf dan angka saja (spasi dan tanda baca dibuang, `PT. Semen Padang` → `PTSemenPadang`), lalu disambung dengan `_`; wajib, unik, tidak diubah setelah dipakai di Jurnal. `project_type` menentukan `revenue_account_id`. Proyek Committed Work/Leads belum tentu ada di Jurnal (K-16) | FR-03, FR-03a |
| **ENT-08 `project_year`** | `project_id`, `fiscal_year_id`, `category` (`carry_over`,`contracted`,`committed`,`leads`) unik per pasangan | Kategori per tahun anggaran (K-26) | FR-04 |
| **ENT-09 `project_budget_line`** | `project_year_id`, `month`, `amount` | **Nilai proyek** (tanpa PPN, K-55): nilai penjualan proyek yang didaftarkan, **bukan realisasi Jurnal**; ikut berpindah saat kategori berubah (FR-04a). Sumber proyeksi baris penjualan ENT-15 | FR-04a |
| **ENT-09a `project_cost_line`** *(usulan Sprint 15)* | `project_year_id`, `account_id` (akun `type=cogs`, bukan kelompok 5-40000), `month`, `amount` (Decimal(18,2), tanpa PPN) | **HPP proyek** per akun HPP × bulan (K-58). Unik per (proyek-tahun, akun, bulan). Ikut berpindah kategori bersama proyek; sumber proyeksi HPP ke ENT-15 (Leads tidak diproyeksikan) | FR-07a |
| **ENT-29 `project_actual`** *(usulan Sprint 15)* | `project_id`, `month`, `kind` (`invoice`,`cost`), `account_id`, `amount`, `amount_ex_tax`, `jurnal_tag`, `jurnal_ref` | **Realisasi per proyek dari tag Jurnal** (K-60): invoice penjualan dan transaksi biaya yang bertag kode proyek. Transaksi tanpa tag tidak masuk tabel ini namun tetap terhitung pada total realisasi | FR-37a, FR-55a |
| **ENT-10 `capex_item`** | `code`, `name`, `asset_category` | Ditambah di HiBudget, tanpa penyusutan (K-10) | FR-09 |
| **ENT-11 `cash_rule`** | `label`, `timing` (lihat RUL-04), `is_capex`, `sort`, `is_active` | Dapat ditambah/diubah/dihapus (K-25) | FR-17, FR-17a |
| **ENT-12 `cash_rule_account`** | `cash_rule_id`, `account_id` | Satu aturan mencakup banyak akun; satu akun idealnya satu aturan — pelanggaran diperingatkan, tidak dilarang | FR-17a |
| **ENT-13 `revenue_collection_rule`** | `fiscal_year_id`, `category`, `timing` | Aturan penagihan per kategori penjualan | FR-18 |

### 4.3 Dokumen anggaran tahunan

| Entitas | Kolom inti | Catatan | FR |
| :--- | :--- | :--- | :--- |
| **ENT-14 `annual_budget`** | `fiscal_year_id`, `version`, `status` (`draf`,`diajukan`,`berlaku`,`ditutup`), `submitted_at/by`, `approved_gaf_at/by`, `approved_dir_at/by`, `closed_at/by`, `reopened_reason`, **`sales_target`** (Decimal(18,2), boleh kosong; **Target Penjualan** satu nilai per tahun, tanpa PPN, K-55; migrasi `20261219100000_us_85_target_penjualan`) | Satu versi `berlaku` per tahun (BR-01); siklus K-24. `sales_target` ikut status dan penguncian dokumen; **belum tersalin ke versi baru karena alur versi baru belum ada** | FR-11, FR-14j |
| **ENT-15 `annual_budget_line`** | `annual_budget_id`, `account_id`, `category` (nullable; wajib untuk akun penjualan), `month`, `amount`, `note` | Unik per (dokumen, akun, kategori, bulan). **Baris akun penjualan adalah proyeksi** dari ENT-09 (Carry Over, Berkontrak, Committed Work; Leads tidak), ditulis ulang dari awal dalam transaksi yang sama setiap nilai, kategori, atau akun proyek berubah; tidak ada jalur tulis lain selain proyeksi (K-55). Akun non-penjualan tetap diisi langsung. *(Usulan Sprint 15)* Baris akun HPP berasal dari dua sumber, `source` = `proyeksi` (dari ENT-09a, ditulis ulang) atau `manual` (**HPP umum**); proyeksi tidak boleh menimpa baris `manual`, dan nilai efektif per akun × bulan = jumlah keduanya | FR-06, FR-08, FR-10 |
| **ENT-16 `capex_line`** | `annual_budget_id`, `capex_item_id`, `month`, `amount` | Memo di luar laba rugi (FR-14b) | FR-09 |

### 4.4 Anggaran kas tahunan (bagian dokumen tahunan, K-18)

| Entitas | Kolom inti | Catatan | FR |
| :--- | :--- | :--- | :--- |
| **ENT-17 `annual_cash_line`** | `annual_budget_id`, `section` (`B1`,`B2`,`B3`,`D1`,`D2`,`D3`,`D4`), `source` (`anggaran`,`jurnal`,`manual`), `label`, `ref_type`/`ref_id`, `account_id` (nullable), `sort` | Baris B2 menunjuk `planned_invoice`; B1/D1 menunjuk `ar_open`/`ap_open`; D2/D3 dihitung dan tidak disimpan sebagai baris isian | FR-14d–FR-14g |
| **ENT-18 `annual_cash_amount`** | `annual_cash_line_id`, `month`, `amount` | Jadwal per bulan yang diisi penyusun | FR-14e, FR-14f |
| **ENT-19 `planned_invoice`** | `annual_budget_id`, `project_year_id` (nullable), `category`, `number`, `issue_month`, `amount` | Rencana invoice tahun berjalan per invoice (K-19) | FR-14e |

### 4.5 Anggaran kas mingguan

| Entitas | Kolom inti | Catatan | FR |
| :--- | :--- | :--- | :--- |
| **ENT-20 `monthly_cash_budget`** | `fiscal_year_id`, `month`, `status` (`draf`,`diajukan`,`disetujui`,`ditutup`), `opening_balance`, `approved_gaf_at/by`, `approved_dir_at/by`, `closed_at/by`, `reopened_reason` | Status disetujui bila kedua penyetuju menyetujui (K-12); siklus K-20/K-21 | FR-15, FR-23a–FR-23c |
| **ENT-21 `monthly_cash_line`** | `monthly_cash_budget_id`, `kind` (`penerimaan`,`pengeluaran`), `source` (`anggaran`,`jurnal`,`manual`), `label`, `basis_note`, `account_id`/`cash_rule_id`/`invoice_ref` (nullable), `is_out_of_budget`, **`derived_total`**, `sort` | Baris turunan tetap disimpan agar dokumen yang disetujui tidak berubah ketika anggaran tahunan disunting. **(terbangun)** `derived_total` menyimpan total bangkitan awal baris sebagai pembanding penanda "di luar anggaran" (RUL-18) | FR-17–FR-21 |
| **ENT-22 `monthly_cash_amount`** | `monthly_cash_line_id`, `week` 1..4, `amount` | Total bulan = jumlah minggu (K-11) | FR-20 |

### 4.6 Persetujuan, audit, sinkronisasi

| Entitas | Kolom inti | Catatan | FR |
| :--- | :--- | :--- | :--- |
| **ENT-23 `approval`** | `doc_type` (`annual`,`monthly_cash`), `doc_id`, `role_code`, `decision` (`setuju`,`tolak`), `reason`, `decided_by`, `decided_at` | Riwayat tidak dapat diubah (FR-26) | FR-24–FR-27 |
| **ENT-24 `audit_log`** | `at`, `actor_user_id`, `actor_role`, `action`, `entity`, `entity_id`, `summary`, `before`/`after` (jsonb) | Hanya tambah; tanpa `UPDATE`/`DELETE` | FR-45, NFR-03 |
| **ENT-25 `sync_run`** | `source` (`mcp`,`csv`), `started_at`, `finished_at`, `status`, `period_from/to`, `counts` (jsonb), `error`, **`trigger`** (`jadwal`,`manual`,`impor`), **`triggered_by`** | Dipakai layar Sinkronisasi Jurnal | FR-36 |
| **ENT-34 `notification`** | `user_id`, `channel` (`email`,`inapp`,`wa` **[R2]**), `event` (`diajukan`,`disetujui`,`ditolak`,`ditutup`,`dibuka`,`pengingat`), `doc_type`/`doc_id`, `sent_at`, `read_at`, `status`, **`subject`**, **`link`**, **`error`**, **`created_at`**, **`created_by`** | Notifikasi perubahan status (K-32); pengirim di belakang antarmuka `NotificationChannel` sehingga WhatsApp dapat ditambah tanpa mengubah modul lain | FR-28 |
| **ENT-26 `csv_import`** **[R2]** | `sync_run_id`, `file_name`, **`file_content`** (maks. 20 MB), `column_map` (jsonb), `rows`, `debit_total`, `credit_total`, `status` (`diunggah`,`tervalidasi`,`diterapkan`,`gagal`), `uploaded_by` | **(terbangun)** Isi berkas disimpan di basis data, **bukan** di volume server (`file_path` ditiadakan), agar penerapan tidak bergantung pada volume; batas badan permintaan Fastify dinaikkan ke 32 MB | FR-36a |
| **ENT-26a `csv_import_profile`** **[R2]** | `name`, `column_map` (jsonb), `created_by`, `created_at` | **(terbangun)** Profil pemetaan kolom yang disimpan untuk dipakai ulang pada impor berikutnya | FR-36a |

### 4.7 Salinan realisasi dari Jurnal

Semua tabel berikut hanya ditulis oleh proses sinkronisasi atau impor, tidak pernah oleh pengguna (BR-14).
Semua memiliki `source` (`mcp`|`csv`) dan `sync_run_id`.

| Entitas | Kolom inti | Dipakai oleh | FR |
| :--- | :--- | :--- | :--- |
| **ENT-27 `real_account_month`** | `fiscal_year_id`, `account_id`, `month`, `amount` | Anggaran vs realisasi, dasbor biaya, laba rugi realisasi | FR-31, FR-38 |
| **ENT-28 `real_invoice`** | `number`, `issue_date`, `customer`, `jurnal_product_id`, `account_id`, `amount` (**termasuk PPN**, K-53), `tax_amount` (porsi PPN; DPP = `amount` − `tax_amount`). **(terbangun, US-81)** `tax_amount` Decimal(18,2) bawaan 0 (migrasi `20261217100000_us_81_ppn_invoice`, hanya menambah kolom, `down.sql` tersedia); baris lama bernilai 0 sampai sinkron atau impor berikutnya untuk bulan yang diterima (SRS-I12). Karena bawaan 0, nilai 0 belum dapat dibedakan dari "tanpa PPN" (Q-41), `paid_amount`, `project_id` (hasil pemetaan) | Penjualan basis invoice, per kategori/proyek | FR-32, FR-55 |
| **ENT-29 `real_payment`** | `paid_date`, `invoice_number`, `amount`, `bank_account` | Penjualan basis kas, penerimaan kas mingguan | FR-33, FR-34 |
| **ENT-30 `real_bank_balance`** | `bank_account`, `as_of_date`, `balance` | Saldo kas proyeksi vs realisasi | FR-34, FR-50 |
| **ENT-31 `real_capex`** | `asset_name`, `acquired_date`, `amount`, `capex_item_id` (nullable) | Realisasi CAPEX. **(terbangun)** `capex_item_id` hanya terisi lewat kecocokan nama aset dengan item CAPEX; selebihnya dibiarkan kosong | FR-35 |
| **ENT-32 `ar_open`** | `snapshot_date`, `granularity` (`invoice`,`customer`), `invoice_number` (kosong bila per pelanggan), `invoice_date`, `due_date`, `customer`, `amount`, `outstanding` | Saldo piutang awal kas tahunan, invoice terbuka kas mingguan | FR-35a, FR-14e, FR-18 |
| **ENT-33 `ap_open`** | `snapshot_date`, **`fiscal_year_id`**, `source_kind` (`aging`,`neraca`), `bill_number`/`account_id`/`supplier` (kendala: salah satu wajib terisi), `due_date`, `amount`, `outstanding` | Pembayaran kewajiban awal tahun. **(K-38)** Potret yang sah bertanggal 31 Desember tahun sebelumnya setelah tutup buku; potret lebih awal dipakai dengan peringatan | FR-35a, FR-14f |

### 4.8 Indeks dan aturan integritas
- **SRS-D01** Indeks komposit: `real_account_month(fiscal_year_id, account_id, month)`, `annual_budget_line(annual_budget_id, account_id, month)`, `monthly_cash_amount(monthly_cash_line_id, week)`.
- **SRS-D02** Kendala unik: satu `annual_budget` berstatus `berlaku` per `fiscal_year` (indeks parsial), satu `monthly_cash_budget` per (`fiscal_year`, `month`).
- **SRS-D03** `annual_budget_line.category` wajib terisi bila `account.type = revenue`, dan wajib kosong untuk tipe lain (kendala `CHECK` + validasi domain).
- **SRS-D04** Penghapusan `cash_rule` tidak menghapus dokumen kas yang sudah tersimpan; baris kas yang sudah dibuat tetap ada (ENT-21 menyimpan salinan label dan nilai).
- **SRS-D05** `audit_log` hanya menerima `INSERT`; hak `UPDATE`/`DELETE` dicabut pada peran basis data aplikasi.
- **SRS-D06 (terbangun)** Indeks unik parsial dan pemicu basis data (`annual_budget_satu_berlaku_per_tahun`, `annual_budget_line_unik_*`, pemicu hanya-tambah `audit_log`) ditulis **hanya di SQL migrasi**, tidak di `schema.prisma`. Prisma 6 tidak menghapusnya, tetapi setiap migrasi baru wajib diperiksa dengan `prisma migrate diff` sebelum digabung.
- **SRS-D07 (terbangun)** Tahap persetujuan dokumen tahunan **diturunkan** dari baris `approval` yang tercatat (tabel hanya-tambah), bukan disimpan sebagai kolom status tersendiri. Satu-satunya status yang disimpan adalah status dokumen (`draf`…`ditutup`).
- **SRS-D08 (terbangun)** Kolom jejak `created_at`/`created_by`/`updated_at`/`updated_by` dipakai pada entitas dokumen (antara lain ENT-17) tanpa disebut satu per satu pada tabel di atas.
- **SRS-D09 (terbangun)** Seluruh perhitungan uang di API memakai `Prisma.Decimal` dan dikirim sebagai string rupiah penuh; pembulatan hanya terjadi di lapisan tampilan (SRS-U07).

## 5. Aturan perhitungan

Seluruh aturan di bawah diterapkan di lapisan domain API (SRS-A03) dan diuji satuan.

### 5.1 Laba rugi anggaran (FR-07, FR-14b)
- **RUL-01** `total_penjualan[m] = Σ annual_budget_line(account.type=revenue)[m]` atas kategori yang diproyeksikan (Carry Over, Berkontrak, Committed Work; BR-11). Baris ini adalah **proyeksi nilai proyek**, bukan Target Penjualan.
- **RUL-02** `laba_kotor[m] = total_penjualan[m] − total_hpp[m]`; `laba_operasional[m] = laba_kotor[m] − total_opex[m]`; `laba_sebelum_pajak[m] = laba_operasional[m] + penjualan_lain[m] − beban_lain[m]` (BR-15).
- **RUL-35** *(usulan Sprint 15, K-58)* **Proyeksi HPP.** `total_hpp[m] = Σ ENT-09a (proyek Carry Over, Berkontrak, Committed Work)[m] + Σ ENT-15 source=manual (akun HPP)[m]`. Proyeksi ditulis ulang dari awal dalam transaksi yang sama setiap biaya, kategori, atau akun proyek berubah, hanya pada dokumen yang sedang dipakai; dokumen diajukan atau ditutup menolak (ERR-03); versi lama tidak berubah. Pembaca RUL-02, RUL-05 (kas HPP), Anggaran vs Realisasi, dan Dasbor tidak berubah perilakunya.
- **RUL-36** *(usulan Sprint 15)* **Margin proyek** = `nilai proyek − HPP proyek` (Rp) dan `÷ nilai proyek` (%); pembagi nol atau HPP belum diisi tampil "—" / "HPP belum diisi", bukan margin 100%. Margin realisasi per proyek: RUL-38.
- **RUL-37** *(usulan Sprint 15, K-60)* **Pencocokan tag.** Tag transaksi Jurnal dicocokkan **sama persis** (huruf besar-kecil diabaikan) dengan `project.code`. Tag yang tidak cocok (tag lama belum dirapikan, tag bukan proyek seperti nama PIC) dicatat dan dilaporkan di layar Sinkronisasi tanpa menghentikan sinkronisasi. Satu transaksi dengan beberapa tag proyek dihitung pada tag proyek pertama yang dikenal dan dilaporkan sebagai temuan. Bila tag kosong, invoice masih dapat dikenali lewat pemetaan produk (SRS-I06) sebagai cadangan.
- **RUL-38** *(usulan Sprint 15, K-60)* **Margin realisasi proyek** = `Σ invoice tanpa PPN (ENT-29 kind=invoice) − Σ biaya (ENT-29 kind=cost)`; persen `÷ Σ invoice tanpa PPN`. Proyek tanpa transaksi bertag tampil "belum ada transaksi bertag"; pembagi nol tampil "—". Margin rencana tetap RUL-36.
- **RUL-03** CAPEX tidak masuk laba rugi; ditampilkan sebagai baris memo (FR-14b).

### 5.2 Aturan waktu kas (FR-17, K-25)
- **RUL-04** Nilai `timing` pada `cash_rule`:

  | Kode | Arti |
  | :--- | :--- |
  | `ini_rata` | Dibayar pada bulan yang sama, dibagi rata ke empat minggu |
  | `ini_w4` | Dibayar pada bulan yang sama, minggu 4 |
  | `nxt_w2` | Dibayar bulan berikutnya, minggu 2 |
  | `nxt_w3` | Dibayar bulan berikutnya, minggu 3 |
  | `nxt_w4` | Dibayar bulan berikutnya, minggu 4 |
  | `nonkas` | Tidak pernah menjadi kas (mis. penyusutan, amortisasi) |

- **RUL-05** Pengeluaran kas bulan `m` dari aturan `r` = Σ nilai akrual akun yang dicakup `r` pada bulan sumber, dengan bulan sumber = `m` untuk `ini_*` dan `m−1` untuk `nxt_*`. Untuk `m = Januari`, aturan `nxt_*` mengambil akrual Desember tahun sebelumnya bila tersedia; bila tidak, nilainya nol dan kewajiban tahun lalu diambil dari `ap_open` (BR-19).
- **RUL-06** Akun biaya yang tidak tercakup aturan mana pun **tidak** muncul di anggaran kas; daftarnya ditampilkan sebagai peringatan (FR-17a).

### 5.3 Anggaran kas tahunan (FR-14d–FR-14g, K-18)
- **RUL-07** `saldo_awal[1] = fiscal_year.opening_cash`; `saldo_awal[m>1] = saldo_akhir[m−1]`.
- **RUL-08** `penerimaan[m] = B1[m] + B2[m] + B3[m]`, dengan B1 jadwal penagihan `ar_open`, B2 jadwal penerimaan `planned_invoice`, B3 penerimaan lain (bunga dari anggaran + baris manual).
- **RUL-09** `pengeluaran[m] = D1[m] + D2[m] + D3[m] + D4[m]`, dengan D1 jadwal pembayaran `ap_open`, D2 hasil RUL-05 (tanpa `nonkas`), D3 CAPEX menurut aturan `is_capex`, D4 baris manual (pajak dan setoran lain).
- **RUL-10** `saldo_akhir[m] = saldo_awal[m] + penerimaan[m] − pengeluaran[m]` (BR-06).
- **RUL-11** Memo piutang: `piutang[m] = piutang[m−1] + total_penjualan[m] − (B1[m] + B2[m])`, dengan `piutang[0] = Σ ar_open.outstanding`. Nilai Desember menjadi saldo awal piutang tahun berikutnya (BR-20).
- **RUL-12** Tiap kategori penjualan membandingkan `Σ planned_invoice.amount` dengan **nilai proyek kategori** tersebut dan menampilkan selisihnya (FR-14e). Nama field API tetap `anggaran` (kontrak tidak diubah); teks layar dan pesan memakai "nilai proyek kategori".

### 5.4 Anggaran kas mingguan (FR-15–FR-21, K-11)
- **RUL-13** Minggu: 1 = tanggal 1–7, 2 = 8–14, 3 = 15–21, 4 = 22–akhir bulan.
- **RUL-14** Saat dokumen bulan `m` dibuat, baris turunan dibangkitkan dari anggaran kas tahunan bulan `m` (FR-14h): penerimaan dari `ar_open` yang jatuh pada bulan itu dan dari rencana penagihan per kategori; pengeluaran dari RUL-05 yang dipetakan ke minggu menurut `timing`. Nilai hasil bangkitan **disalin** ke `monthly_cash_line`/`monthly_cash_amount` dan sejak itu berdiri sendiri.
- **RUL-15** `saldo_awal_minggu[1] = monthly_cash_budget.opening_balance`; `saldo_akhir_minggu[w] = saldo_awal[w] + penerimaan[w] − pengeluaran[w]`; `saldo_awal[w+1] = saldo_akhir[w]`.
- **RUL-16** Saldo awal bulan berikutnya = saldo akhir minggu 4 bulan ini (BR-06).
- **RUL-17** Baris yang tidak berasal dari anggaran tahunan ditandai `is_out_of_budget` dan dijumlahkan terpisah pada laporan (FR-21).
- **RUL-18** Baris turunan yang melebihi nilai anggaran tahunan akunnya diberi penanda "di luar anggaran", tanpa memblokir (BR-13, BR-26). **(terbangun)** Penanda dihitung **per baris bangkitan** terhadap `monthly_cash_line.derived_total`, bukan per akun anggaran tahunan, karena satu baris D2 dapat mencakup banyak akun.

### 5.5 Realisasi dan serapan
- **RUL-19** Realisasi akrual per akun per bulan diambil apa adanya dari `real_account_month` (FR-31).
- **RUL-20** Realisasi penjualan basis invoice = Σ `real_invoice.amount` (termasuk PPN) menurut bulan terbit; **penjualan tanpa PPN (DPP)** = Σ (`amount` − `tax_amount`) dan dipakai untuk RUL-22, RUL-23, dan RUL-24 (K-54); basis kas = Σ `real_payment.amount` menurut tanggal bayar (BR-05). **(terbangun, US-81)** Sumber `tax_amount`: jalur MCP memakai pajak pada detail invoice connector, dibagi **berbobot** ke baris invoice agar jumlah baris tetap sama dengan total; jalur CSV memakai **kredit akun `2-12100` (PPN keluaran)** pada transaksi Sales Invoice bernomor sama. Berkas CSV tanpa akun itu memberi peringatan `ppn_tak_terpisah`, PPN dicatat 0 dan serapan sementara memakai total invoice (akun baku menunggu Q-40). Bulan yang punya invoice tetapi Σ PPN = 0 ditandai "PPN belum terisi" pada layar (heuristik, Q-41). Persen Penerimaan Kas terhadap target pada layar Penjualan dikonversi ke basis tanpa PPN memakai porsi PPN invoice kategori yang sama, karena kas tidak memuat rincian pajak (pendekatan, Q-42).
- **RUL-21** Piutang terbuka = saldo piutang awal tahun (`ar_open`) + invoice yang terbit − seluruh kas diterima, sampai akhir periode (BR-17).
- **RUL-27** **Penerimaan Kas** tampil **tiga angka** (K-56): dari invoice terbit tahun berjalan, dari invoice tahun lalu, dan total. = Σ `real_payment.amount` pada periode, dipecah menurut tahun terbit invoice yang dilunasi. Tahun diambil dari `real_invoice.issue_date` bila invoicenya ada di salinan; bila tidak, dari **tahun pada nomor invoice** (`real_payment.invoice_number`, mis. `HI.067/GA/INV/VIII/2025`), yang terbukti selalu memuat tahun pada data Jurnal HALOTEC. Pembayaran atas invoice tahun-tahun sebelumnya masuk komponen **tahun lalu**, sisanya komponen **tahun ini**. **(terbangun)** Sekitar 10% baris `Receive Payment` pada berkas nyata tidak memuat tahun pada nomor invoice; baris itu dianggap tahun berjalan dan dilaporkan sebagai peringatan impor.
- **RUL-28 (terbangun)** **CAPEX dari buku besar** (jalur impor CSV): perolehan aset diambil dari mutasi bersih **debit** pada akun `1-2xxxx` selain akun akumulasi penyusutan, digabung per (tanggal, nomor transaksi, akun) menjadi satu baris `real_capex`.
- ~~**RUL-29**~~ *Dihapus (Sprint 14, K-57).* Fitur "salin dari anggaran/realisasi tahun lalu" tidak ada lagi; API-16 dihapus.
- **RUL-30 (terbangun)** **Pengingat persetujuan**: satu pengingat per dokumen per penyetuju per masa tunggu, dikirim bila dokumen `diajukan` lebih dari dua hari kerja (Senin–Jumat WIB). Tanpa pengulangan, dan hari libur nasional belum dikenali (lihat RSK-08).
- **RUL-31 (K-38) Kewajiban awal tahun tidak terhitung dua kali.** Untuk setiap akun yang memiliki saldo pada potret kewajiban awal tahun (`ap_open`, baris D1), nilai **bulan Januari** pada pengeluaran biaya turunan aturan waktu kas (D2) **dinolkan**. Aturan `nxt_*` bekerja normal mulai Februari. Potret yang sah adalah yang bertanggal **31 Desember tahun sebelumnya, setelah tutup buku**; potret bertanggal lebih awal tetap boleh dipakai, tetapi layar dan jawaban API menyertakan peringatan bahwa akrual Desember belum tercakup. Perhitungan ini per akun, bukan per total.
- **RUL-32 (K-41) Pengeluaran kas per minggu.** **(terbangun, PB-03)** Total pengeluaran bulan = jumlah empat minggu bila bulan itu memuat mutasi kas (`real_cash_out`); selain itu dipakai turunan lama (saldo awal + penerimaan − saldo akhir) dan rincian mingguan "—". Pada buku besar nyata hasilnya **lebih besar** dari turunan lama karena turunan mengurangkan setoran non-invoice dari "pengeluaran" dan `real_bank_balance` hanya memuat akun yang bertransaksi pada bulan itu; kesetaraan yang terbukti tepat adalah saldo akhir = saldo awal + semua sisa debit − pengeluaran RUL-32 (Q-37). Realisasi pengeluaran kas mingguan dihitung dari **mutasi kredit akun kas dan bank di buku besar**, dikelompokkan menurut tanggal transaksi ke dalam minggu 1–4 (RUL-13). Pemindahan antarrekening sendiri dikeluarkan dengan memasangkan mutasi debit dan kredit bertanggal dan bernomor transaksi sama. Rincian **per baris anggaran** tidak dihitung dari sumber ini dan tetap bernilai `null` sampai lawan akun tiap pembayaran tersedia dari MCP. **Penjualan** tetap Σ `real_invoice.amount` menurut bulan terbit. Keduanya ditampilkan berdampingan dan tidak pernah dijumlahkan (BR-30, K-35).
- **RUL-22** `serapan = realisasi ÷ anggaran` pada periode terpilih untuk biaya; **serapan penjualan = penjualan tanpa PPN year-to-date (s.d. bulan terakhir realisasi) ÷ Target Penjualan tahunan** (K-54, K-56); tidak ada serapan penjualan per bulan atau per kategori. Warna: `< 70%` merah, `70%–90%` kuning, `> 90%` hijau; peringatan bila `< 50%` (K-23). Pembagi nol atau target kosong ditampilkan "—", bukan 0%. Varians penjualan bulanan membandingkan dengan **rencana proyek bulan itu** (proyeksi).
- **RUL-23** Varians biaya = anggaran − realisasi; varians penjualan = realisasi − anggaran (BR-12).
- **RUL-24** Laba kotor realisasi = penjualan basis invoice **tanpa PPN** − realisasi HPP; laba operasional realisasi = laba kotor − realisasi beban operasional (BR-16).
- **RUL-25** **Gerbang realisasi**: `real_*` hanya ditampilkan untuk tahun anggaran berstatus `berlaku`/`ditutup` (BR-25) dan, untuk angka kas bulanan, hanya bila dokumen kas bulan itu `disetujui`/`ditutup` (BR-22). Di luar itu layar menampilkan "—" beserta sebabnya. **(terbangun)** Gerbang menahan **penarikan angka di API** (nilai `null`), bukan sekadar tampilan; realisasi yang tidak tersedia tidak pernah ditampilkan sebagai 0.
- **RUL-26** Filter periode dasbor (`1 tahun`, `Kw1`–`Kw4`, `Sem1`, `Sem2`) menjumlahkan anggaran seluruh bulan periode, sedangkan realisasi hanya bulan yang datanya tersedia; serapan biaya dihitung terhadap anggaran periode penuh (FR-57). Serapan penjualan memakai RUL-22 (year-to-date terhadap target tahunan) dan tidak mengikuti periode.
- **RUL-33 (terbangun, Sprint 14)** **Pencapaian bertingkat** terhadap Target Penjualan `T`: (a) `Σ nilai proyek` Carry Over + Berkontrak; (b) = (a) + Committed Work (**angka utama**); (c) = (b) + Leads (**potensi**, tidak dipakai di angka lain). Tiap tingkat: jumlah, persen `= jumlah ÷ T`, sisa `= T − jumlah`; `T` kosong atau nol → persen "—". API `GET /projects` dan Dasbor mengembalikan `pencapaian`.
- **RUL-34 (terbangun, Sprint 14)** **Invoice terhadap nilai proyek** per proyek yang tertaut ke produk Jurnal (K-16): `Σ invoice tanpa PPN ÷ nilai proyek`, plus ringkasan per kategori (Carry Over, Berkontrak). Proyek belum tertaut (termasuk Committed Work dan Leads) tampil "belum tertaut ke Jurnal".

## 6. Keamanan dan hak akses

### 6.1 Autentikasi
- **SRS-S01** Kata sandi disimpan dengan Argon2id (m=64MB, t=3, p=4). Panjang minimum 12 karakter.
- **SRS-S09 Undangan dan aktivasi.** Menambah pengguna tidak menetapkan kata sandi. Sistem membuat `user_invitation` (`user_id`, `token_hash`, `expires_at` 72 jam, `used_at`) dan mengirim tautan aktivasi ke surel. Token diacak 32 byte, hanya hash-nya disimpan, sekali pakai, dan undangan lama dibatalkan saat dikirim ulang. Setel ulang kata sandi memakai alur yang sama. Pengguna berstatus `menunggu_aktivasi` tidak dapat masuk, dan Admin tidak pernah dapat melihat atau menetapkan kata sandi pengguna lain.
- **SRS-S02** Sesi memakai JWT akses 15 menit dan refresh 7 hari, keduanya pada cookie `httpOnly`, `SameSite=Lax`, `Secure`. Refresh dapat dicabut (tabel `session`).
- **SRS-S03** Autentikasi v1.0 memakai **akun lokal** (surel + kata sandi, K-37). Implementasi tetap diletakkan di belakang antarmuka `AuthProvider` agar penyedia lain (mis. SSO Google Workspace) dapat ditambahkan kelak tanpa mengubah modul lain; penyedia itu **tidak** dibangun pada v1.0.
- **SRS-S04** Lima percobaan gagal berturut-turut mengunci akun 15 menit; peristiwa dicatat di `audit_log`.

### 6.2 Matriks hak akses (FR-44, K-08, K-15)

| Kemampuan | Dir | GAF | AMF | AMA | Staff MDN/JKT | Admin |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| Melihat anggaran dan laporan | ✓ | ✓ | ✓ | ✓ | ✓ (cakupannya) | ✓ |
| *(Direktur = Super User, K-31: seluruh baris di bawah ini juga terbuka baginya)* | ✓ | | | | | |
| Mengisi anggaran tahunan non-penjualan (draf/berlaku) | — | — | ✓ | — | ✓ hanya akun/lokasinya | — |
| Mengisi **Target Penjualan** *(terbangun: `isi_target_penjualan`)* | ✓ | — | — | — | — | — |
| Mengubah **nilai proyek** dan mengimpor lembar penjualan *(terbangun: `ubah_nilai_proyek`)* | ✓ | ✓ | ✓ | — | — | — |
| Mengubah **HPP proyek** dan mengimpor lembar HPP proyek *(usulan Sprint 15: `ubah_hpp_proyek`; Q-45)* | ✓ | ✓ | ✓ | — | — | — |
| Mengisi anggaran kas tahunan | — | — | ✓ | — | — | — |
| Mengisi anggaran kas mingguan *(terbangun: `isi_anggaran_kas`)* | — | — | ✓ | — | — | — |
| Mengajukan dokumen | — | — | ✓ | — | — | — |
| Menyetujui anggaran tahunan | ✓ (tahap 2) | ✓ (tahap 1) | — | — | — | — |
| Menyetujui anggaran kas | ✓ (paralel) | ✓ (paralel) | — | — | — | — |
| Menutup dokumen | ✓ | ✓ | — | — | — | — |
| Membuka kembali dokumen yang ditutup | ✓ | — | — | — | — | — |
| Mengelola aturan waktu kas | — | — | ✓ | — | — | — |
| Master proyek, item CAPEX | — | — | ✓ | — | — | — |
| Memicu sinkronisasi / impor | — | ✓ | ✓ | — | — | ✓ |
| Mengelola tahun anggaran *(terbangun: `kelola_tahun`)* | ✓ | ✓ | — | — | — | ✓ |
| Melihat Kotak Persetujuan *(terbangun: `lihat_kotak_persetujuan`)* | ✓ | ✓ | — | — | — | — |
| Melihat laporan *(terbangun: `lihat_laporan`)* | ✓ | ✓ | ✓ | ✓ | — | — |
| Memetakan produk Jurnal ke proyek *(terbangun: `kelola_master`)* | — | — | ✓ | — | — | ✓ |
| Pengguna, peran, dan cakupan | ✓ | — | — | — | — | ✓ |
| Melihat log audit | — | ✓ | — | — | — | ✓ |

- **SRS-S05 Peran × cakupan.** Hak atas satu baris anggaran dihitung dari dua hal: **peran** (boleh menyunting atau tidak) dan **cakupan pengguna** (`user.scope`) dibandingkan `account.location`. Pengguna `scope = medan|jakarta` hanya dapat menyunting akun berlokasi sama; akun `bersama` hanya untuk `scope = all` (K-29, K-30). Penegakan dilakukan di API, bukan hanya dengan menyembunyikan kolom di layar. Anggaran **tidak** memakai dimensi tag tambahan, sehingga satu baris anggaran = satu akun × satu bulan (× kategori untuk penjualan).
- **SRS-S08 Super User.** Peran `dir` melewati pemeriksaan peran pada seluruh titik akhir (`is_super`), tetapi **tidak** melewati pemeriksaan keadaan dokumen (SRS-S06) maupun urutan persetujuan: tahap `menunggu_gaf` tetap hanya dapat diputuskan GAF Manajer (K-31). Tindakan Super User tetap dicatat di `audit_log` dengan penanda peran.
- **SRS-S06** Seluruh titik akhir memeriksa peran **dan** keadaan dokumen (mis. menyunting hanya bila `draf`/`berlaku`, K-24). Pemeriksaan keadaan terpusat di `DocumentStateGuard`.
- **SRS-S10 (terbangun)** Hak akses ditulis **sekali** di `packages/shared/src/hak.ts` sebagai daftar **kemampuan** (bukan daftar peran) dan dipakai bersama API dan web. Penjaga sesi, kemampuan, cakupan akun, dan keadaan dokumen dipasang global; seluruh titik akhir tertutup secara bawaan dan hanya terbuka bila ditandai `@Publik()`. Kemampuan bertanda *(terbangun)* pada tabel di atas lahir dari layar mockup dan belum ada pada rancangan awal SRS.
- **SRS-S11 (K-40)** Dasbor dan layar laporan memakai kemampuan `lihat_anggaran` **tanpa** pembatasan cakupan: seluruh pengguna yang boleh melihat anggaran, termasuk Staff Finance Medan dan Jakarta, melihat angka tingkat perusahaan (penjualan, penerimaan kas, laba, posisi kas). Ini **diputuskan secara sadar** oleh pemilik produk dan bukan penyimpangan: pembatasan cakupan SRS-S05 berlaku untuk **penyuntingan**, tidak untuk melihat. Mengubahnya kelak berarti mengubah K-40 lebih dulu.
- **SRS-S07** Data keuangan tidak pernah dikirim ke layanan pihak ketiga; rahasia hanya lewat variabel lingkungan dan tidak masuk repositori (NFR-04).

## 7. Antarmuka program (REST)

Awalan `/api/v1`. Format JSON; nilai uang sebagai string desimal. Galat memakai bentuk
`{ "error": { "code": "ERR-xx", "message": "…", "details": [] } }`.

### 7.1 Autentikasi dan pengguna

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-01 | `POST /auth/login` | Masuk, menetapkan cookie sesi | FR-44 |
| API-02 | `POST /auth/logout`, `POST /auth/refresh` | Keluar, perpanjang sesi | FR-44 |
| API-03 | `GET /me` | Profil, peran, cakupan lokasi, menu yang boleh dilihat | FR-44 |
| API-04 | `GET/POST/PATCH /users`, `/users/:id/roles`, `/users/:id/scope`, `/users/:id/status` | Administrasi pengguna, peran, cakupan, aktif/nonaktif | FR-44–FR-44c |
| API-04a | `POST /users/:id/invite`, `POST /auth/activate`, `POST /auth/forgot-password`, `POST /auth/reset-password` | Undangan, aktivasi, dan setel ulang kata sandi lewat tautan (SRS-S09) | FR-44d |

### 7.2 Master dan periode

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-05 | `GET /fiscal-years`, `POST /fiscal-years`, `PATCH /fiscal-years/:year` | Siklus tahun anggaran | FR-01 |
| API-06 | `GET /accounts?section=&unbudgeted=` | COA beserta penanda "belum dianggarkan" | FR-02, FR-06a |
| API-06a | `POST /accounts/import` | Impor COA dari berkas Excel ekspor Daftar Akun Jurnal (isi berkas dikirim base64). `terapkan: false` memeriksa dan memberi pratinjau: akun baru, berubah, tetap, dan yang tidak ada di berkas. `terapkan: true` menulis kelompok (ENT-06) dan akun (ENT-05) dalam **satu transaksi** beserta satu baris audit `akun.coa_diimpor`. Hak `picu_sinkronisasi`. Tidak menghapus akun, tidak mengubah `location` akun yang ada; akun baru diberi `location` tebakan dari nama. Kepala kolom berkas diperiksa; berkas yang bukan ekspor Daftar Akun ditolak | FR-02a |
| API-07 | `GET/POST/PATCH /projects`, `PATCH /projects/:id/category` | Master proyek; `POST` menerima `bulan` (nilai proyek awal, opsional); `GET` mengembalikan ringkasan kategori (Kategori · Jumlah proyek · Nilai proyek), `targetPenjualan`, dan `pencapaian`; perpindahan kategori memindahkan `project_budget_line`, memperbarui proyeksi, dan menulis audit | FR-03, FR-04a, FR-08a |
| API-08 | `GET/POST/PATCH/DELETE /capex-items` | Item aset CAPEX | FR-09 |
| API-09 | `GET/POST/PATCH/DELETE /cash-rules` | Aturan waktu kas; `GET /cash-rules/uncovered` mengembalikan akun yang belum tercakup | FR-17a |
| API-10 | `GET/PATCH /revenue-collection-rules` | Aturan penagihan per kategori | FR-18 |

### 7.3 Anggaran tahunan

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-11 | `GET /annual/:year` | Dokumen beserta status, versi, **`targetPenjualan`**, `pencapaian`, dan hak pengguna atasnya (termasuk `isiTarget`) | FR-11, FR-14j, FR-08 |
| API-12 | `GET /annual/:year/lines?tab=` | Baris per tab (penjualan, hpp, opex, lain, capex) | FR-06, FR-08 |
| API-13 | `PATCH /annual/:year/lines` | Penyuntingan massal `{account_id, category, month, amount}` untuk akun **non-penjualan**; akun penjualan ditolak (ERR-04, 422) karena baris penjualan adalah proyeksi; menolak bila status mengunci | FR-06, FR-14 |
| API-14 | `POST /annual/:year/lines/add-account` | Menambah baris akun non-penjualan dari COA; akun penjualan ditolak (ERR-04) | FR-06a |
| API-15 | `GET /annual/:year/income-statement` | Laba rugi hasil hitung (RUL-01–RUL-03) | FR-07, FR-14b |
| ~~API-16~~ | ~~`POST /annual/:year/copy-from`~~ | **Dihapus (Sprint 14, K-57)**; rute lama menjawab 404 | ~~FR-12~~ |
| API-17 | `POST /annual/:year/submit`, `/approve`, `/reject`, `/close`, `/reopen` | Transisi status (K-24); `reopen` khusus Direktur | FR-24, FR-14j |

### 7.4 Anggaran kas tahunan

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-18 | `GET /annual/:year/cash` | Seluruh baris A–F beserta memo dan nilai hasil hitung (RUL-07–RUL-12) | FR-14d–FR-14g |
| API-19 | `PATCH /annual/:year/cash/lines` | Mengisi jadwal B1, B2, B3, D1, D4 | FR-14e, FR-14f |
| API-20 | `POST/DELETE /annual/:year/cash/planned-invoices` | Rencana invoice tahun berjalan | FR-14e |
| API-21 | `POST /annual/:year/cash/pull-aging` | Menarik `ar_open`/`ap_open` terbaru sebagai baris B1/D1. **(terbangun, US-82)** Menyimpan `snapshot_date` dan menjawab `peringatan: ['potret_belum_31_desember']` pada bagian piutang/hutang bila tanggal potret lebih awal dari 31 Desember tahun sebelumnya; perhitungan tetap berjalan. Peringatan hilang setelah tarik ulang pada atau sesudah 31 Desember | FR-35a |

### 7.5 Anggaran kas mingguan

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-22 | `GET /cash/:year/:month` | Dokumen, baris, nilai per minggu, saldo berantai | FR-15, FR-20 |
| API-23 | `POST /cash/:year/:month/generate` | Membangkitkan baris turunan dari kas tahunan (RUL-14) | FR-17, FR-14h |
| API-24 | `PATCH /cash/:year/:month/lines`, `POST /lines`, `DELETE /lines/:id` | Mengisi dan menambah baris manual | FR-19, FR-21 |
| API-25 | `POST /cash/:year/:month/submit`, `/approve`, `/reject`, `/close`, `/reopen` | Transisi status (K-20, K-21) | FR-23a–FR-23c |
| API-26 | `GET /cash/:year/:month/export?format=pdf\|xlsx` | Lembar kas bertanda tangan GAF Manajer | FR-23 |

### 7.6 Realisasi, dasbor, laporan

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-27 | `GET /dashboard?year=&period=` | Seluruh angka dasbor dalam satu panggilan, mengikuti filter periode (RUL-26) | FR-46–FR-53, FR-57 |
| API-28 | `GET /reports/budget-vs-actual?year=&from=&to=` | Per akun dengan kelompok yang dapat dibuka | FR-38, FR-54 |
| API-29 | `GET /reports/revenue?year=&from=&to=` | Invoice vs kas per kategori dan per proyek | FR-39, FR-55 |
| API-30 | `GET /reports/cash-weekly?year=&month=` | Proyeksi, realisasi, selisih per baris per minggu | FR-40, FR-56 |
| API-31 | `GET /reports/*/export?format=xlsx\|pdf` | Ekspor laporan | FR-42 |

### 7.7 Sinkronisasi dan audit

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-32 | `GET /sync/status` | Sumber data aktif, waktu sinkron, periode tercakup, hasil terakhir | FR-36, FR-36b |
| API-33 | `POST /sync/run` | Memicu sinkronisasi manual | FR-36 |
| API-34 | `POST /imports/ledger` **[R2]** | Unggah CSV buku besar; mengembalikan hasil validasi sebelum diterapkan | FR-36a |
| API-35 | `POST /imports/:id/apply` **[R2]** | Menerapkan impor (mengganti realisasi periode, BR-28) | FR-36a |
| API-36 | `GET /audit?entity=&from=&to=` | Log audit | FR-45 |
| API-37 | `GET /notifications`, `POST /notifications/:id/read` | Daftar notifikasi dalam aplikasi; pengiriman surel berjalan sebagai pekerjaan pg-boss | FR-28 |

### 7.8 Galat baku

Bentuk badan galat yang dibangun adalah `{ "kode": "ERR-xx", "pesan": "…" }` (bukan `{ "error": { … } }`),
dihasilkan pembantu `galat()` di `apps/api/src/galat.ts`. Pemakaian kode **sebagaimana terbangun**:

| Kode | HTTP terbangun | Arti terbangun |
| :--- | :--- | :--- |
| ERR-01 | 401 **dan** 400 | Belum masuk atau sesi berakhir; **juga** dipakai untuk permintaan tidak valid (berkas bukan CSV/XLSX, baris yang tidak boleh diisi, format ekspor salah) |
| ERR-02 | 403 | Peran atau cakupan tidak berwenang |
| ERR-03 | 409 | Keadaan dokumen tidak mengizinkan tindakan, dan sinkronisasi ganda |
| ERR-04 | 404 **dan** 422 | Objek tidak ditemukan; nilai gagal validasi domain |
| ERR-05 | 422 | Impor gagal diterapkan; data lama tidak berubah |
| ERR-06 | 413/415 | Berkas impor terlalu besar atau format tidak dikenal **[R2]** |

> **Perlu dirapikan.** ERR-01 kini memikul dua arti (401 dan 400) dan ERR-05 dipakai 422, bukan 424 seperti
> rancangan semula. Yang paling bersih: ERR-01 tetap 401 saja, permintaan tidak valid memakai kode 400
> tersendiri, dan 424 dikembalikan untuk "sumber realisasi tidak tersedia". Perubahan ini menyentuh klien,
> jadi dijadwalkan sebagai pekerjaan perapian tersendiri, bukan ditambal diam-diam (RSK-06).

### 7.9 Titik akhir tambahan hasil pembangunan *(terbangun)*

Titik akhir berikut ada di kode dan di mockup, tetapi belum bernomor pada rancangan awal §7.1–§7.7.

| Kode | Metode & jalur | Keterangan | FR |
| :--- | :--- | :--- | :--- |
| API-38 | `PATCH /annual/:year/capex` | Mengisi nilai anggaran CAPEX | FR-09 |
| API-39 | `POST`/`DELETE /annual/:year/cash/lines` | Baris manual B3 dan D4 pada kas tahunan | FR-14g |
| API-40 | `GET`/`POST /cash/:year/:month`, `…/lines` | Dokumen kas mingguan dan barisnya | FR-15–FR-21 |
| API-41 | `GET /realization/:year/gate` | Keadaan gerbang realisasi untuk layar (RUL-25) | FR-30 |
| API-42 | `GET`/`POST`/`DELETE /sync/product-mapping`, `GET /sync/unmapped-products`, `GET /sync/source` | Pemetaan produk Jurnal ke proyek dan sumber data aktif | FR-37, SRS-I06 |
| API-43 | `GET`/`PATCH`/`DELETE /imports…`, `GET /imports/profiles` | Impor CSV buku besar dan profil pemetaan kolom **[R2]** | FR-36a |
| API-44 | `GET /annual/:year/lines/export`, `POST /annual/:year/lines/import` | Ekspor dan impor Excel anggaran tahunan *(terbangun)*. **Lembar penjualan per proyek** (kolom Kode Proyek; menulis nilai proyek lalu memperbarui proyeksi); kesalahan apa pun menolak seluruh lembar penjualan dan melaporkan semua baris bermasalah (lembar, nomor baris, sebab); hak `ubah_nilai_proyek`. Nama lembar masih "Target Penjualan" (Q-43) | FR-13 |
| API-45 | `POST /users/:id/reset-password` | Admin memicu tautan setel ulang (tanpa mengetahui kata sandi, K-37) | FR-44d |
| API-46 | `PATCH /projects/:id/budget` | **Nilai proyek** per bulan; hak `ubah_nilai_proyek`; memperbarui proyeksi dalam transaksi yang sama | FR-04a |
| API-47 | `PUT /annual/:year/sales-target` | Mengisi atau mengubah (`{ nilai }`; `null` mengosongkan) **Target Penjualan**; hak `isi_target_penjualan` (Direktur); hanya saat dokumen draf atau berlaku (ERR-03 bila diajukan/ditutup); Log Audit `anggaran_tahunan.target_penjualan_diubah` | FR-08 |
| API-48 | `PATCH /projects/:id/cost` *(usulan Sprint 15)* | Mengisi **HPP proyek** `{ akun, bulan[12] }[]`; hak `ubah_hpp_proyek` (usulan sama dengan `ubah_nilai_proyek`, Q-45); memperbarui proyeksi dalam transaksi yang sama; `POST /projects` menerima `hpp` opsional; `GET /projects` mengembalikan HPP dan margin per proyek dan per kategori; Log Audit `proyek.hpp_diubah` | FR-07a |
| API-49 | `GET /sync/project-tags`, `GET /projects/:id/actuals` *(usulan Sprint 15)* | Daftar tag Jurnal beserta jumlah transaksi penjualan dan biaya, penanda tag yang belum terdaftar sebagai kode proyek, dan realisasi per proyek (invoice, biaya, margin realisasi) | FR-37a, FR-55a |

**Isi `pesan` (K-42).** `pesan` dibaca pengguna, sehingga tidak memuat kode acuan dokumen. Nilai `kode` (`ERR-xx`) tetap
ada pada badan respons untuk klien, tetapi tidak ditampilkan di layar.

## 8. Integrasi Mekari Jurnal

### 8.1 Lewat MCP (K-03)
- **SRS-I01** Seluruh panggilan melalui `JurnalGateway`, satu-satunya modul yang mengenal MCP. Antarmukanya ditulis dalam istilah domain, bukan istilah Jurnal.
- **SRS-I02** Pemetaan metode `JurnalGateway` → tool connector **mekari-halotec**. **(terbangun, Sprint 12)** MCP Jurnal terbit sebagai connector hanya-baca (Streamable HTTP, `Authorization: Bearer`, tanpa token sah server menjawab 404 — dianggap "token salah atau tidak ada"). `JurnalGatewayMcp` terisi (US-76 … US-78); antarmuka `JurnalGateway` (SRS-I01) tidak berubah. Panduan sambungan ada di `guides/Connector_Mekari_Halotec.md`.

  | Metode `JurnalGateway` | Tool connector | Dipakai untuk | FR |
  | :--- | :--- | :--- | :--- |
  | `periksaKetersediaan` | `companies_active` | Menentukan MCP tersedia atau tidak | FR-37 |
  | `daftarAkun` | `accounts_list` (`include_archive=false`, hanya akun non-induk) | ENT-05 | FR-02 |
  | `labaRugiBulanan`, `saldoBank`, `pengeluaranKas` | `general_ledger_get_api_v1_general_ledger` per bulan, diproses dengan aturan yang sama dengan impor CSV (`akunLabaRugi`, `bersaldoKredit`, RUL-32) | ENT-27, ENT-30, `real_cash_out` | FR-31, FR-34 |
  | `invoicePenjualan` | `sales_invoices_list` + `products_list` (akun penjualan dari `sell_account.number`) | ENT-28 | FR-32 |
  | `penerimaanPembayaran` | `receive_payments_list` (satu baris per catatan alokasi invoice) | ENT-29 | FR-33 |
  | `perolehanAset` | `asset_asset_managements` (disaring tanggal di sisi HiBudget) | ENT-31 | FR-35 |
  | `umurPiutang` | `sales_invoices_list` (sisa > 0) | ENT-32 | FR-35a |
  | `umurHutang` | `purchase_invoices_list` (sisa > 0) | ENT-33 | FR-35a |
  | `daftarProduk` | `products_list` + `product_categories_product_categories` | ENT-07 | FR-03 |

  Aturan klien: hanya tool baca pada **daftar izin** yang boleh dipanggil; ada timeout; 429/5xx diulang dengan backoff terbatas, 404 tidak diulang; panggilan berurutan, bukan paralel; **paginasi dijalankan sampai habis** (server tidak membuka paginasi otomatis — satu panggilan satu halaman, `page` dan `page_size` maksimal 100, `total_pages` dikembalikan). Token hanya dipakai di server dan disamarkan di log, pesan galat, `sync_run.error`, dan log audit. Tool `purchase_invoices_get_purchase_payments` dan `purchase_invoices_get_register_tiny_url` tidak dipakai (skema inputnya tidak valid). Rate limit dan kuota API Mekari dipakai bersama klien lain.

  Temuan pembacaan connector yang membentuk pemetaan di atas: (a) `profit_loss_list` ditolak validasi skema bila `period` dan `compare_type` kosong dan tidak memberi rincian per akun per bulan, sehingga **tidak dipakai**; (b) `bank_summary_bank_summary` menjawab 401 untuk kredensial Mekari saat ini, **tidak dipakai**; (c) buku besar per bulan tanpa `account_id` mengembalikan semua akun yang bergerak dengan kolom setara ekspor CSV, dan akun yang tidak bergerak tidak muncul; (d) aging dari connector hanya per pelanggan, sedangkan ENT-32/ENT-33 per dokumen — maka disusun dari invoice yang sisanya lebih dari nol, memakai posisi terbuka **saat ditarik**; potret resmi tahun anggaran diambil **per 31 Desember setelah tutup buku** dan penarikan lebih awal menyertakan peringatan `potret_belum_31_desember` (K-52, FR-35a, sejalan dengan ENT-33 dan K-38); (e) pemetaan hutang disusun dari kemiripan dengan invoice penjualan dan dijaga fixture buatan karena saat pembacaan tidak ada hutang terbuka di Jurnal — **konfirmasi pada data hutang nyata pertama**; (f) jumlah invoice dari connector memuat total termasuk pajak, dan itu **dipertahankan**: Penjualan memakai total invoice **termasuk PPN** agar sinkron dengan penerimaan kas dan piutang (K-53, menggantikan K-48); Target Penjualan disusun tanpa PPN dan serapan dihitung dari penjualan tanpa PPN (K-54, Q-39 ditutup). **(terbangun, Sprint 13)** `invoicePenjualan` kini mengisi `tax_amount` dari pajak pada detail invoice (satu panggilan baca untuk memastikan nama field), dibagi berbobot ke baris; `amount` tetap total invoice.

  Perbandingan awal terhadap potret CSV November 2026 (pembacaan langsung, bukan uji otomatis): buku besar 77 akun dan 729 baris, invoice penjualan 16, penerimaan pembayaran 8 — **tanpa selisih**. Perbandingan dengan potret produksi (`real_*` di server) dilakukan setelah sinkron pertama. Syarat produksi: *repository secrets* `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN` terdaftar dan ditulis `deploy.yml` ke `.env` server (SRS-O02); tanpa keduanya perilaku tetap seperti sebelumnya (modul realisasi nonaktif, FR-37).

- **SRS-I03** Sinkronisasi berjalan sebagai pekerjaan pg-boss: terjadwal harian 06:00 WIB dan dapat dipicu manual. Satu pekerjaan per jenis data, dijalankan berurutan dalam satu `sync_run`.
- **SRS-I04** *(dibatasi SRS-I12/K-39: hanya bulan yang datanya diterima)* Setiap pekerjaan bersifat *idempotent*: data periode yang ditarik **mengganti** isi periode yang sama (`DELETE` lalu `INSERT` dalam satu transaksi), sehingga sinkron berulang tidak menggandakan.
- **SRS-I05** Kegagalan MCP tidak menggagalkan aplikasi: `sync_run` ditandai gagal, data lama tetap dipakai, dan layar realisasi menampilkan keadaan nonaktif (FR-37, ERR-05).
- **SRS-I06** Pemetaan produk Jurnal → proyek HiBudget dilakukan saat sinkron; invoice yang produknya belum dipetakan tetap disimpan dengan `project_id` kosong dan dilaporkan agar dipetakan (K-16).
- **SRS-I07** *(usulan Sprint 15, K-60)* **Tag transaksi Jurnal** dibaca lewat tool `transaction_tag_tags` (daftar tag) dan `transaction_tag_get_taggings` (transaksi per tag) pada connector Mekari, lalu disimpan sebagai ENT-29. Jurnal Halotec sudah memakai 37 tag yang digabung dengan `_` (mis. `#Autogate_Grobogan.2026`, `#ILCS_Autogate_Peremajaan.TO3_2025`; sebagian masih memakai titik) dan beberapa tag bukan proyek (nama PIC); kode proyek HiBudget memakai pola `#Client_Jenis_Nama_Tahun` dengan **hanya garis bawah** sebagai pemisah (K-59). Tag lama dirapikan di Jurnal oleh tim finance.

### 8.2 Impor CSV buku besar **[R2]**
- **SRS-I07** Alur: unggah → pemetaan kolom (disimpan sebagai profil, `csv_import.column_map`) → validasi → terapkan (FR-36a).
- **SRS-I08** Validasi wajib: debit = kredit; periode berkas sesuai yang dipilih; akun tidak dikenal; baris ganda berdasarkan (tanggal, nomor transaksi, akun, nilai); rekonsiliasi terhadap neraca saldo bila berkasnya diunggah.
- **SRS-I09** Penerapan menulis `real_account_month`, `real_payment`, `real_bank_balance`, dan `real_capex` untuk periode tersebut dengan `source='csv'`, mengganti isi periode yang sama (BR-28).
- **SRS-I11 (terbangun)** Impor menerapkan `DELETE` lalu tulis ulang untuk **seluruh periode berkas**, termasuk bulan awal dan akhir yang datanya tidak genap satu bulan. Akun yang belum ada di COA dibuat otomatis; baris identik hanya diperingatkan, tidak ditolak, karena berkas nyata memuat 15 baris identik yang sah.
- **SRS-I12 (K-39)** **Penggantian data dibatasi pada bulan yang benar-benar diterima.** Sinkron MCP maupun impor CSV menghapus dan menulis ulang `real_*` **hanya untuk bulan yang datanya betul-betul dikembalikan sumbernya**; bulan lain tetap utuh beserta `source` dan `sync_run_id`-nya. Tidak ada aturan prioritas antarsumber — sumber terakhir yang mengirim data untuk sebuah bulan menjadi pemilik bulan itu, dan bulan yang tidak dikirimi siapa pun tidak pernah dikosongkan. Ini mengubah SRS-I04 yang semula mengganti seluruh rentang periode.
- **SRS-I13 (belum dibangun)** Rekonsiliasi buku besar terhadap **neraca saldo** saat impor — butir terakhir SRS-I08 — belum dikerjakan. Aging piutang dan hutang juga tidak diganti oleh impor (BR-29), sehingga B1 dan D1 tetap bersumber dari potret terakhir.
- **SRS-I10** Rancangan rinci dikunci setelah contoh berkas ekspor Jurnal HALOTEC diterima; panduan ekspor ada di `data/Panduan_Ekspor_Jurnal.md`.

## 9. Antarmuka pengguna

- **SRS-U01 Mockup adalah acuan.** Susunan layar, penamaan, urutan tab, warna, dan perilaku mengikuti `design/mockup/index.html`. Panel Demo pada mockup bukan bagian produk.
- **SRS-U02 Token desain.** Warna merek HALOTEC (merah `#D52B39`, arang `#3a3b40`), gaya tabel (kepala berwarna merek, garis kolom, baris selang-seling, kolom beku, sorot baris) dipindahkan menjadi token Tailwind dan komponen `DataTable` bersama; semua tabel memakai komponen yang sama.
- **SRS-U03 Komponen tabel anggaran.** Satu komponen menangani: kolom beku (kode, nama), 12 kolom bulan + total, baris kelompok yang dapat dibuka, sel isian desimal, penanda terkunci, dan virtualisasi baris.
- **SRS-U04 Mode presentasi** (FR-14c) berlaku pada Anggaran Tahunan, Anggaran vs Realisasi, dan Laporan Kas Mingguan: satu layar penuh tanpa menu, baris alat berisi judul, status, pemindah tab/periode/bulan, dan tombol keluar (Esc).
- **SRS-U05 Keadaan kosong dan terkunci** selalu dijelaskan sebabnya di layar (FR-14i, FR-53), bukan hanya dengan menonaktifkan tombol.
- **SRS-U06 Lokalisasi.** Seluruh teks Bahasa Indonesia; angka `1.234,5`; tanggal `5 Apr 2027`; mata uang IDR (BR-08).
- **SRS-U07 Tampilan uang utuh (K-50, NFR-07).** Nilai Rupiah ditampilkan **penuh** dengan pemisah ribuan titik, tanpa singkatan juta/miliar dan tanpa pembulatan ke juta; sen ditampilkan bila bukan nol. Berlaku pada tabel, kartu, sumbu grafik, isian, ekspor PDF/Excel, dan pesan. Isian menerima Rupiah penuh (titik ribuan, koma desimal). **(terbangun, US-80)** `packages/shared/src/uang.ts` memuat `formatUang` (akurat dengan BigInt), `formatRupiah`, `isianRupiah`, dan `rupiahDariIsian`; `formatJuta*` dan `isianJuta` dihapus. Font ekspor PDF menyesuaikan lebar angka. Penyimpanan tetap dua desimal rupiah penuh (SRS-A06). Lebar kolom dan isian disesuaikan untuk angka hingga 14 digit; tabel lebar menggulir mendatar.
- **SRS-U07a Isian angka berformat** *(usulan Sprint 15)*. Setiap isian nilai Rupiah memakai `type="text"` dengan `inputmode="numeric"` dan memformat isinya menjadi `#.###` **sambil diketik** (pemisah ribuan titik, gaya `id-ID`), menjaga posisi kursor, serta mengabaikan karakter selain angka; `type="number"` tidak dipakai karena tidak dapat menampilkan pemisah ribuan. Nilai dibaca kembali dengan membuang pemisah sebelum disimpan; isian kosong berarti nol. Berlaku pada seluruh layar berisian angka: Anggaran Tahunan (semua tab), Anggaran Kas Mingguan, CAPEX, dialog Nilai proyek, HPP proyek, Tambah proyek, Target Penjualan, dan dialog baris manual. Satu komponen isian dipakai bersama, bukan penanganan terpisah per layar.
- **SRS-U08 Aksesibilitas dasar**: kontras minimal AA, seluruh tindakan dapat dicapai dengan papan ketik, fokus terlihat.
- **SRS-U09 Tanpa kode acuan (NFR-06, K-42).** Berlaku untuk teks layar (termasuk keterangan, catatan, `title`, dialog, toast, keadaan kosong), `pesan` galat dan alasan "—" dari API maupun `packages/shared`, catatan kaki ekspor XLSX/PDF, surel dan notifikasi, serta ringkasan Log Audit yang **baru**. Catatan audit lama tidak diubah (hanya-tambah). Kepala layar tidak memiliki cip kode. Komentar kode, nama uji, log server, dan pesan konfigurasi untuk pengelola sistem dikecualikan.
- **SRS-U10 Isian kata sandi (FR-44e, K-43).** Satu komponen bersama dipakai layar Masuk, Aktivasi, dan Setel ulang. Tombol `type="button"` di sisi kanan isian mengubah `type` antara `password` dan `text` tanpa mengubah nilai; berlabel "Tampilkan kata sandi"/"Sembunyikan kata sandi" (`aria-label`, `aria-pressed`) dan dapat dipakai dengan papan ketik. Bawaan tersembunyi dan tidak disimpan antarmuat halaman. `autoComplete` dan validasi tidak berubah. Tanpa perubahan API dan basis data.
- **SRS-U11 Layar akses (FR-44f, K-44).** Satu komponen tata letak bersama dipakai Masuk, Lupa kata sandi, Aktivasi, Setel ulang, dan Tautan tidak berlaku. Acuan ukuran, warna, teks, dan gambar sirkuit adalah mockup (`#auth`). Token: latar panel merek `#14161d`, garis sirkuit `#e2404e` dan `#5b6170`, merah pada latar gelap `#ff5c69`, tombol utama `#c92432`. Judul memakai **Space Grotesk** 600/700 yang **disertakan dalam paket web** (bukan dimuat dari CDN pihak ketiga), dengan cadangan `Inter, system-ui`. Sirkuit berupa SVG sebaris bersifat dekoratif (`aria-hidden`). Titik pindah tata letak 900 px; tanpa gulir mendatar sampai lebar 360 px. Tanpa perubahan API dan basis data.
- **SRS-U12 Syarat kata sandi (FR-44g).** Batas 12 karakter mengikuti SRS-S01 dan tetap ditegakkan server. Daftar syarat diperbarui setiap ketikan dan diumumkan ke pembaca layar (`aria-live="polite"`). Tombol simpan memakai `aria-disabled` (tetap dapat difokus dan ditekan) sehingga penekanan sebelum syarat terpenuhi menampilkan pesan "Kata sandi minimal 12 karakter." atau "Kedua kata sandi belum sama."; tidak ada permintaan ke server. Isian memakai komponen SRS-U10 dan selebar borang.

## 10. Kebutuhan non-fungsional

| Kode | Kebutuhan | Ukuran |
| :--- | :--- | :--- |
| SRS-N01 | Waktu muat layar anggaran tahunan penuh (12 bulan × ±200 baris) | < 1,5 detik pada jaringan kantor |
| SRS-N02 | Waktu tanggap penyuntingan satu sel | < 300 ms sampai total ikut berubah |
| SRS-N03 | Jumlah pengguna | puluhan, puncak 15 bersamaan (NFR-02) |
| SRS-N04 | Ketersediaan | jam kerja; pemeliharaan di luar jam kerja |
| SRS-N05 | Audit | setiap perubahan anggaran, keputusan, penutupan, sinkron, dan impor tercatat (NFR-03) |
| SRS-N06 | Cadangan | `pg_dump` harian, disimpan 30 hari, diuji pulih setiap kuartal |
| SRS-N07 | Pemulihan | RPO 24 jam, RTO 4 jam |
| SRS-N08 | Log | terstruktur, tanpa nilai rahasia, simpan 90 hari |

## 11. Penerapan dan operasional

- **SRS-O01** Penerapan dengan Docker Compose pada satu VM internal: `web` (statis di belakang Caddy), `api`, `db` (PostgreSQL 17), `caddy` (TLS). Tidak ada komponen lain yang wajib.
- **SRS-O02** Variabel lingkungan wajib: `DATABASE_URL`, `JWT_SECRET`, `MCP_JURNAL_URL`, `MCP_JURNAL_TOKEN`, `APP_BASE_URL`, `TZ=Asia/Jakarta`. Tidak ada rahasia di repositori (NFR-04).
- **SRS-O03** Migrasi basis data dijalankan sebagai langkah terpisah sebelum API dimulai (`prisma migrate deploy`); perubahan skema selalu maju (tanpa migrasi mundur otomatis).
- **SRS-O04** Data awal (`seed`): tujuh peran, satu pengguna Admin, aturan waktu kas bawaan, aturan penagihan bawaan.
- **SRS-O05** Zona waktu aplikasi `Asia/Jakarta`; semua cap waktu disimpan UTC.
- **SRS-O06 (diubah, terbangun)** Berkas impor **tidak** disimpan di volume: isinya tersimpan di kolom `csv_import.file_content` (maks. 20 MB), sehingga penerapan tidak bergantung pada volume server **[R2]**.
- **SRS-O07 (terbangun)** Penerapan produksi memakai alur kerja GitHub Actions **manual** ("Deploy produksi", `workflow_dispatch`; tidak ada penerapan otomatis). Urutannya: periksa rahasia → siapkan SSH → `rsync` kode ke `/var/www/hibudget` → tulis `.env` → `docker compose build` (`infra/docker/compose.prod.yml`) → jalankan basis data → migrasi (`--profile migrate`) → naikkan `api` dan `web` → arahkan Caddy edge → periksa `GET /api/v1/health` sampai 200. Seluruh rahasia ada di *repository secrets* GitHub.
- **SRS-O08 (terbangun)** Pengguna basis data harus boleh `CREATE SCHEMA`, karena pg-boss membuat skema `pgboss` sendiri. Pekerjaan terjadwal: sinkron Jurnal harian 06:00 WIB dan pengingat persetujuan hari kerja 07:00 WIB.
- **SRS-O09 (belum dibangun, wajib sebelum dipakai sungguhan)** Cadangan terjadwal basis data, uji pemulihan, pemantauan dan peringatan, serta pembatasan laju pada `POST /auth/login` dan `POST /auth/forgot-password`. Pemeriksaan kesehatan saat ini hanya `GET /api/v1/health` pada saat penerapan.
- **SRS-O10 (terbangun)** Surel dikirim lewat nodemailer dengan variabel `SMTP_*`; tanpa `SMTP_HOST` surel hanya ditulis ke log. **Alamat pengirim notifikasi: `hibudget@halotec-indonesia.com`** (ditetapkan pemilik produk 13 Des 2026), dipakai pada `SMTP_USER` maupun `SMTP_FROM`; `SMTP_FROM` ditulis lengkap dengan nama tampilan, mis. `"HiBudget — HALOTEC <hibudget@halotec-indonesia.com>"`. **Balasan** diarahkan lewat setelan Reply-To pada akun surel itu sendiri, **bukan** lewat kode — aplikasi tidak mengirim tajuk `Reply-To`. Perhatikan bahwa domain pengirim (`halotec-indonesia.com`) berbeda dari domain aplikasi (`hibudget.halotec.my.id`), sehingga **SPF, DKIM, dan DMARC wajib disetel pada `halotec-indonesia.com`**, bukan pada domain aplikasi. Seluruh nilai `SMTP_*` disimpan sebagai *repository secrets* GitHub dan tidak pernah masuk repositori. Pengiriman dilakukan langsung setelah transaksi **tanpa percobaan ulang** — kegagalan ditandai `gagal` dan lonceng dalam aplikasi menjadi jalur cadangan. Tautan undangan masih dikembalikan di badan jawaban **di luar produksi**; ini harus dihapus sebelum lingkungan non-produksi dibuka ke pengguna.
- **SRS-O11 (terbangun, Sprint 14)** Dua skrip data satu kali, dijalankan **manual** dan tidak otomatis saat deploy: `pnpm -F api db:kosongkan-penjualan -- --tulis` (menghapus baris penjualan lama pada dokumen **draf**, membangun ulang proyeksi dari nilai proyek, idempoten, ringkasan sebelum menulis, Log Audit `anggaran_tahunan.penjualan_dikosongkan`; `--tahun` untuk tahun lain) dan `pnpm -F api db:kosongkan` (mengosongkan seluruh data kerja sebelum go-live, mempertahankan COA, pengguna, dan konfigurasi bawaan; `--termasuk-riwayat` mengosongkan juga `audit_log` dan `approval`).

## 12. Pengujian dan penerimaan

- **SRS-T01 Uji satuan** wajib untuk seluruh aturan RUL-01 … RUL-26, termasuk kasus batas: Januari dengan aturan `nxt_*`, bulan tanpa anggaran, pembagi nol pada serapan, dan perpindahan kategori proyek.
- **SRS-T02 Uji API** dengan basis data nyata (Testcontainers) untuk setiap transisi status dan setiap penegakan hak akses pada matriks §6.2 — termasuk kasus negatif (GAF Manajer tidak dapat membuka kembali dokumen).
- **SRS-T03 Uji alur layar** (Playwright): penyusunan → pengajuan → persetujuan berjenjang → berlaku → penutupan → pembukaan kembali; penyusunan kas → persetujuan paralel → penyuntingan setelah disetujui → penutupan.
- **SRS-T04 Uji rekonsiliasi angka** memakai berkas nyata di `data/`: (a) laba rugi hasil hitung dibandingkan dengan `Financial Report s.d April_2026.xlsx`; (b) anggaran kas dengan `MONTHLY_BUDGET_CASH_2026_v32…xlsx`; (c) **realisasi hasil pengurai buku besar** `jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv` dibandingkan dengan `jurnal_balance_sheet_2026-11-30.csv` (saldo kas dan piutang) dan dengan `jurnal_aged_receivable_2026-11-30.csv`; keseimbangan debit–kredit berkas itu (Rp 100.628.743.657,6) menjadi kasus uji baku.
- **SRS-T05 Kriteria penerimaan rilis**: seluruh FR berlabel R1 dapat diperagakan pada data nyata 2027, hasil hitung sama dengan mockup, dan tidak ada penulisan apa pun ke Mekari Jurnal.
- **SRS-T07 Uji penjaga istilah (K-51, terbangun)** `apps/web/src/istilah-penjualan.test.ts` memindai string dan teks JSX (TypeScript compiler API) dan gagal bila memuat "omzet", "Anggaran Pendapatan", atau "Pendapatan" selain "Pendapatan Lain"; alias `legacy-istilah-ok` dipakai untuk nama lembar Excel lama "Pendapatan", yang tetap terbaca saat impor (`NAMA_LEMBAR_LAMA`), sedangkan ekspor memakai "Target Penjualan". Delapan suite e2e (`audit`, `auth`, `kesehatan`, `pengguna`, `seed-jurnal`, `seed`, `setel-ulang`, `undangan`) memerlukan Docker/Testcontainers atau `JWT_SECRET`; gagal di lingkungan tanpa itu dan harus dijalankan di CI (RSK-09).
- **SRS-T06 Uji penjaga kode acuan** (SRS-U09): uji otomatis gagal bila string atau teks JSX di `apps/web/src`, `apps/api/src` (pesan pengguna), atau `packages/shared/src` memuat pola kode acuan, di luar komentar, berkas uji, dan pengecualian SRS-U09.

## 13. Rencana implementasi

| Tahap | Isi | Hasil yang dapat diperagakan |
| :--- | :--- | :--- |
| T1 | Kerangka proyek, basis data, autentikasi, peran, tahun anggaran, COA (data contoh) | Masuk sebagai tiap peran, melihat menu sesuai hak |
| T2 | Anggaran tahunan: tab pengisian, laba rugi, tambah baris akun, versi dan status | Menyusun anggaran 2027 penuh |
| T3 | Persetujuan tahunan berjenjang, penutupan dan pembukaan kembali, log audit | Alur AMF → GAF → Direktur berjalan |
| T4 | Master proyek dan kategori, CAPEX, aturan waktu kas | Perpindahan kategori memindahkan nilai |
| T5 | Anggaran kas tahunan | Saldo kas 12 bulan dan memo bawaan |
| T6 | Anggaran kas mingguan, persetujuan paralel, siklus tutup/buka | Dokumen kas bulanan berjalan |
| T7 | `JurnalGateway` + sinkronisasi + salinan realisasi | Realisasi nyata masuk |
| T8 | Dasbor, tiga layar laporan, mode presentasi, ekspor | Rilis R1 |
| T9 **[R2]** | Impor CSV buku besar, impor/ekspor Excel | Mode luring |

## 14. Ketertelusuran (ringkas)

| FR | Entitas | API |
| :--- | :--- | :--- |
| FR-01 | ENT-04 | API-05 |
| FR-02, FR-02a, FR-06a | ENT-05, ENT-06 | API-06, API-06a, API-14 |
| FR-03, FR-03a, FR-04, FR-04a | ENT-07, ENT-08, ENT-09, ENT-09a | API-07, API-48 |
| FR-06–FR-14 (FR-12 dihapus), FR-08a | ENT-14, ENT-15, ENT-16 | API-11–API-15, API-47, API-48 |
| FR-14d–FR-14h | ENT-17, ENT-18, ENT-19 | API-18–API-21 |
| FR-14j, FR-24–FR-29 | ENT-14, ENT-23 | API-17, API-25 |
| FR-15–FR-23c | ENT-20, ENT-21, ENT-22 | API-22–API-26 |
| FR-17, FR-17a | ENT-11, ENT-12 | API-09 |
| FR-30–FR-36, FR-37 | ENT-25, ENT-27–ENT-33 | API-32, API-33 |
| FR-36a, FR-36b **[R2]** | ENT-26 | API-34, API-35 |
| FR-38–FR-43, FR-46–FR-57 | ENT-27–ENT-31 | API-27–API-31 |
| FR-05, FR-05a | ENT-05 | API-06 |
| FR-28 | ENT-34 | API-37 |
| FR-44, FR-44a–FR-44e, FR-45 | ENT-01–ENT-03, ENT-24 | API-01–API-04a, API-36 |

## 15. Risiko dan keterbukaan

| No | Hal | Penanganan |
| :--- | :--- | :--- |
| RSK-09 | Delapan suite e2e tidak dapat berjalan tanpa Docker/`JWT_SECRET`, dan perbandingan visual 1440 px Sprint 13 belum dilakukan (tanpa tangkapan layar) | Jalankan di CI yang memiliki Docker; UAT atau sesi berikut membandingkan Dasbor, Penjualan, Anggaran vs Realisasi, dan tab Kas Tahunan dengan mockup rev. 5 (`issues/2026-12-17_perbandingan-visual-mockup-sprint-13.md`) |
| RSK-12 | *(Usulan Sprint 15)* Realisasi per proyek bergantung pada disiplin pemberian tag di Jurnal, terutama pada **jurnal biaya**; tag lama belum dirapikan dan batas karakter nama tag belum diuji (Q-49, Q-50) | Layar Sinkronisasi menampilkan tag yang belum terdaftar dan jumlah transaksi per tag; transaksi tanpa tag tetap terhitung pada total; pemetaan produk dipertahankan sebagai cadangan |
| RSK-11 | *(Usulan Sprint 15)* Realisasi HPP dari Jurnal belum dapat dipecah per proyek, sehingga margin hanya berupa rencana; HPP lama pada dokumen draf bercampur dengan model baru | Margin realisasi di luar cakupan (RSK-02); HPP lama dipertahankan sebagai HPP umum (Q-46) |
| RSK-10 | Skrip US-91 belum dijalankan di produksi dan perbandingan visual 1440 px Sprint 14 belum dilakukan; target Penjualan belum ikut tersalin ke versi dokumen baru (alur versi baru belum ada) | Jalankan skrip pada dokumen draf 2027 setelah deploy; sesi berikut membandingkan layar dengan mockup rev. 6; salin `sales_target` saat alur versi baru dibuat |
| RSK-01 | **MCP Jurnal terbit (Sprint 12), tetapi belum terbukti di produksi** — sinkron pertama belum dibandingkan dengan potret CSV produksi; token dan kuota API Mekari dipakai bersama klien lain | `JurnalGatewayMcp` sudah terisi dan diuji dengan server MCP tiruan; impor CSV tetap jalur cadangan (K-27, K-39). Sebelum dipercaya: daftarkan *repository secrets*, jalankan sinkron pertama, bandingkan satu bulan (mis. November 2026) dengan potret CSV, dan catat selisih di `issues/`. Pemetaan hutang menunggu data hutang nyata |
| RSK-02 | *(Berkurang oleh K-60: tag proyek memisahkan penjualan dan biaya per proyek.)* Ekspor Jurnal tidak memuat kolom produk/proyek, dan umur piutang baru per pelanggan | Contoh berkas sudah diterima dan kolomnya terdokumentasi (`data/Panduan_Ekspor_Jurnal.md`). Pemecahan penjualan per proyek menunggu ekspor daftar invoice penjualan; sampai itu ada, mode luring menyajikan penjualan per akun saja |
| RSK-03 | Pemetaan produk Jurnal → proyek tidak lengkap | Invoice tanpa pemetaan tetap tersimpan dan dilaporkan (SRS-I06) |
| RSK-04 | Pertanyaan PRD awal (Q-01 … Q-22) tertutup oleh K-01 … K-37, tetapi pembangunan memunculkan **sebelas pertanyaan baru** | Tercatat di `issues/2026-12-1x_pertanyaan-po-sprint-N.md` dan diringkas di PRD §11; tidak ada yang memblokir, semuanya dikerjakan dengan asumsi tertulis |
| RSK-06 | Pemakaian kode galat menyimpang dari §7.8 rancangan (ERR-01 memikul 401 dan 400; ERR-05 memakai 422) | Didokumentasikan apa adanya di §7.8; perapian dijadwalkan tersendiri karena menyentuh klien |
| RSK-07 | ~~Tiga keputusan yang mengubah angka~~ **Ditutup 13 Des 2026** oleh K-38 (saldo neraca menang di Januari), K-39 (penggantian dibatasi per bulan), dan K-40 (Dasbor tetap terbuka) | K-38 dan K-39 menuntut perubahan kode; tercatat sebagai cerita perbaikan PB-01 dan PB-02. K-40 tanpa perubahan kode |
| RSK-08 | Realisasi kas mingguan; hari libur nasional belum dikenali | **K-41**: pengeluaran per minggu dihitung dari mutasi akun kas/bank di buku besar (RUL-32, cerita PB-03); rincian per baris menunggu MCP dan tetap "—". Daftar hari libur masih terbuka |
| RSK-05 | Perbedaan pembulatan terhadap Excel | Uji rekonsiliasi SRS-T04 dijalankan sejak T2 |

## Riwayat dokumen

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 | 2026-12-12 | Versi pertama. Menetapkan arsitektur, tumpukan teknologi (PostgreSQL ditetapkan pemilik produk; NestJS + Prisma + React/Vite dipilih arsitek), model data ENT-01–ENT-33, aturan perhitungan RUL-01–RUL-26, API-01–API-36, keamanan dan matriks hak akses, integrasi MCP, rencana implementasi T1–T9, dan ketertelusuran ke PRD v1.0. |
| 1.0 (rev. 1) | 2026-12-12 | Q-02 ditutup (K-29): anggaran tanpa dimensi tag; `account.location` ditambahkan pada ENT-05 dan dipakai SRS-S05 untuk cakupan Staff Finance. |
| 1.0 (rev. 2) | 2026-12-12 | `user.scope` wajib (K-30) dan dipakai SRS-S05; peran `dir` ditandai Super User (SRS-S08, K-31). |
| 1.0 (rev. 3) | 2026-12-12 | Alur undangan dan aktivasi pengguna (SRS-S09, API-04a); `user.status` dan `user_invitation` ditambahkan pada ENT-01. |
| 1.0 (rev. 4) | 2026-12-12 | Notifikasi surel pada R1 dan WhatsApp pada R2 (ENT-34, API-37, K-32); mata uang tunggal Rupiah (SRS-A07, K-34). |
| 1.0 (rev. 5) | 2026-12-12 | Pemisahan pendapatan dan omzet (RUL-27, K-35); RUL-21 disesuaikan. |
| 1.0 (rev. 7) | 2026-12-12 | Rujukan mockup dinaikkan ke v1.0. |
| 1.0 (rev. 6) | 2026-12-12 | Autentikasi akun lokal ditetapkan (SRS-S03, K-37); seluruh pertanyaan terbuka PRD tertutup. |
| 1.0 (rev. 21) | 2026-12-21 | **Usulan Sprint 15** (K-58 … K-60; termasuk SRS-U07a isian angka berformat `#.###`): ENT-09a, ENT-15 `source`, ENT-29, RUL-35 … RUL-38, API-48, API-49, SRS-I07, hak `ubah_hpp_proyek`, RSK-11, RSK-12; ENT-07 memuat kode proyek sebagai tag Jurnal. |
| 1.0 (rev. 20b) | 2026-12-21 | **Usulan Sprint 15 — HPP per proyek** (K-58): ENT-09a, ENT-15 `source`, RUL-35, RUL-36, API-48, hak `ubah_hpp_proyek`, RSK-11. Selaras PRD v1.0 rev. 20 dan Mockup v1.0 rev. 7. |
| 1.0 (rev. 20) | 2026-12-20 | **Penyelarasan dengan Sprint 14 terbangun** (K-55 … K-57): ENT-09 (nilai proyek), ENT-14 `sales_target`, ENT-15 (proyeksi), RUL-01, RUL-12, RUL-22, RUL-26, RUL-27 (tiga angka), RUL-29 dihapus, RUL-33 dan RUL-34 (pencapaian bertingkat, invoice terhadap nilai proyek), hak `isi_target_penjualan` dan `ubah_nilai_proyek`, API-07, API-11, API-13, API-14, API-16 (dihapus), API-44, API-46, API-47, SRS-O11, RSK-10. |
| 1.0 (rev. 19) | 2026-12-18 | **Penyelarasan dengan Sprint 13 terbangun**: ENT-28 `tax_amount` (migrasi, bawaan 0), RUL-20 sumber PPN (MCP berbobot, CSV akun 2-12100, `ppn_tak_terpisah`, "PPN belum terisi", pendekatan persen kas), API-21 `potret_belum_31_desember`, SRS-I02 (f), SRS-U07 pembantu `uang.ts`, SRS-T07, RSK-09; K-01 … K-54. Pertanyaan baru Q-40 … Q-42 di PRD. |
| 1.0 (rev. 18) | 2026-12-17 | K-54: RUL-20, RUL-22, RUL-23, RUL-24 memakai penjualan tanpa PPN (DPP = `amount` − `tax_amount`) untuk serapan, varians, dan laba; total invoice termasuk PPN tetap untuk piutang dan penerimaan kas. |
| 1.0 (rev. 17) | 2026-12-17 | K-53 menggantikan K-48: ENT-28 `amount` termasuk PPN (`tax_amount` informasi); pemetaan `invoicePenjualan` tidak berubah; SRS-I02 butir (f) diperbarui. |
| 1.0 (rev. 16) | 2026-12-17 | Istilah diseragamkan (K-51): Target Penjualan, Penjualan, Penerimaan Kas (RUL-27, SRS-S11, teks layar); nama entitas dan kolom tidak berubah. Potret piutang/hutang 31 Desember dengan peringatan (SRS-I02, K-52). |
| 1.0 (rev. 15) | 2026-12-17 | Keputusan 17 Des: SRS-U07 diganti (angka uang utuh, K-50); ENT-28 `amount` tanpa PPN dan `tax_amount` (K-48); pemetaan `invoicePenjualan` disesuaikan; RUL-32 dan turunan lama dipertahankan (K-49). |
| 1.0 (rev. 14) | 2026-12-17 | Penyelarasan dengan catatan Claude Code: API-06a (impor COA, FR-02a, K-46) dan aturan kelompok ENT-06; SRS-I02 ditulis ulang dengan pemetaan akhir tool connector mekari-halotec, aturan klien, dan temuan pembacaan; RSK-01 diperbarui (MCP terbit); RUL-32 dilengkapi keadaan terbangun dan selisih terhadap turunan (Q-37). |
| 1.0 (rev. 13) | 2026-12-14 | Layar akses: SRS-U11 (tata letak dua panel) dan SRS-U12 (syarat kata sandi langsung), K-44. |
| 1.0 (rev. 12) | 2026-12-14 | Sprint 10: SRS-U09 (tanpa kode acuan bagi pengguna, K-42), SRS-U10 (lihat/sembunyikan kata sandi, K-43), catatan isi `pesan` pada §7.8, SRS-T06. |
| 1.0 (rev. 11) | 2026-12-13 | SRS-O10 dilengkapi: alamat pengirim notifikasi `hibudget@halotec-indonesia.com`, Reply-To lewat setelan akun surel (bukan kode), dan kewajiban SPF/DKIM/DMARC pada domain pengirim. |
| 1.0 (rev. 10) | 2026-12-13 | Keputusan pemilik produk K-38 … K-41 diturunkan: RUL-31 (Januari tidak dobel), RUL-32 (pengeluaran kas per minggu), SRS-I12 dan SRS-I04 (penggantian per bulan), SRS-S11 (Dasbor terbuka, diputuskan), ENT-33 (syarat tanggal potret), RSK-07 dan RSK-08 diperbarui. |
| 1.0 (rev. 9) | 2026-12-13 | **Penyelarasan dengan keadaan terbangun Sprint 1–9 (produksi).** Skema: `derived_total` (ENT-21), kolom tambahan ENT-25/ENT-31/ENT-33/ENT-34, `csv_import.file_content` dan ENT-26a, SRS-D06…D09. Aturan: RUL-18, RUL-25, RUL-28…RUL-30. Hak akses: empat kemampuan baru, SRS-S10, SRS-S11. API: §7.9 (API-38…API-46) dan §7.8 ditulis ulang apa adanya. Integrasi: SRS-I02 (MCP belum terbit), SRS-I11…SRS-I13. Operasional: SRS-O06 diubah, SRS-O07…SRS-O10. Risiko: RSK-01 dan RSK-04 diperbarui, RSK-06…RSK-08 ditambahkan. |
| 1.0 (rev. 8) | 2026-12-12 | Penyesuaian setelah berkas ekspor nyata diterima: `ar_open.granularity`, `ap_open.source_kind`, RUL-27 memakai tahun pada nomor invoice, SRS-T04 memakai berkas nyata, RSK-02 diperbarui. |
