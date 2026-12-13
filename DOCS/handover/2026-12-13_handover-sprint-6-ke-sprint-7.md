# Handover Sprint 6 → Sprint 7 — HiBudget (untuk coder baru)

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code yang mengerjakan Sprint 6
**Untuk:** coder yang mengerjakan Sprint 7 (US-47 … US-52 — realisasi dari Jurnal) dan sesudahnya.

Dokumen ini melengkapi `2026-12-13_handover-sprint-5-ke-sprint-6.md`, yang tetap berlaku untuk
cara kerja (§0: satu sprint = satu branch = satu PR = satu merge), gambaran proyek (§1), cara
menjalankan lokal dan gerbang (§3), peta kode dan konvensi (§4), dan jebakan (§9). Baca keduanya.

## 1. Status per sprint (semua di `main` setelah PR Sprint 6 digabung)

| Sprint | Isi |
| :-- | :-- |
| S1–S5 | Lihat handover Sprint 5 → 6 §2 |
| S6 | Anggaran kas mingguan (US-42…US-46), satu PR |

Angka akhir S6: **85 uji shared + 181 API + 199 web = 465 uji satuan**, uji e2e 361 (40
berkas), semuanya hijau; lint, format, tipe, dan build web hijau.

### Sprint 6 rinci (satu commit per cerita)

| Cerita | Isi utama |
| :-- | :-- |
| US-42 | Migrasi `us_42_baris_kas_bulanan` (ENT-21 `monthly_cash_line` + kolom tambahan `derived_total`, ENT-22 `monthly_cash_amount`); API-22 `GET /cash/:year/:month` diperluas (baris, nilai per minggu, saldo berantai RUL-15/16); `POST /cash/:year/:month` membuat dokumen draf; layar `HalamanAnggaranKas` (12 tab bulan, tabel A–E, transisi status); hak baru `isi_anggaran_kas` (AMF) |
| US-43 | API-23 `POST /cash/:year/:month/generate` (`bangkit.ts` murni + `bangkit.service.ts`): baris turunan dari kas tahunan menurut RUL-14, nilai disalin; hanya draf; baris manual buatan pengguna dipertahankan |
| US-44 | API-24 `PATCH/POST/DELETE /cash/:year/:month/lines`: sel per minggu, baris manual, penanda "di luar anggaran" (RUL-17/18) |
| US-46 | API-26 `GET /cash/:year/:month/export?format=pdf\|xlsx` (`ekspor*.ts`, pdfkit + exceljs), kolom tanda tangan GAF Manajer; tombol Ekspor PDF/Excel |
| US-45 | Uji penyuntingan setelah Disetujui (status tetap, tanpa persetujuan ulang), penanda audit "penyesuaian setelah Disetujui (K-21)", kunci saat diajukan/ditutup |
| penutup | `DOCS/issues/…-perbandingan-visual-mockup-sprint-6.md`, `…-pertanyaan-po-sprint-6.md`, handover ini |

## 2. Peta kode Sprint 6

```
apps/api/src/anggaran-kas/
  hitung.ts            RUL-15/16 murni (hitungSaldoBulan, jumlahPerMinggu)
  baris-kas.ts         DTO baris, rantai saldo antarbulan (rantaiSaldo)
  anggaran-kas.service.ts  ringkas (API-22 lama), rinci (API-22 penuh), buat, saldoAwal, segarkanSaldoAwal
  bangkit.ts / bangkit.service.ts   API-23 (bagiKeMinggu RUL-04, mingguDariTanggal RUL-13)
  baris.service.ts     API-24 (ubah, tambah, hapus) + tandaDisetujuiKas
  ekspor.ts / ekspor-xlsx.ts / ekspor-pdf.ts   API-26
  transisi.service.ts  API-25 (Sprint 4, tidak berubah)
apps/web/src/halaman/HalamanAnggaranKas.tsx  layar; anggaran-kas/TombolTransisiKas.tsx, ModalBarisKasBulanan.tsx
```

- Saldo awal bulan **dihitung saat dibaca** (`rantaiSaldo`): Januari = `fiscal_year.opening_cash`;
  bulan berikutnya = saldo akhir minggu 4 bulan sebelumnya bila dokumennya ada, selain itu saldo
  akhir kas tahunan bulan itu. Kolom `opening_balance` disegarkan setelah tiap perubahan
  (`segarkanSaldoAwal`) tetapi bukan sumber kebenaran.
- Nilai uang di API = string rupiah penuh; layar juta rupiah 1 desimal (`SelIsian` dipakai ulang).
- Tautan Kotak Persetujuan membuka layar lewat `#/kas?bulan=N`.

## 3. Pertanyaan PO yang terbuka

Tidak ada yang memblokir. Terpenting: `DOCS/issues/2026-12-13_pertanyaan-po-sprint-6.md` (hitung
ganda Januari, pembangkitan ulang menimpa sel yang disunting, saldo awal tanpa dokumen bulan
sebelumnya, pemetaan minggu per sumber baris, kolom `derived_total`, hak `isi_anggaran_kas`).
Berkas Sprint 5 dan sebelumnya masih berlaku (daftar di handover Sprint 5 → 6 §6).
Perbandingan visual: `2026-12-13_perbandingan-visual-mockup-sprint-6.md` (tangkapan layar
`sprint6-visual/` di berkas proyek).

## 4. Sprint 7 — realisasi dari Jurnal (US-47 … US-52)

Backlog: US-47 `JurnalGateway` + tiruan; US-48 pekerjaan sinkron pg-boss (harian 06:00 + manual)
+ `sync_run`; US-49 salinan realisasi `real_*` (penerimaan menyimpan nomor invoice, RUL-27);
US-50 gerbang realisasi (RUL-25: hanya tahun berlaku/ditutup dan bulan kas disetujui/ditutup);
US-51 layar Sinkronisasi Jurnal; US-52 pemetaan produk → proyek.

Yang sudah tersedia: tabel `sync_run`, `real_account_month`, `real_invoice`, `real_payment`,
`real_bank_balance`, `ar_open`, `ap_open` (migrasi Sprint 1/5) dan pengurai berkas ekspor
(`apps/api/src/jurnal/`), dipakai `pnpm seed:jurnal`. Belum ada: `JurnalGateway`, pg-boss,
layar `sync`, dan penerapan gerbang RUL-25. Layar kas mingguan sudah menyiapkan teks "realisasi
belum ditarik" menurut status dokumen (FR-23b); Sprint 7 tinggal menambah kolom realisasi.

## 5. Yang belum selesai / sengaja ditunda

- Realisasi per minggu pada kas mingguan dan Laporan Kas Mingguan (Sprint 7–8).
- pg-boss belum dipasang; pengingat FR-28 belum dijadwalkan.
- Dasbor (US-53) masih penanda.
- Ekspor PDF sederhana (tanpa logo, tanpa nama penanda tangan).
- Deploy produksi: lihat handover Sprint 5 → 6 §8; jangan menjalankan deploy kecuali diminta.

## 6. Jebakan baru

- `docker` harus jalan sebelum e2e; `pnpm db:deploy` perlu variabel `.env` diekspor
  (`set -a; . ./.env; set +a`) — peringatan baris `HiBudget: command not found` dapat diabaikan.
- Uji web layar kas menirukan `ambilAnggaranKas`; `gambarLayar` tidak menirukannya bawaan.
- `pdfkit` memakai fon bawaan (Helvetica); tidak perlu berkas fon di citra Docker.
- Saat menulis e2e unduhan, pakai `.buffer(true).parse(...)` pada supertest (lihat
  `kas-mingguan-ekspor.e2e-spec.ts`).
