# Handover Sprint 9 (penutup) — HiBudget (untuk coder baru / UAT)

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code yang mengerjakan Sprint 9
**Untuk:** coder berikutnya dan tim UAT/siap-R1. Sprint 9 adalah sprint terakhir pada rencana backlog v1.0
(US-01…US-68 seluruhnya telah dikerjakan).

Melengkapi `2026-12-13_handover-sprint-8-ke-sprint-9.md` dan handover sebelumnya, yang tetap berlaku untuk cara
kerja (satu sprint = satu branch = satu PR = satu merge), gambaran proyek, cara menjalankan lokal dan gerbang,
peta kode, dan jebakan.

## 1. Status

| Sprint | Isi |
| :-- | :-- |
| S1–S8 | Lihat handover sebelumnya |
| S9 | **[R2]** impor luring dan Excel (US-64…US-67), satu PR |

### Sprint 9 rinci

| Cerita | Isi utama |
| :-- | :-- |
| US-64 | `POST /imports/ledger` (API-34): unggah CSV (JSON `{namaBerkas, isi}`), berkas disimpan di `csv_import` (ENT-26, migrasi `us_64_impor_csv`); **pemetaan kolom** (`impor/pemetaan.ts`: tebak dari kepala kolom, kolom akun gabungan atau kode+nama terpisah, format tanggal `dd/mm/yyyy`·`dd-mm-yyyy`·`yyyy-mm-dd`, angka titik/koma, pemisah `,` `;` tab); **profil pemetaan tersimpan** (`csv_import_profile`, dipakai otomatis bila kepala kolom cocok) |
| US-65 | `impor/validasi.ts` (murni): debit = kredit (total dan per transaksi), periode (terdeteksi/dipilih, satu tahun), akun tidak dikenal, baris identik, baris tak terbaca, gerbang RUL-25 → bulan akrual/kas yang akan ditimpa; galat memblokir, peringatan tidak. `PATCH /imports/:id` mengubah pemetaan/periode dan memvalidasi ulang |
| US-66 | `POST /imports/:id/apply` (API-35) → `JurnalGatewayBerkas` + `SalinanRealisasiService.tarik(…, {sumber:'csv', tahun, dariBulan, sampaiBulan, tanpaUmur})`: ganti-isi periode dalam satu transaksi, `source='csv'`, `sync_run` bersumber `csv`, audit; anggaran tidak tersentuh (BR-27, BR-28). Penanda sumber FR-36b: `GET /sync/source`, chip bilah atas, catatan pada layar laporan/Dasbor (`PenandaSumberData`) |
| US-67 | Excel anggaran tahunan (FR-13): `GET /annual/:year/lines/export`, `POST /annual/:year/lines/import` (`{isi: base64, terapkan}`; pratinjau lalu terapkan, semua-atau-tidak-sama-sekali lewat `BarisAnggaranService.ubah`, audit `anggaran_tahunan.impor_excel`); tombol **Impor Excel** dan **Ekspor Excel** pada kepala Anggaran Tahunan |
| penutup | Perbandingan visual (`sprint9-visual/` di berkas proyek), `DOCS/issues/…-perbandingan-visual-mockup-sprint-9.md`, `…-pertanyaan-po-sprint-9.md`, handover ini |

Catatan cara kerja: US-64/65/66 saling bergantung erat (satu alur unggah → validasi → terapkan, satu modal), sehingga
dikomit **bersama** dalam satu commit berawalan ketiga kode cerita; US-67 independen dan punya commit sendiri.

## 2. Peta kode Sprint 9

```
apps/api/src/impor/        pemetaan.ts (tebak/periksa pemetaan), validasi.ts (murni), gateway-berkas.ts
                           (JurnalGateway dari CSV), impor.service.ts/.controller.ts/.module.ts
apps/api/src/jurnal/pengurai-buku-besar.ts   kini punya PemetaanKolom, bacaCsvMentah, uraiBarisDenganPemetaan,
                           agregasiBukuBesar (uraiBukuBesar tetap sebagai pembungkus ekspor baku)
apps/api/src/realisasi/salinan.service.ts    tarik(…, opsi: OpsiTarik) — sumber, tahun, rentang bulan, tanpaUmur
apps/api/src/baris-anggaran/excel.ts, excel.service.ts   format dan pemeriksaan Excel anggaran tahunan
apps/web/src/halaman/sinkronisasi/ModalImporCsv.tsx
apps/web/src/halaman/anggaran-tahunan/TombolExcel.tsx
apps/web/src/komponen/PenandaSumber.tsx
```

