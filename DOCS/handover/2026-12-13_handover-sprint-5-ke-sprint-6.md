# Handover Sprint 5 → Sprint 6 — HiBudget (untuk coder baru)

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code yang mengerjakan Sprint 1–5
**Untuk:** coder yang mengerjakan Sprint 6 (US-42 … US-46 — anggaran kas mingguan) dan sesudahnya.

Dokumen ini dapat dibaca berdiri sendiri. Handover lama di folder ini tetap sah sebagai riwayat;
yang paling berguna sebagai rujukan detail adalah `2026-12-12_handover-sprint-1-rev2.md`
(§4 hal yang perlu diketahui sebelum menyentuh kode, §9 jebakan).

---

## 0. Cara kerja baru (WAJIB, keputusan Gunanda 2026-12-13)

**Jangan membuat satu PR per cerita.** Satu sprint = satu branch = **satu PR** = satu kali merge.

1. Kerjakan semua cerita sprint di satu branch, **satu commit per cerita** (pesan diawali kode
   cerita, mis. `US-42 FR-15 ENT-20 …`). Cerita yang independen boleh dikerjakan paralel (mis.
   git worktree terpisah), tetapi digabung (cherry-pick/merge) ke satu branch lokal sebelum PR.
2. Perbaikan visual hasil perbandingan dengan mockup, berkas `DOCS/issues/` (pertanyaan PO), dan
   handover sprint berikutnya **ikut di PR yang sama**, masing-masing satu commit.
3. Jalankan seluruh gerbang lokal (§3) sebelum membuka PR; CI menjalankan semuanya ±10 menit.
4. Setelah CI hijau, PR digabung ke `main` dengan merge commit (persetujuan tetap Gunanda untuk
   sprint yang ditugaskan). PR memakai `gunandasrg-halotec` sebagai assignee; permintaan review
   ke akun itu gagal karena ia pemilik repo, cukup assignee.

## 1. Proyek dalam satu halaman

- **HiBudget** = aplikasi anggaran internal PT Halotec Indonesia: anggaran tahunan laba rugi
  (akrual), anggaran kas tahunan, anggaran kas mingguan per bulan, persetujuan berjenjang/paralel,
  realisasi dibaca dari Mekari Jurnal (hanya baca, lewat MCP), dasbor. Seluruh antarmuka, kode,
  komentar, pesan commit, dan dokumen dalam **Bahasa Indonesia**.
- **Docs-first.** `DOCS/CURRENT.md` menyebut dokumen yang berlaku: PRD v1.0
  (`DOCS/product/`), SRS v1.0 (`DOCS/specs/`), mockup v1.0 (`DOCS/design/mockup/index.html`,
  dibuka langsung di peramban; panel DEMO di atas mengganti peran/skenario), backlog v1.0
  (`DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md`, US-01…US-68, 9 sprint).
- **Aturan K-01 / AGENTS.md / DOCS/CLAUDE.md:** mockup adalah acuan utama; bila mockup dan
  PRD/SRS berbeda, ikuti mockup dan catat bedanya. Sesi kode **tidak pernah menyunting**
  PRD/SRS/mockup/backlog/`data/`; hanya **menambah** berkas di `DOCS/issues/` (temuan, pertanyaan
  PO — jangan memblokir, kerjakan dengan asumsi paling masuk akal dan catat) dan
  `DOCS/handover/`. Kode menyebut kode spesifikasi (`FR-`, `BR-`, `RUL-`, `ENT-`, `API-`, `ERR-`).
- HiBudget **tidak pernah menulis ke Jurnal** (BR-14, K-03); tidak ada rahasia di repo.
- **Stack:** monorepo pnpm; `apps/api` NestJS 11 + Fastify + Prisma 6 + PostgreSQL 17;
  `apps/web` React + Vite + TanStack Query + Tailwind (gaya disalin dari mockup);
  `packages/shared` (tipe, hak akses, format uang; dibangun CJS+ESM); uji Vitest, e2e dengan
  Testcontainers; CI GitHub Actions (`.github/workflows/ci.yml`: lint, format, tipe, uji, e2e,
  build citra Docker).

## 2. Status per sprint (semua di `main`)

| Sprint | Isi | PR |
| :-- | :-- | :-- |
| S1 | Fondasi: auth lokal, peran & cakupan, hak akses, audit, undangan, pengurai Jurnal (US-01…US-12, US-68) | #1–#14 |
| S2 | Tahun anggaran, COA, proyek & kategori, CAPEX, aturan waktu kas, dokumen tahunan, tab Pendapatan (US-13…US-20) | #15–#24 |
| S3 | Tab HPP/Beban/Lain, CAPEX, Laba Rugi, salin tahun lalu, mode presentasi, penyesuaian setelah berlaku (US-21…US-27) | #25–#33 |
| S4 | Alur persetujuan: ajukan/setujui/tolak/tutup/buka kembali tahunan & kas, Kotak Persetujuan, riwayat, notifikasi surel + lonceng (US-28…US-34, US-61, US-62) | #34–#44 |
| S5 | Anggaran kas tahunan (US-35…US-41) | #46–#50 |

