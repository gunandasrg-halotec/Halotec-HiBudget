# Tambahan handover Sprint 1 — status butir Definition of Done

**Tanggal:** 2026-12-12
**Melengkapi:** `2026-12-12_handover-sprint-1-rev2.md` bagian 2. Berkas rev. 2 tetap berlaku;
berkas ini hanya mencatat butir mana yang sudah ditutup.

| Butir rev. 2 | Status | Bukti |
| :-- | :-- | :-- |
| 2.1 Tiga puluh delapan uji e2e belum pernah jalan | **Ditutup.** `pnpm -F api test:e2e` dijalankan di mesin ber-Docker pada cabang `feat/US-12-log-audit` (memuat US-09…US-12): **97 dari 97 lolos**, termasuk 23 uji `pengguna.e2e-spec.ts` dan 15 uji `audit.e2e-spec.ts` (`UPDATE`/`DELETE` pada `audit_log` ditolak basis data). Gerbang lain ikut hijau: lint, format, tipe, 196 uji satuan (termasuk satu uji baru untuk format waktu), build web. | Dijalankan 2026-12-12; CI pada PR #10…#13 menjalankan uji yang sama. |
| 2.2 Uji negatif cakupan US-10 lewat HTTP | **Tetap terbuka**, menunggu rute akun pertama. US-14 (`PATCH /accounts/:id/location`) atau US-20 wajib menambah dua uji e2e itu. | `DOCS/issues/2026-12-12_uji-negatif-cakupan-belum-lewat-http.md` |
| 2.3 Perbandingan visual dengan mockup | **Dilakukan.** Tiga beda diperbaiki (logo di menu samping, tindakan baris pengguna, format waktu log audit); tiga beda menunggu keputusan pemilik produk, termasuk layar Masuk/Aktivasi yang tidak ada di mockup. | `DOCS/issues/2026-12-12_perbandingan-visual-mockup-sprint-1.md` |

## Catatan menjalankan e2e di lingkungan tanpa daemon Docker

Bila `docker ps` mengeluh soket tidak ada tetapi `dockerd` terpasang, jalankan `dockerd`
di latar belakang lebih dulu. Prisma di `apps/api` tidak membaca `.env` di akar repositori
secara otomatis: jalankan `set -a && . ./.env && set +a` sebelum `pnpm db:deploy`/`db:seed`.
