# Handover Sprint 13 — HiBudget (istilah penjualan, angka utuh, PPN, potret 31 Desember)

**Tanggal:** 2026-12-17 · **Cabang:** `feat/sprint-13-istilah-ppn` · satu PR, satu merge · acuan: `planning/Sprint_13_Backlog_HiBudget.md`, K-50 … K-54.

## Isi

| Cerita | Isi utama |
| :-- | :-- |
| US-79 | Istilah Target Penjualan / Penjualan / Penerimaan Kas di semua layar, ekspor, pesan server. Uji penjaga `apps/web/src/istilah-penjualan.test.ts` (TypeScript compiler API memindai string dan teks JSX) gagal bila "omzet" atau "Anggaran Pendapatan" muncul; kode acuan tak tampil (K-42). Lembar Excel lama "Pendapatan" tetap terbaca (`NAMA_LEMBAR_LAMA`, penanda `legacy-istilah-ok`). |
| US-80 | `packages/shared/src/uang.ts`: `formatUang` (BigInt-akurat, titik ribuan, sen hanya bila ≠ 0), `formatRupiah`, `isianRupiah`, `rupiahDariIsian`; `formatJuta*` dan `isianJuta` dihapus. Grafik, PDF (font menyesuaikan lebar angka), Excel, isian ikut. |
| US-81 | Migrasi `20261217100000_us_81_ppn_invoice` (`real_invoice.tax_amount`, bawaan 0, `down.sql`). Sumber PPN: MCP `tax_amount` (dibagi berbobot ke baris, `pemeta-mekari.ts`) dan CSV akun `2-12100` (`pengurai-buku-besar.ts`, peringatan `ppn_tak_terpisah`). Serapan/varians/laba dari DPP: `laporan/pendapatan/hitung.ts`, `dasbor-hitung.ts`, `avr/avr.service.ts` (memo PPN), `ekspor/susun.ts`; layar Dasbor, Penjualan, Anggaran vs Realisasi, catatan pada tab Target Penjualan. |
| US-82 | API-21 menjawab `peringatan: ['potret_belum_31_desember']` (`kas-tahunan/piutang.ts`, `hutang.ts`); tab Kas Tahunan memberi catatan pada B1/D1 (`turunan.ts`) dan ringkasan tarik. Jalur MCP sudah memakai posisi terbuka saat tarik (US-77). |

## Menjalankan gerbang

`pnpm --filter "./packages/*" build`, lalu `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`,
`pnpm -F web build`; e2e: `E2E_PG_URL=postgresql://…  pnpm -F api test:e2e`. Tanpa Docker, delapan suite e2e
(lihat `issues/2026-12-17_catatan-teknis-sprint-13.md`) gagal karena lingkungan, bukan kode.

## Jebakan

- `real_invoice.amount` = total termasuk PPN; **jangan** memakainya langsung untuk serapan/laba, pakai `amount − tax_amount`.
- Bulan dengan invoice tetapi Σ PPN = 0 ditandai "PPN belum terisi" (heuristik).
- Persen kas pada layar Penjualan adalah pendekatan basis tanpa PPN.

## Tindakan manual setelah merge

1. Daftarkan secret repositori `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN` (tak pernah di repositori).
2. Terapkan migrasi `20261217100000_us_81_ppn_invoice` (otomatis lewat `prisma migrate deploy`).
3. Sinkron pertama, bandingkan dengan CSV (mis. November 2026), catat selisih di `DOCS/issues/` (RSK-01).
4. Perbarui baris Sprint 13 di `CURRENT.md` menjadi SELESAI setelah PR digabung.
5. Lakukan perbandingan visual 1440 px (lihat `issues/2026-12-17_perbandingan-visual-mockup-sprint-13.md`).
