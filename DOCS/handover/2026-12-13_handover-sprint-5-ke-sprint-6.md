# Handover penutupan Sprint 5 → Sprint 6 — HiBudget

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code (Sprint 5, anggaran kas tahunan)
**Untuk:** sesi yang menjalankan Sprint 6 (US-42 … US-46 — anggaran kas mingguan)
**Melengkapi:** `2026-12-12_handover-sprint-1-rev2.md` (peta kode, aturan, jebakan) dan
`2026-12-13_handover-sprint-4-ke-sprint-5.md`.

---

## 1. Keadaan `main`

**Sprint 5 selesai dan seluruhnya ada di `main`.** US-35…US-38 satu cerita satu PR; atas
permintaan Gunanda, sisa cerita (US-40, US-39, US-41) dan penutup sprint digabung dalam satu PR
(#50) dengan satu commit per cerita, agar hanya satu kali menunggu CI.

| PR | Cerita | Isi utama |
| :-- | :-- | :-- |
| #46 | US-35 | Migrasi `us_35_kas_tahunan` (ENT-17 `annual_cash_line`, ENT-18 `annual_cash_amount`, ENT-19 `planned_invoice`, ENT-33 `ap_open`); API-18 `GET /annual/:year/cash`, API-19 `PATCH …/cash/lines`; tab Kas Tahunan |
| #47 | US-36 | API-21 `POST …/cash/pull-aging` (piutang → B1), batas jadwal ≤ sisa piutang |
| #48 | US-37 | API-20 `POST/DELETE …/cash/planned-invoices`, B2 per kategori + RUL-12 |
| #49 | US-38 | `POST/DELETE …/cash/lines` baris manual B3/D4, bunga bank B3 dari anggaran |
| #50 | US-40 | D2 per Aturan Waktu Kas (RUL-05/06), D3 CAPEX menurut aturan `is_capex` |
| #50 | US-39 | `ap_open` dari umur hutang + kewajiban neraca (seed Jurnal), API-21 juga menarik hutang → D1 |
| #50 | US-41 | Memo piutang (RUL-11) & hutang akhir tahun, bawaan tahun lalu (BR-20) |
| #50 | — | Perbaikan visual, pertanyaan PO, perbandingan visual, handover ini |

Angka: 437 uji satuan (84 shared + 168 API + 185 web), **327 uji e2e** (35 berkas). Seluruhnya hijau.

### Pemetaan ketergantungan yang dipakai

- Gelombang 1: **US-35** sendiri — skema seluruh sprint dibuat sekaligus agar cerita lain tidak
  menyentuh `schema.prisma`.
- Gelombang 2 (paralel): **US-36** (B1) ‖ **US-37** (B2) ‖ **US-38** (B3/D4) ‖ **US-40** (D2/D3).
- Gelombang 3 (paralel): **US-39** (D1, memperluas API-21 milik US-36) ‖ **US-41** (memo, butuh
  B1/B2 dan `hutangAkhirTahun` US-40).
- Paralel lewat subagent di git worktree manual; hasilnya di-cherry-pick berurutan menjadi satu
  rantai linear, lalu tiap commit didorong ke branch sesi dan digabung satu PR per cerita (sisa gelombang 3 dalam
  satu PR).

## 2. Peragaan akhir Sprint 5 (backlog)

"Saldo kas 12 bulan, rencana invoice, memo bawaan ke 2028": dijalankan di aplikasi lokal dengan
data Jurnal 30/11/2026 (6 pelanggan piutang, 7 akun kewajiban neraca), salin realisasi 2026 ke
2027, rencana invoice, D4 manual. Tangkapan layar di berkas proyek `sprint5-visual/`.

## 3. Pertanyaan PO yang terbuka

Baru: `issues/2026-12-13_pertanyaan-po-sprint-5.md` (17 butir; terpenting: hitung ganda Januari
D2 vs D1, piutang awal mockup vs SRS, akun neraca D1, titik akhir tanpa nomor API) dan
`issues/2026-12-13_perbandingan-visual-mockup-sprint-5.md`. Dari Sprint 2–4 masih terbuka.

## 4. Peta kode baru (Sprint 5) — `apps/api/src/kas-tahunan/`

- `hitung.ts` RUL-07…RUL-10 (saldo berantai), `tipe.ts` bentuk API-18.
- `kas-tahunan.service.ts` `baca` (API-18) menyusun bagian B1…D4 dari baris tersimpan +
  `turunan.ts` (baris hitung: bunga B3 `bunga.ts`, D2/D3 `biaya.ts`), lalu memo (`memo.ts`);
  `ubahJadwal` (API-19) memeriksa batas sisa lewat `periksaSisaRujukan`.
- `waktu-kas.ts` RUL-05 murni (`geserKas`, `hitungBiayaKas`, `hutangAkhirTahun`) — **dipakai
  ulang US-43** untuk pembangkitan kas mingguan (perlu ditambah pemecahan per minggu RUL-04).
- `piutang.ts`, `hutang.ts`, `tarik-aging.ts` (API-21), `rencana-invoice*.ts` (API-20),
  `baris-manual*.ts` (baris B3/D4).
- Jurnal: `jurnal/pembaca-umur-hutang.ts`, `jurnal/kewajiban-neraca.ts`; `seed-jurnal.ts` kini
  mengisi `ap_open`.
- Web: `anggaran-tahunan/TabKasTahunan.tsx` (+ `ModalRencanaInvoice.tsx`, `ModalBarisKas.tsx`,
  `kas/TombolTarikJurnal.tsx`, `kas/BawaanTahunLalu.tsx`); `uji-bantu.tsx` `kasTahunanKosong`.

## 5. Catatan untuk Sprint 6 dan sesudahnya

- **US-42/US-43**: RUL-14 membangkitkan baris kas bulan `m` dari kas tahunan bulan `m`:
  penerimaan dari baris B1 (`ar_open`) dan B2 (rencana invoice) yang terjadwal di bulan itu,
  pengeluaran dari D2 (pakai `waktu-kas.ts` + minggu menurut `timing`), D1, D3, D4. Saldo awal
  Januari = `fiscal_year.opening_cash`. Tabel `monthly_cash_budget` dan transisinya sudah ada
  (Sprint 4); baris ENT-21/ENT-22 belum dibuat.
- Penyuntingan kas tahunan mengikuti keadaan dokumen tahunan (`KEADAAN_SUNTING_KAS`); bila
  titik akhir baru ditambah, uji juga 409 saat diajukan/ditutup.
- Keputusan PO butir 1 (hitung ganda Januari) memengaruhi pembangkitan Januari US-43.

## 6. Catatan lingkungan

Sama dengan handover sebelumnya: `dockerd` di latar bila `docker ps` gagal (setelah sesi
dimulai ulang daemon perlu dijalankan lagi); Prisma butuh `.env` akar. Tanpa kode baru di
`.env.example`. Untuk peragaan: `db:seed` → `seed:jurnal` → `seed:dev`, lalu buat tahun 2027
lewat API (GAF) dan tarik piutang/hutang dari tab Kas Tahunan.
