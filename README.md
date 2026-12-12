# hibudget — Aplikasi HiBudget (HALOTEC)

Aplikasi penganggaran (budget) internal PT Halotec Indonesia, dirancang dan dikembangkan oleh HALOTEC.

```
hibudget/
├── DOCS/              Dokumen lintas tim — sumber kebenaran (mulai dari DOCS/CURRENT.md)
├── apps/
│   ├── api/           Backend — NestJS 11 + Fastify (TypeScript)
│   └── web/           Frontend — React 19 + Vite + Tailwind 4
├── packages/
│   └── shared/        Tipe, skema Zod, dan konstanta bersama api & web
├── infra/docker/      docker-compose pengembangan & deploy
├── .github/workflows/ CI
└── AGENTS.md          Aturan untuk agen pengkodean
```

| Dokumen          | Berkas                                                     |
| :--------------- | :--------------------------------------------------------- |
| Versi berlaku    | `DOCS/CURRENT.md`                                          |
| PRD              | `DOCS/product/PRD_HiBudget_v1.0.md`                        |
| SRS              | `DOCS/specs/SRS_HiBudget_v1.0.md`                          |
| Backlog & sprint | `DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md`        |
| Mockup           | `DOCS/design/mockup/index.html`                            |
| Keputusan        | `DOCS/decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md` |

Aturan keselarasan (K-01): mockup acuan utama — setiap perubahan perilaku dimulai dari `DOCS/issues/`/backlog →
revisi **mockup → PRD & SRS menyesuaikan** → kode oleh Claude Code. Sesi perencanaan (arsitek) tidak mengubah kode aplikasi.

## Syarat

| Perkakas | Versi                             |
| :------- | :-------------------------------- |
| Node.js  | 22 atau lebih baru                |
| pnpm     | 12 atau lebih baru                |
| Docker   | untuk PostgreSQL 17 (mulai US-02) |

## Menjalankan

```bash
pnpm install                     # pasang dependensi + bangkitkan Prisma Client
cp .env.example .env             # isi nilainya; .env tidak pernah dikomit
cp apps/api/.env.example apps/api/.env   # dibaca Prisma CLI saat migrasi dan seed
pnpm db:up                       # menyalakan PostgreSQL 17 (Docker)
pnpm db:deploy                   # menjalankan migrasi Prisma
pnpm db:seed                     # data awal: tujuh peran + pengguna Admin
pnpm seed:jurnal                 # data uji dari berkas Jurnal nyata di DOCS/data/ (US-68)
pnpm seed:dev                    # tujuh pengguna contoh untuk mencoba layar masuk (US-06)
pnpm dev                         # API (http://localhost:3000) dan web (http://localhost:5173)
#                                  layar: http://localhost:5173/#/dasbor · galeri komponen: #/galeri
```

`pnpm dev` menjalankan kedua aplikasi sekaligus. Untuk menjalankan salah satu saja:

```bash
pnpm -F api dev
pnpm -F web dev
```

Pemeriksaan cepat bahwa API hidup:

```bash
curl http://localhost:3000/api/v1/health
```

## Perintah lain

| Perintah                      | Kegunaan                                                                       |
| :---------------------------- | :----------------------------------------------------------------------------- |
| `pnpm build`                  | Membangun `packages/shared`, lalu API dan web                                  |
| `pnpm lint`                   | ESLint untuk seluruh workspace                                                 |
| `pnpm test`                   | Uji satuan seluruh paket (Vitest)                                              |
| `pnpm -F api test:e2e`        | Uji API ujung ke ujung (Vitest + Supertest + Testcontainers)                   |
| `pnpm typecheck`              | Pemeriksaan tipe tanpa membangun                                               |
| `pnpm format`                 | Merapikan berkas dengan Prettier                                               |
| `pnpm db:up` / `pnpm db:down` | Menyalakan / mematikan PostgreSQL 17 pengembangan                              |
| `pnpm db:deploy`              | `prisma migrate deploy` — menerapkan migrasi                                   |
| `pnpm db:migrate`             | `prisma migrate dev` — membuat migrasi baru                                    |
| `pnpm db:seed`                | Data awal (SRS-O04); dapat dijalankan berulang                                 |
| `pnpm seed:jurnal`            | Data uji dari ekspor Jurnal nyata, dengan rekonsiliasi                         |
| `pnpm seed:dev`               | Tujuh pengguna contoh (pengembangan saja); kata sandi dari `SEED_DEV_PASSWORD` |

Uji API memakai Testcontainers, sehingga **Docker harus hidup** saat menjalankannya.

Sebelum membuka PR, keempat perintah ini wajib hijau:

```bash
pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build
```

## Variabel lingkungan

Seluruh variabel didaftarkan di `.env.example` (akar) dan `apps/api/.env.example`.
**Tidak ada rahasia yang disimpan di repositori** (NFR-04, SRS-O02).

## Cara kerja

Satu cerita (US-xx) = satu cabang `feat/US-xx-<ringkas>` dari `main` = satu PR. Pesan commit diawali
`US-xx:`. Rinciannya ada di `DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md` §1 dan `AGENTS.md`.
