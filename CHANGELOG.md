# Riwayat perubahan — HiBudget

Format: satu bagian per cerita (US-xx) sesuai `DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md`.
Dokumen acuan tidak pernah diubah dari repositori kode (K-01, K-02).

## Belum dirilis

### US-03 — CI GitHub Actions

- `.github/workflows/ci.yml`: dijalankan pada setiap PR dan dorongan ke `main`. Pekerjaan
  **Lint, tipe, dan uji** menjalankan `pnpm lint`, `format:check`, `typecheck`, `test`,
  uji API (Testcontainers), lalu `pnpm build`. PR gagal bila salah satu langkah gagal.
- Pekerjaan **Bangun citra Docker** membangun citra API dan web (tanpa mendorong ke registry),
  dengan cache GitHub Actions.
- `infra/docker/api.Dockerfile`: Node 22 Alpine, dua tahap, menjalankan `node apps/api/dist/main.js`.
- `infra/docker/web.Dockerfile` + `Caddyfile`: berkas statis disajikan Caddy, `/api/*`
  diteruskan ke wadah API (SRS-O01).
- `prisma generate` dipindahkan dari skrip akar ke `postinstall` `apps/api`, agar pemasangan
  yang hanya mencakup web tidak ikut memerlukan Prisma.

### US-02 — PostgreSQL + Prisma + migrasi awal + seed peran

- `infra/docker/docker-compose.yml`: PostgreSQL 17 untuk pengembangan, dengan healthcheck dan
  volume data (SRS-O01); nama proyek compose `hibudget`.
- Skema Prisma pertama (SRS §4): ENT-02 `role`, ENT-01 `user`, ENT-03 `user_role`, dan tabel
  pendamping `user_invitation` (SRS-S09). Cap waktu `timestamptz`, kunci utama `uuid`.
- Migrasi `US-02_identitas_awal`; selalu maju (SRS-O03).
- `PrismaModule`/`PrismaService` global; kegagalan sambungan tidak mematikan API.
- `GET /api/v1/health` kini melaporkan keadaan basis data (`ok` / `tidak tersedia`).
- Seed idempotent (SRS-O04): tujuh peran dengan `dir` sebagai Super User (K-31) dan satu
  pengguna Admin berstatus _menunggu aktivasi_, tanpa kata sandi (FR-44d, K-37).
- Uji Testcontainers menjalankan `prisma migrate deploy` dan seed dua kali pada PostgreSQL
  sungguhan, memeriksa jumlah baris dan penolakan surel ganda.
- Perintah baru: `pnpm db:up`, `db:down`, `db:deploy`, `db:migrate`, `db:seed`.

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
