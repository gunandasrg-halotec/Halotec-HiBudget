# Riwayat perubahan — HiBudget

Format: satu bagian per cerita (US-xx) sesuai `DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md`.
Dokumen acuan tidak pernah diubah dari repositori kode (K-01, K-02).

## Belum dirilis

### US-01 — Kerangka repositori monorepo

- Workspace pnpm: `apps/api`, `apps/web`, `packages/shared`, `infra/docker` (SRS §3.1).
- `apps/api`: NestJS 11 dengan adapter Fastify, awalan `/api/v1`, modul Kesehatan
  (`GET /api/v1/health`), `@nestjs/config`, uji satuan Vitest, uji API Supertest.
- `apps/web`: React 19 + Vite 6 + Tailwind 4 + TanStack Query; halaman sementara menampilkan
  status API. Token desain HALOTEC menyusul di US-04.
- `packages/shared`: konstanta peran, cakupan, dan lokasi akun (ENT-01, ENT-02, ENT-05, K-08,
  K-30, K-31), penyajian angka Rupiah Indonesia (SRS-U06, SRS-U07, K-34), dan fungsi
  `cakupanMencakupAkun` (SRS-S05) beserta ujinya.
- Perkakas: TypeScript 5.7, ESLint 9 (flat config), Prettier, Vitest.
- `.env.example` di akar dan di `apps/api` mendaftarkan seluruh variabel lingkungan (SRS-O02);
  tidak ada rahasia di repositori.
- `README.md` menjelaskan `pnpm install`, `pnpm dev`, dan perintah wajib sebelum PR.
