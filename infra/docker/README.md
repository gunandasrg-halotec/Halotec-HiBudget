# infra/docker

Berkas penerapan dan basis data pengembangan (SRS-O01).

| Berkas               | Isi                              |
| :------------------- | :------------------------------- |
| `docker-compose.yml` | PostgreSQL 17 untuk pengembangan |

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

Wadah `api`, `web`, dan `caddy` ditambahkan pada tahap penerapan ke VM internal.
