# Handover Sprint 7 → Sprint 8 — HiBudget (untuk coder baru)

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code yang mengerjakan Sprint 7
**Untuk:** coder yang mengerjakan Sprint 8 (US-53 … US-60, US-63 — dasbor, laporan, pengingat) dan sesudahnya.

Dokumen ini melengkapi `2026-12-13_handover-sprint-6-ke-sprint-7.md` dan
`2026-12-13_handover-sprint-5-ke-sprint-6.md`, yang tetap berlaku untuk cara kerja (§0: satu
sprint = satu branch = satu PR = satu merge), gambaran proyek (§1), cara menjalankan lokal dan
gerbang (§3), peta kode dan konvensi (§4), dan jebakan (§9). Baca ketiganya.

## 1. Status per sprint (semua di `main` setelah PR Sprint 7 digabung)

| Sprint | Isi |
| :-- | :-- |
| S1–S6 | Lihat handover Sprint 5 → 6 §2 dan Sprint 6 → 7 §1 |
| S7 | Realisasi dari Jurnal (US-47…US-52), satu PR |

Angka akhir S7: **88 uji shared + 186 API + 214 web = 488 uji satuan**, uji e2e 385 (44 berkas), semuanya
hijau; lint, format, tipe, dan build web hijau.

### Sprint 7 rinci (satu commit per cerita)

| Cerita | Isi utama |
| :-- | :-- |
| US-47 | `JurnalGateway` (`apps/api/src/jurnal/gateway/`): antarmuka domain (SRS-I01/I02), `JurnalGatewayTiruan` (data contoh 2027, dapat dimatikan, dapat dipaksa gagal per metode), `JurnalGatewayMcp` (belum ada MCP: selalu `JurnalTidakTersedia`); dipilih lewat `JURNAL_SUMBER` |
| US-50 | Gerbang RUL-25: `packages/shared/src/realisasi.ts` (murni, dipakai API dan web), `GerbangRealisasiService`, `GET /realization/:year/gate` |
| US-49 | Migrasi `us_49_salinan_realisasi` (`real_capex`, kolom `real_invoice` tambahan), `SalinanRealisasiService.tarik`: tarik semuanya dulu, lalu satu transaksi ganti-isi per periode (SRS-I04/I05), dibatasi gerbang |
| US-48 | Migrasi `us_48_pemicu_sinkronisasi`; `SinkronisasiService` (`mulai`, `picu`, `terjadwal`, `jalankan`, `status`), `PenjadwalSinkron` (pg-boss 10, antrean `sinkron-jurnal`, cron `0 6 * * *` zona Asia/Jakarta); API-32 `GET /sync/status`, API-33 `POST /sync/run` |
| US-52 | `PemetaanProdukService`; `GET /sync/unmapped-products`, `POST /sync/product-mapping`, `DELETE /sync/product-mapping/:projectId` (hak `kelola_master`); sinkron memetakan lewat `jurnalProductId`, lalu nama produk |
| US-51 | Layar `HalamanSinkronisasi` (`#/sync`): KPI, catatan nonaktif, data, riwayat, tombol Sinkronkan; `KartuPemetaanProduk` (US-52 sisi layar) |
| penutup | `DOCS/issues/…-perbandingan-visual-mockup-sprint-7.md`, `…-pertanyaan-po-sprint-7.md`, handover ini |

## 2. Peta kode Sprint 7

```
apps/api/src/jurnal/gateway/   antarmuka.ts (JurnalGateway, JURNAL_GATEWAY, JurnalTidakTersedia, tipe domain)
                               tiruan.ts (dataContoh2027), mcp.ts, jurnal.module.ts (pilihGateway, @Global)
apps/api/src/realisasi/        gerbang.service.ts/.controller.ts, salinan.service.ts, pemetaan.service.ts,
                               realisasi.module.ts (@Global; mengekspor ketiga layanan)
apps/api/src/sinkronisasi/     sinkronisasi.service.ts, penjadwal.ts (pg-boss), controller, module
packages/shared/src/realisasi.ts   hitungGerbang, pintuTahun, pintuKasBulan
apps/web/src/halaman/HalamanSinkronisasi.tsx, sinkronisasi/KartuPemetaanProduk.tsx
```

- **Penarikan tidak merusak data lama.** `SalinanRealisasiService.tarik` memanggil gateway untuk
  semua data lebih dulu, baru menulis dalam satu transaksi (timeout 60 dtk). Galat sumber
  mana pun menandai `sync_run` `gagal` dan tidak menyentuh tabel `real_*`.
- **Yang ditarik** (RUL-25): tahun berstatus Berlaku/Ditutup, bulan 1 sampai bulan berjalan
  (zona Asia/Jakarta); akrual, invoice, CAPEX per tahun; penerimaan dan saldo bank hanya untuk
  bulan kas Disetujui/Ditutup; potret umur piutang/hutang bertanggal hari sinkron.
