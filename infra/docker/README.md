# infra/docker

Berkas penerapan dan basis data pengembangan (SRS-O01).

| Berkas               | Isi                                                |
| :------------------- | :------------------------------------------------- |
| `docker-compose.yml` | PostgreSQL 17 untuk pengembangan                   |
| `api.Dockerfile`     | Citra API (NestJS) — dibangun dari akar repositori |
| `web.Dockerfile`     | Citra web (berkas statis di belakang Caddy)        |
| `Caddyfile`          | Konfigurasi Caddy: statis + teruskan `/api/*`      |
| `compose.prod.yml`   | Penerapan produksi: db, migrate, api, web          |

## Membangun citra

Dari akar repositori:

```bash
docker build -f infra/docker/api.Dockerfile -t hibudget-api .
docker build -f infra/docker/web.Dockerfile -t hibudget-web .
```

Migrasi dijalankan sebagai langkah terpisah sebelum API dimulai (SRS-O03):

```bash
docker run --rm -e DATABASE_URL=... hibudget-api pnpm --filter @hibudget/api db:deploy
```

## Menyalakan basis data

Dari akar repositori:

```bash
pnpm db:up        # menyalakan PostgreSQL 17 di port 5432
pnpm db:deploy    # menjalankan migrasi Prisma (prisma migrate deploy)
pnpm db:seed      # mengisi data awal: tujuh peran dan satu pengguna Admin
pnpm db:down      # mematikan wadah (data tetap tersimpan di volume)
```

Nilai bawaan pengguna/sandi/nama basis data adalah `hibudget`. Nilai lain diatur lewat
`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, dan `POSTGRES_PORT` pada `.env` di akar
repositori; `DATABASE_URL` harus ikut disesuaikan.

Menghapus data pengembangan sama sekali:

```bash
docker compose -f infra/docker/docker-compose.yml down -v
```

## Penerapan produksi (hibudget.halotec.my.id)

`compose.prod.yml` menjalankan `db` (PostgreSQL 17), `api`, dan `web` di server. Wadah `web`
mendengar di port 3000 dengan alias `hibudget-app` pada jaringan `hibudget-backend`, sehingga
Caddy edge server (`/var/www/hibudget-deployment`, templat `http`) dapat meneruskan lalu lintas.
Tidak ada port yang dibuka ke host.

Penerapan dijalankan manual lewat GitHub Actions → **Deploy produksi**
(`.github/workflows/deploy.yml`). Alur menyalin kode ke `/var/www/hibudget`, menulis `.env` dari
GitHub Secrets, membangun citra, menjalankan migrasi dan data awal, lalu menyalakan `api` dan `web`.

Secrets wajib: `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, `DB_HOST` (isi `db`
untuk PostgreSQL di compose ini), `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` (≥ 32 karakter).
Opsional: `DB_PORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`,
`SEED_ADMIN_EMAIL`. Tanpa SMTP, tautan undangan dan setel ulang kata sandi hanya tercatat di log
wadah `hibudget-api`.

Penerapan pertama: setelah alur selesai, buka `https://hibudget.halotec.my.id`, pilih **Lupa kata
sandi** dengan surel Admin (`SEED_ADMIN_EMAIL`). Tanpa SMTP, tautannya dibaca di server dengan
`docker logs hibudget-api`.

PostgreSQL di `compose.prod.yml` memakai tuning dasar (`shared_buffers` 1 GB, `effective_cache_size`
3 GB, `work_mem` 16 MB, `maintenance_work_mem` 256 MB, `max_connections` 50). Nilainya dapat diganti
lewat `PG_SHARED_BUFFERS`, `PG_EFFECTIVE_CACHE_SIZE`, `PG_WORK_MEM`, `PG_MAINTENANCE_WORK_MEM`,
`PG_MAX_CONNECTIONS`, dan `PG_SHM_SIZE` di `.env` server.