- Alur impor di API: `unggah` (status `pratinjau`) → `ubah` berulang → `terapkan` (status `diterapkan`, `sync_run`
  baru bersumber `csv`). Impor `pratinjau` tidak menyentuh `real_*`.
- Impor hanya menulis bulan yang lolos gerbang; bulan yang tertahan disebut di pratinjau. Aging piutang/hutang tidak
  disentuh (BR-29).
- Batas badan permintaan Fastify 32 MB (`BATAS_BADAN_PERMINTAAN`); aplikasi dan `bantu-e2e.ts` memakainya.
- Berkas nyata `DOCS/data/jurnal_general_ledger_…csv` diuji ujung ke ujung (`test/impor-csv.e2e-spec.ts`, rekonsiliasi
  terhadap `uraiBukuBesar`): 10.435 baris, debit = kredit, 15 baris identik (peringatan).

## 3. Pertanyaan PO yang terbuka

Tidak ada yang memblokir. Terpenting: `DOCS/issues/2026-12-13_pertanyaan-po-sprint-9.md` (baris identik hanya
peringatan, akun baru ditambahkan otomatis, periode ditimpa utuh, aturan CAPEX dari buku besar, rekonsiliasi neraca
saldo belum ada, cakupan Excel hanya empat tab isian). Perbandingan visual:
`2026-12-13_perbandingan-visual-mockup-sprint-9.md`. Berkas Sprint 8 dan sebelumnya masih berlaku.

## 4. Yang belum selesai / sengaja ditunda

- MCP Jurnal sungguhan (`JurnalGatewayMcp`); realisasi per baris kas mingguan menunggu data kas keluar per tanggal.
- Kolom realisasi pada Anggaran Kas Mingguan (FR-23b); pemilih tahun pada Dasbor/laporan.
- Rekonsiliasi buku besar terhadap neraca saldo saat impor (SRS-I08 butir terakhir).
- Excel untuk CAPEX dan Kas Tahunan; impor Excel tidak membuat akun baru di COA.
- Hari libur nasional untuk hari kerja pengingat; WhatsApp (FR-28) tetap R2 lanjutan.
- Deploy produksi: **tidak dijalankan oleh sesi ini**. Sprint 8 dideploy oleh thread terpisah; Sprint 9 menambah migrasi
  `20261213100000_us_64_impor_csv` (tabel `csv_import`, `csv_import_profile`, tipe `status_impor`) yang akan berjalan
  lewat `db:deploy` pada deploy berikutnya.

## 5. Siap R1 / UAT — urutan peragaan

1. Sebagai GAF Manajer/AMF/Admin buka **Sinkronisasi Jurnal** → **Impor CSV buku besar** → pilih berkas ekspor Jurnal;
   periksa pemetaan, pratinjau, lalu **Terapkan impor**. Lencana atas berubah menjadi "Jurnal: impor CSV …" dan layar
   laporan menandai sumber.
2. Impor ulang periode yang sama: angka tidak berlipat (BR-28).
3. Anggaran Tahunan (Draf/Berlaku) → **Ekspor Excel**, ubah beberapa sel, **Impor Excel** → pratinjau → terapkan;
   Log Audit mencatat "Impor Excel — …".

## 6. Jebakan baru

- Menguji impor di basis data pengembangan membutuhkan tahun anggaran Berlaku dan kas bulanan Disetujui/Ditutup untuk
  tahun berkas; tanpa itu pratinjau menjelaskan sebabnya (gerbang tertutup / kas tertahan).
- `JURNAL_SUMBER=mcp` membuat MCP "tidak tersedia" (mode cadangan terlihat); bawaan pengembangan `tiruan`, yang akan
  menimpa realisasi CSV pada sinkron berikutnya untuk bulan yang sama.
- `SalinanRealisasiService.tarik` kini menerima opsi; panggilan lama tanpa opsi berperilaku sama.
- Uji web yang merender `App` memakai `gambarLayar` yang sudah menirukan `ambilSumberData`; uji yang merender layar
  Sinkronisasi harus menirukan `ambilRiwayatImpor` dan `ambilSumberData` (lihat `sinkronisasi.test.tsx`).