Angka akhir S5: 437 uji satuan (84 shared + 168 API + 185 web), **327 uji e2e** (35 berkas),
semuanya hijau.

### Sprint 5 rinci

| PR | Cerita | Isi utama |
| :-- | :-- | :-- |
| #46 | US-35 | Migrasi `us_35_kas_tahunan` (ENT-17 `annual_cash_line`, ENT-18 `annual_cash_amount`, ENT-19 `planned_invoice`, ENT-33 `ap_open`); API-18 `GET /annual/:year/cash`, API-19 `PATCH …/cash/lines`; tab Kas Tahunan |
| #47 | US-36 | API-21 `POST …/cash/pull-aging` (piutang → B1), jadwal ≤ sisa piutang |
| #48 | US-37 | API-20 `POST/DELETE …/cash/planned-invoices`, B2 per kategori + selisih RUL-12 |
| #49 | US-38 | `POST/DELETE …/cash/lines` baris manual B3/D4, bunga bank B3 dari anggaran |
| #50 | US-40, US-39, US-41 + penutup | D2/D3 via Aturan Waktu Kas (RUL-05); `ap_open` dari umur hutang + kewajiban neraca → D1; memo piutang (RUL-11) & hutang + bawaan tahun lalu (BR-20); perbaikan visual; isu PO; handover ini |

## 3. Menjalankan lokal dan gerbang sebelum PR

```bash
pnpm install
cp .env.example .env              # isi JWT_SECRET acak ≥ 32 karakter
# di kontainer cloud Claude: dockerd tidak jalan otomatis → (nohup dockerd >/tmp/dockerd.log 2>&1 &)
pnpm db:up                        # PostgreSQL 17 lewat Docker
pnpm db:deploy && pnpm db:seed    # migrasi + peran/data acuan
pnpm seed:jurnal                  # data uji dari ekspor Jurnal nyata 30/11/2026 (COA, buku besar, ar_open, ap_open)
pnpm seed:dev                     # 7 pengguna contoh, sandi KataSandiPengembangan2026 (mis. amf@halotec.co.id, gaf@…, dir@…)
pnpm dev                          # API :3000/api/v1, web :5173
```

- Perintah Prisma langsung (`prisma migrate dev`, `generate`) dari `apps/api` butuh variabel
  `.env` akar: `set -a; . ../../.env; set +a` (abaikan peringatan baris `HiBudget: command not found`).
- Setelah mengubah `packages/shared`: `pnpm -F @hibudget/shared build` sebelum typecheck aplikasi.
- **Gerbang** (semua harus hijau):
  `pnpm lint && pnpm format:check && pnpm typecheck && pnpm -r test && pnpm -F @hibudget/api test:e2e && pnpm -F @hibudget/web build`.
  Seluruh e2e ±10 menit; saat bekerja cukup `cd apps/api && pnpm exec vitest run --config vitest.config.e2e.ts test/<berkas>`.
- Peragaan kas tahunan: setelah seed, GAF membuat tahun 2027 (layar Tahun Anggaran atau
  `POST /fiscal-years`), AMF menyalin realisasi 2026 (tombol Salin), lalu tab Kas Tahunan →
  "Tarik piutang & hutang dari Jurnal".
- Jangan `prisma migrate reset` pada basis data yang berisi data nyata.

## 4. Peta kode dan konvensi

```
packages/shared/src/  hak.ts (matriks SRS §6.2 sebagai KEMAMPUAN — satu-satunya tempat hak ditulis),
                      peran.ts, persetujuan.ts, anggaran-tahunan.ts, anggaran-kas.ts, waktu-kas.ts,
                      uang.ts (formatJutaRp, BULAN_*), proyek.ts (kategori pendapatan)
apps/api/src/         satu folder per domain: auth, akses (penjaga + dekorator), audit, pengguna,
                      undangan, notifikasi, tahun-anggaran, akun, proyek, aturan-kas, capex,
                      anggaran-tahunan (dokumen + transisi), baris-anggaran, laba-rugi,
                      anggaran-kas (dokumen kas bulanan + transisi), persetujuan (Kotak, riwayat),
                      kas-tahunan (Sprint 5), jurnal (pembaca ekspor)
apps/api/prisma/      schema.prisma, migrations/ (nama YYYYMMDDHHMMSS_us_xx_…), seed*.ts
apps/api/test/        e2e per cerita; pembantu bantu-e2e.ts (siapkanLingkungan, masukSebagai, minta)
apps/web/src/         api.ts (semua panggilan API + tipe), komponen/ (pustaka komponen mockup),
                      tataletak/ (menu, rute hash, sesi, lonceng), halaman/ (layar + uji),
                      halaman/uji-bantu.tsx (gambarLayar, profil, tiruan bawaan)
```

