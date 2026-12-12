# Handover penutupan Sprint 1 → Sprint 2 — HiBudget

**Tanggal:** 2026-12-12
**Dari:** sesi Claude Code (penutupan Sprint 1)
**Untuk:** sesi yang menjalankan Sprint 2
**Melengkapi:** `2026-12-12_handover-sprint-1-rev2.md` (peta kode, aturan, jebakan — tetap
berlaku) dan `2026-12-12_handover-sprint-1-tambahan.md` (status DoD).

---

## 1. Keadaan `main`

**Sprint 1 selesai dan seluruhnya ada di `main`.** PR #1…#14 digabung berurutan dengan merge
commit; CI `main` hijau pada `e88c79e`.

| PR | Isi |
| :-- | :-- |
| #1…#9 | US-01…US-08, US-68 |
| #10…#13 | US-09 administrasi pengguna, US-10 peran × cakupan, US-11 Super User, US-12 log audit |
| #14 | Penutupan DoD handover: e2e dijalankan, perbandingan visual dengan mockup |

Angka di `main`: 196 uji satuan (47 shared + 80 API + 69 web), 97 uji e2e. Seluruhnya hijau.

## 2. Definition of Done Sprint 1

| Butir | Status |
| :-- | :-- |
| 38 uji e2e yang belum pernah jalan | Ditutup — 97/97 lolos |
| Perbandingan visual dengan mockup | Ditutup — tiga beda diperbaiki, tiga diputuskan pemilik produk |
| Uji negatif cakupan US-10 lewat HTTP | **Dibawa ke Sprint 2** — wajib di US-14 (`PATCH /accounts/:id/location`) |

## 3. Keputusan pemilik produk (2026-12-12)

1. Layar **Masuk** dan **Aktivasi** diterima apa adanya; mockup tidak ditambah.
2. Kode pengguna tetap **potongan UUID**; tidak ada kolom kode `U101`.
3. **Log Audit** tetap terbaru di atas dan menyebut nama orang + peran.
4. Setiap cerita Sprint 2 digabung ke `main` begitu CI hijau, lalu lanjut ke cerita berikutnya.

## 4. Urutan Sprint 2

US-13 → US-14 → US-15 → US-16 → US-17 → US-18 → US-19 → US-20, satu cerita satu PR. Catatan
per cerita ada di handover rev. 2 bagian 5. Yang paling penting:

- **US-13**: ENT-04 sudah ada dan ter-seed. `PenjagaKeadaanDokumen` sudah punya pencari keadaan
  `tahun_anggaran`.
- **US-14**: ENT-05 sudah terisi `pnpm seed:jurnal` (197 akun). Tutup butir uji negatif cakupan
  di sini dan sebut US-10 di deskripsi PR.
- **US-19/US-20**: konsumen sungguhan pertama `persetujuan.ts` dan `PenjagaCakupan`.

## 5. Catatan lingkungan

- Bila `docker ps` mengeluh soket tidak ada tetapi `dockerd` terpasang, jalankan `dockerd` di
  latar belakang lebih dulu.
- Prisma di `apps/api` tidak membaca `.env` akar: `set -a && . ./.env && set +a` sebelum
  `pnpm db:deploy` / `db:seed`.
- Sesi yang dijalankan dari proyek Claude mendorong ke cabang yang ditetapkan sesinya
  (mis. `claude/project-thread-…`), bukan `feat/US-xx-…`. Satu cerita tetap satu PR dan judul
  PR serta commit tetap diawali kode cerita.