- **Penjadwal aktif** bila `PGBOSS_AKTIF=true`, atau bila `NODE_ENV` bukan `test` dan
  `DATABASE_URL` ada. Saat nonaktif (uji e2e), `POST /sync/run` menjalankan sinkron langsung dan
  menjawab 202 dengan status akhir; saat aktif menjawab 202 berstatus `berjalan` dan layar
  memuat ulang tiap 2 detik. pg-boss membuat skema `pgboss` sendiri di basis data yang sama.
- Sinkron berjalan > 15 menit dianggap macet dan ditandai gagal saat sinkron berikutnya dimulai.
  Dua sinkron bersamaan ditolak 409 ERR-03.
- Hak status dan pemicu: `picu_sinkronisasi` (GAF Manajer, Asisten Manajer Finance, Admin,
  Direktur sebagai Super User). Memetakan produk: `kelola_master` (Asisten Manajer Finance).

## 3. Pertanyaan PO yang terbuka

Tidak ada yang memblokir. Terpenting: `DOCS/issues/2026-12-13_pertanyaan-po-sprint-7.md`
(MCP belum terbit, sinkron menimpa data `seed:jurnal` pada periode yang sama, gerbang kas
menahan penarikan, hak lihat status, kolom tambahan). Berkas Sprint 6 dan sebelumnya masih
berlaku (lihat handover Sprint 6 → 7 §3). Perbandingan visual:
`2026-12-13_perbandingan-visual-mockup-sprint-7.md` (tangkapan layar `sprint7-visual/`).

## 4. Sprint 8 — dasbor dan laporan (US-53 … US-60) serta pengingat (US-63)

Backlog EP-09/EP-10: US-53…US-55 dasbor (pendapatan vs omzet RUL-27, biaya & laba RUL-24, kas &
CAPEX), US-56 ambang serapan (K-23), US-57 Anggaran vs Realisasi, US-58 Pendapatan Invoice vs
Kas, US-59 Laporan Kas Mingguan, US-60 ekspor laporan, US-63 pengingat dokumen menunggu > 2 hari
kerja (kini dapat memakai pg-boss lewat `PenjadwalSinkron` sebagai contoh).

Yang sudah tersedia: tabel `real_account_month`, `real_invoice` (dengan `project_id`,
`paid_amount`), `real_payment` (nomor invoice), `real_bank_balance`, `real_capex`; gerbang
`hitungGerbang`/`GET /realization/:year/gate` untuk memutuskan "—" beserta sebabnya (FR-53,
RUL-25); data contoh 2027 lewat tiruan. Belum ada: layar realisasi apa pun selain Sinkronisasi,
kolom realisasi pada kas mingguan (FR-23b), pemisahan omzet (RUL-27, belum dihitung di mana pun).

Cara memperagakan realisasi 2027 pada basis data pengembangan (tanggal sistem masih 2026 sehingga
2027 belum "dimulai" bagi sinkron): buat tahun 2027 Berlaku dan kas Jan/Feb/Mar
Ditutup/Disetujui/Diajukan, lalu panggil `SalinanRealisasiService.tarik(runId, gateway,
new Date(Date.UTC(2027, 3, 5)))` dari skrip (lihat `test/realisasi-salinan.e2e-spec.ts`).
Skrip tsx tidak dapat membangun aplikasi Nest (tanpa metadata dekorator); rakit layanannya
manual seperti pada uji atau pakai `ts-node`/build.

## 5. Yang belum selesai / sengaja ditunda

- MCP sungguhan: `JurnalGatewayMcp` hanya menjaga tempat; tool domain belum ada (SRS-I02).
- Impor CSV buku besar (FR-36a, API-34/35, `csv_import`): R2, tombol tampil nonaktif.
- Pengingat FR-28/US-63 belum dijadwalkan (pg-boss sudah terpasang).
- Realisasi per minggu pada kas mingguan dan Laporan Kas Mingguan (Sprint 8).
- Dasbor (US-53) masih penanda; chip "Jurnal: sinkron …" bilah atas belum memakai API-32.
- Deploy produksi: lihat handover Sprint 5 → 6 §8; jangan menjalankan deploy kecuali diminta.
  Produksi kini butuh pg-boss: skema `pgboss` dibuat otomatis, pengguna basis data harus boleh
  `CREATE SCHEMA`. Tanpa `JURNAL_SUMBER=tiruan`, produksi memakai klien MCP yang melapor tidak
  tersedia.

## 6. Jebakan baru

- Sinkron dengan tiruan di basis data pengembangan menimpa realisasi 2026 hasil `seed:jurnal`
  (tiruan hanya memuat 2027). Jalankan `pnpm seed:jurnal` lagi bila perlu.
- Uji web yang merender layar Sinkronisasi harus menirukan `ambilStatusSinkron` dan
  `ambilPemetaanProduk` (lihat `halaman/sinkronisasi.test.tsx`).
- Uji e2e yang memakai `siapkanLingkungan` tidak menjalankan pg-boss (`NODE_ENV=test`); untuk
  menguji antrean panggil `PenjadwalSinkron.mulai(connectionString)` seperti pada
  `sinkronisasi.e2e-spec.ts`, lalu `onApplicationShutdown()`.
- `JurnalGatewayTiruan.gagalPada = '<metode>'` memaksa galat di tengah penarikan; setel ulang ke
  `null` setelah uji.
