# Handover Sprint 8 → Sprint 9 — HiBudget (untuk coder baru)

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code yang mengerjakan Sprint 8
**Untuk:** coder yang mengerjakan Sprint 9 (US-64 … US-67, **[R2]** impor CSV buku besar dan Excel) dan siap-R1/UAT.

Dokumen ini melengkapi `2026-12-13_handover-sprint-7-ke-sprint-8.md`, `…-sprint-6-ke-sprint-7.md`
dan `…-sprint-5-ke-sprint-6.md`, yang tetap berlaku untuk cara kerja (satu sprint = satu branch = satu PR
= satu merge), gambaran proyek, cara menjalankan lokal dan gerbang, peta kode, dan jebakan.

## 1. Status per sprint

| Sprint | Isi |
| :-- | :-- |
| S1–S7 | Lihat handover sebelumnya |
| S8 | Dasbor dan laporan (US-53…US-60) dan pengingat (US-63), satu PR |

### Sprint 8 rinci (satu commit per cerita)

| Cerita | Isi utama |
| :-- | :-- |
| US-56 | `packages/shared/src/serapan.ts`: `hitungSerapan`, `warnaSerapan`, `serapanRendah` (K-23, RUL-22) dan periode `PERIODE`/`bulanPeriode`/`bagiPeriode` (RUL-26); komponen web `Serapan`; `DataLaporanService` (anggaran + realisasi akrual per akun per bulan dengan gerbang RUL-25) |
| US-58 (omzet) | `laporan/omzet.ts` `pecahOmzet` (RUL-27) + `DataLaporanService.omzet` |
| (hak) | Kemampuan `lihat_laporan` (Dir, GAF, AMF, AMA) |
| US-57 | API-28 `GET /reports/budget-vs-actual`, `HalamanAnggaranVsRealisasi` (kelompok dapat dibuka, filter bulan, mode presentasi) |
| US-58 | API-29 `GET /reports/revenue`, `HalamanPendapatan` (kategori, omzet dua komponen, rincian per proyek) |
| US-59 | API-30 `GET /reports/cash-weekly`, `HalamanLaporanKasMingguan` |
| US-63 | `pengingat/`: pg-boss antrean `pengingat-persetujuan` (`0 7 * * 1-5` Asia/Jakarta), `PengingatPersetujuanService.jalankan(sekarang)`, tanpa duplikat per masa tunggu |
| US-53/54/55 | API-27 `GET /dashboard?year=&period=` (`laporan/dasbor*.ts`), `HalamanDasbor` (+ `halaman/dasbor/`): Pendapatan, Biaya & laba, Kas & CAPEX, Status dokumen, pesan menurut peran |
| US-60 | API-31 `GET /reports/{budget-vs-actual,revenue,cash-weekly}/export?format=xlsx|pdf` (`laporan/ekspor/`), tombol `TombolEksporLaporan` |
| penutup | Perbaikan visual, `DOCS/issues/…-perbandingan-visual-mockup-sprint-8.md`, `…-pertanyaan-po-sprint-8.md`, handover ini |

## 2. Peta kode Sprint 8

```
apps/api/src/laporan/   data-laporan.service.ts (anggaran/realisasi per akun-bulan, gerbang, omzet), omzet.ts,
                        dasbor.service.ts/.controller.ts, avr/, pendapatan/, kas-mingguan*, ekspor/
apps/api/src/pengingat/ hari-kerja.ts, pengingat service/penjadwal/module
packages/shared/src/serapan.ts
apps/web/src/halaman/   HalamanDasbor.tsx + dasbor/, HalamanAnggaranVsRealisasi.tsx, HalamanPendapatan.tsx +
                        pendapatan/, HalamanLaporanKasMingguan.tsx, TombolEksporLaporan.tsx
apps/web/src/komponen/Serapan.tsx
```

- Semua layar laporan memakai `lihat_laporan`; Dasbor memakai `lihat_anggaran`.
- Bulan "terealisasi" = gerbang akrual terbuka **dan** ada data bulan itu; kas/omzet/saldo bank tambahan dikunci gerbang kas (BR-22). Realisasi yang tak tersedia berupa `null` di API dan "—" di layar, tidak pernah 0.
- Nilai uang di API = string rupiah penuh; layar juta rupiah 1 desimal; XLSX angka rupiah penuh.

## 3. Pertanyaan PO yang terbuka

Tidak ada yang memblokir. Terpenting: `DOCS/issues/2026-12-13_pertanyaan-po-sprint-8.md`
(realisasi per baris/minggu kas mingguan tidak tersedia dari `real_*`, hak lihat Dasbor bagi Staff,
dua gerbang pada Dasbor, pengulangan pengingat dan hari libur). Perbandingan visual:
`2026-12-13_perbandingan-visual-mockup-sprint-8.md` (tangkapan layar `sprint8-visual/`).

## 4. Sprint 9 — [R2] luring dan Excel (US-64 … US-67)

Impor CSV buku besar (unggah + pemetaan kolom, validasi/pratinjau, terapkan impor yang mengganti periode,
penandaan sumber `csv_import`) dan impor/ekspor Excel anggaran tahunan (FR-13). `SumberData` dan kolom
`source` pada tabel `real_*` sudah ada; layar Sinkronisasi memuat kartu langkah impor dengan tombol
nonaktif "R2 — ditunda". Pengurai berkas ekspor Jurnal: `apps/api/src/jurnal/`.

## 5. Yang belum selesai / sengaja ditunda

- MCP Jurnal sungguhan (`JurnalGatewayMcp`); realisasi per baris kas mingguan menunggu data kas keluar per tanggal.
- Kolom realisasi pada Anggaran Kas Mingguan (FR-23b); pemilih tahun pada Dasbor/laporan.
- Chip "Jurnal: sinkron …" bilah atas belum memakai `GET /sync/status`.
- Hari libur nasional untuk hitung hari kerja pengingat.
- Deploy produksi: jangan menjalankan kecuali diminta (lihat handover Sprint 5 → 6 §8).

## 6. Jebakan baru

- e2e `kesehatan` butuh `JWT_SECRET` (≥ 32 karakter) di lingkungan bila tidak ada `.env`; CI mengaturnya.
- Menggabungkan cabang paralel: `apps/web/src/api.ts`, `TataLetak.tsx`, `laporan.module.ts` dan `app.module.ts` adalah titik konflik tambahan; hasil gabungan harus lolos `pnpm typecheck`.
- Uji web yang merender layar baru perlu menirukan `ambilDasbor`/`ambilLaporan*` (lihat `uji-bantu.tsx`).