Konvensi yang dipakai konsisten:
- Titik akhir menyebut **kemampuan**: `@Butuh('isi_anggaran_kas_tahunan')`; keadaan dokumen
  lewat `@ButuhKeadaan({ dokumen: 'anggaran_tahunan', sumber: { dari: 'param', kunci: 'year' } })`
  (draf/berlaku boleh sunting; diajukan/ditutup → 409 ERR-03). Penjaga sudah global; jangan `@UseGuards`.
- Setiap perubahan menulis satu baris audit **dalam transaksi yang sama**
  (`this.audit.catat({...}, trx)`); perubahan pada dokumen berlaku diberi `tandaBerlaku(status)`.
- Validasi Zod (`createZodDto`), galat lewat `galat('ERR-xx', pesan)`; uang = string desimal
  rupiah penuh di API, ditampilkan **juta rupiah 1 desimal** di layar (SRS-U07, `sel.tsx`).
- Perhitungan sebagai **fungsi murni** atas `Prisma.Decimal` dengan uji satuan
  (contoh `laba-rugi/hitung.ts`, `kas-tahunan/hitung.ts`, `kas-tahunan/waktu-kas.ts`).
- "Dokumen yang dipakai" = versi berlaku, selain itu versi terbaru (`AnggaranTahunanService.dokumen`).
- Notifikasi transisi: panggil `beritahu(...)` setelah transaksi (`notifikasi/pemberitahu.ts`).

### Kas tahunan (Sprint 5) — `apps/api/src/kas-tahunan/`

- `kas-tahunan.service.ts` `baca` (API-18): bagian B1…D4 dari baris tersimpan + `turunan.ts`
  (baris hitung yang tidak disimpan: bunga B3 `bunga.ts`, D2/D3 `biaya.ts`) → `hitung.ts`
  (RUL-07…10) → memo `memo.ts` (RUL-11). `ubahJadwal` (API-19) memeriksa batas sisa B1/D1.
- `waktu-kas.ts`: RUL-05 murni (`geserKas`, `hitungBiayaKas`, `hutangAkhirTahun`) — **pakai ulang
  di US-43** dan tambah pemecahan per minggu menurut `timing` (RUL-04: `ini_w1…w4`, `ini_rata`,
  `nxt_*`, `nonkas`).
- `piutang.ts`, `hutang.ts`, `tarik-aging.ts` (API-21); `rencana-invoice*.ts` (API-20);
  `baris-manual*.ts` (baris B3/D4). Jurnal: `jurnal/pembaca-umur-hutang.ts`, `jurnal/kewajiban-neraca.ts`.
- Web: `halaman/anggaran-tahunan/TabKasTahunan.tsx` + `ModalRencanaInvoice.tsx`,
  `ModalBarisKas.tsx`, `kas/TombolTarikJurnal.tsx`, `kas/BawaanTahunLalu.tsx`.

## 5. Sprint 6 — anggaran kas mingguan (US-42 … US-46)

Backlog: US-42 dokumen kas per bulan + status + saldo awal dari bulan sebelumnya (RUL-15/16);
US-43 bangkitkan baris turunan dari kas tahunan (RUL-14; nilai tersalin, tidak berubah saat
tahunan disunting); US-44 pengisian per minggu + baris manual + penanda di luar anggaran
(RUL-17/18); US-45 penyuntingan setelah Disetujui + audit (K-20, K-21); US-46 ekspor lembar
PDF/XLSX dengan kolom tanda tangan (P2). Peragaan: kas Januari dibangkitkan dari kas tahunan,
disetujui paralel, ditutup, diekspor. Mockup: `P.kas` (sekitar baris 680 di `index.html`) dan
fungsi `kasTotals`, `distribute`.

Yang sudah tersedia:
- Tabel ENT-20 `monthly_cash_budget` (status, kolom persetujuan, `opening_balance`) dan transisi
  API-25 ajukan/setujui/tolak/tutup/buka kembali (paralel GAF + Direktur) dari Sprint 4,
  ringkasan `GET /cash/:year/:month` (`apps/api/src/anggaran-kas/`). **Belum ada** pembuat
  dokumen kas, tabel ENT-21 `monthly_cash_line` / ENT-22 `monthly_cash_amount`, maupun layar
  `Anggaran Kas Mingguan` (menu masih penanda "belum dibangun").
- Sumber pembangkitan (RUL-14) dari kas tahunan bulan m: baris B1 (`ar_open`) dan B2 (rencana
  invoice) yang terjadwal di bulan itu, D2 per aturan (+ minggu menurut `timing`), D1, D3, D4.
  Saldo awal Januari = `fiscal_year.opening_cash`; bulan berikutnya = saldo akhir minggu 4.
- Pola penyuntingan menurut keadaan dokumen kas: `draf` dan `disetujui` boleh, `diajukan` dan
  `ditutup` tidak (mockup `kasEditable`).

Usulan pemetaan: US-42 (skema ENT-21/22 + pembuatan dokumen + saldo berantai) lebih dulu; lalu
US-43 ‖ US-44 ‖ US-45 paralel; US-46 terakhir. Ingat §0: satu PR untuk seluruh sprint.

## 6. Pertanyaan PO yang terbuka

Tidak ada yang memblokir; semua dikerjakan dengan asumsi yang tertulis di berkasnya.
- `DOCS/issues/2026-12-13_pertanyaan-po-sprint-5.md` — terpenting untuk Sprint 6: **butir 1
  hitung ganda Januari** (D2 dari akrual Desember tahun lalu vs D1 dari `ap_open`), memengaruhi
  pembangkitan Januari US-43. Juga piutang awal memo (mockup vs SRS), akun neraca D1, titik akhir
  tanpa nomor API.
- `2026-12-13_pertanyaan-po-sprint-4.md` (lonceng di luar mockup, pemilih tahun setelah
  ditutup, pg-boss belum terpasang, pengingat FR-28 belum dijadwalkan, kode galat 400 vs 422).
- `2026-12-13_pertanyaan-po-sprint-3.md`, berkas `2026-12-12_*` (hak tahun, nilai proyek, CAPEX
  ubah/hapus, pilihan waktu kas, tambah proyek butuh akun, temuan ekspor Jurnal, dll.).
- Perbandingan visual: `2026-12-12_perbandingan-visual-mockup-sprint-1.md`, `…-sprint-2.md`,
  `…-sprint-4.md`, `…-sprint-5.md` (tangkapan layar di berkas proyek `sprint4-visual/`,
  `sprint5-visual/`).

## 7. Yang belum selesai / sengaja ditunda

- Integrasi Jurnal lewat MCP (US-47 dst.) belum ada; data realisasi hanya dari `pnpm seed:jurnal`
  (CSV di `DOCS/data/`). Ekspor umur piutang/hutang hanya per pelanggan/pemasok.
- pg-boss belum dipasang: surel dikirim langsung setelah transaksi; pengingat > 2 hari kerja
  (FR-28, US-63) belum dijadwalkan.
- Revisi versi dokumen tahunan (versi 2 dst.) belum punya alur; kode memakai "versi berlaku,
  selain itu terbaru".
- Dasbor (US-53) masih penanda; hanya pesan persetujuan dasbor (US-33) yang ada.

## 8. Deploy produksi

- Tujuan: `https://hibudget.halotec.my.id`. **PR #45** (belum digabung saat dokumen ini ditulis)
  menambah `infra/docker/compose.prod.yml` (API + web + PostgreSQL 17 dalam kontainer) dan alur
  kerja manual GitHub Actions **"Deploy produksi"** (rsync ke server, build di server, migrasi +
  seed, alihkan edge, cek `/api/v1/health`).
- Rahasia ada di *repository secrets* GitHub (nama saja: `DB_HOST`, `DB_NAME`, `DB_USER`,
  `DB_PASSWORD`, `JWT_SECRET`, `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`;
  `SMTP_*` opsional). Jangan menulis nilai rahasia di repo atau dokumen.
- **Jangan menjalankan deploy kecuali Gunanda memintanya.** Kontainer cloud Claude tidak dapat
  SSH ke server.

## 9. Jebakan yang sering ditemui

- `pnpm format:check` ikut menggagalkan CI — jalankan `pnpm exec prettier --write <berkas>`.
- `tsc` API tidak memeriksa `apps/api/test/`; e2e yang rusak tipenya baru ketahuan saat jalan.
- `audit_log` tidak dapat diubah/dihapus (pemicu DB); di uji, saring per `entityId`. Kolom
  waktunya bernama `at`.
- Prisma: indeks unik parsial pada `annual_budget`/`annual_budget_line` ada di SQL migrasi, tidak
  di `schema.prisma` — periksa keluaran `migrate dev --create-only` agar tidak menghapusnya.
  Beri nama folder migrasi dengan stempel waktu setelah migrasi terakhir.
- Uji web: `gambarLayar` di `uji-bantu.tsx` menirukan panggilan bawaan; layar baru biasanya perlu
  tiruan bawaan juga di sana. Layar yang baru jadi mematahkan uji lama yang mencari penanda
  "belum dibangun".
- Setelah kontainer dimulai ulang, `dockerd` harus dijalankan lagi sebelum e2e.
