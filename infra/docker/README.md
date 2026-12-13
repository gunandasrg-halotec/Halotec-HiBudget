# infra/docker

Berkas penerapan dan basis data pengembangan (SRS-O01).

| Berkas                    | Isi                                                |
| :------------------------ | :------------------------------------------------- |
| `docker-compose.yml`      | PostgreSQL 17 untuk pengembangan                   |
| `api.Dockerfile`          | Citra API (NestJS) — dibangun dari akar repositori |
| `web.Dockerfile`          | Citra web (berkas statis di belakang Caddy)        |
| `Caddyfile`               | Konfigurasi Caddy: statis + teruskan `/api/*`      |
| `docker-compose.prod.yml` | Penerapan produksi: db, migrasi, api, web          |
| `env.production.example`  | Contoh `.env` di folder penerapan server           |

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

## Penerapan produksi

Alur kerja `.github/workflows/deploy.yml` (Actions → **Deploy** → _Run workflow_) membangun
citra di runner GitHub, mengirimnya ke server lewat SSH (`docker save` → `docker load`), menulis
`.env` dari GitHub Secrets, lalu menyalakan `docker-compose.prod.yml` di folder penerapan
(bawaan `/var/www/hibudget`). Alur ini hanya berjalan bila dipicu manual.

Urutan wadah: `db` (bila `DB_HOST=db`) → `migrasi` (`prisma migrate deploy`, sekali jalan) →
`api` (menunggu migrasi sukses) → `web` (Caddy; TLS otomatis untuk domain di `SITE_ADDRESS`).

### Prasyarat server

- Docker Engine dengan plugin Compose v2; pengguna SSH boleh menjalankan `docker` tanpa sudo
  (anggota grup `docker`).
- Folder penerapan ada dan dapat ditulis pengguna SSH.
- DNS `hibudget.halotec.my.id` menunjuk ke server; port 80 dan 443 terbuka dan tidak dipakai
  layanan lain. Bila port itu sudah dipakai server web lain (nginx/Apache), isi variable
  `SITE_ADDRESS=:80`, `HTTP_PORT` (mis. `8080`), lalu teruskan domain dari server web itu ke
  `127.0.0.1:8080` (TLS diurus server web itu).

### Secrets dan variables GitHub

| Nama                                                                  | Jenis    | Keterangan                                                                            |
| :-------------------------------------------------------------------- | :------- | :------------------------------------------------------------------------------------ |
| `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`                             | Secret   | Wajib. Kunci privat utuh, termasuk baris BEGIN/END                                    |
| `SSH_PORT`, `SSH_KNOWN_HOSTS`                                         | Secret   | Opsional. Tanpa `SSH_KNOWN_HOSTS` sidik jari diambil dengan `ssh-keyscan`             |
| `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`                        | Secret   | Wajib. `DB_HOST=db` → PostgreSQL dalam wadah; `localhost` → PostgreSQL di mesin induk |
| `DB_PORT`                                                             | Secret   | Opsional, bawaan 5432                                                                 |
| `JWT_SECRET`                                                          | Secret   | Wajib, minimal 32 karakter acak                                                       |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`       | Secret   | Opsional. Tanpa SMTP, tautan undangan hanya tercatat di log `api`                     |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME`                                 | Secret   | Opsional, untuk pengguna Admin pertama                                                |
| `MCP_JURNAL_URL`, `MCP_JURNAL_TOKEN`                                  | Secret   | Mulai US-47                                                                           |
| `APP_DOMAIN`, `DEPLOY_DIR`, `SITE_ADDRESS`, `HTTP_PORT`, `HTTPS_PORT` | Variable | Opsional. Bawaan `hibudget.halotec.my.id`, `/var/www/hibudget`, domain, `80`, `443`   |

`DATABASE_URL`, `APP_BASE_URL`, dan `API_CORS_ORIGIN` disusun alur kerja dari nilai di atas.
Nilai secret tidak boleh memuat kutip tunggal atau baris baru (kecuali `SSH_PRIVATE_KEY`).

### Penerapan pertama

1. Jalankan **Deploy** dengan centang _Jalankan data awal_ agar tujuh peran dan pengguna Admin
   dibuat (aman diulang).
2. Buka `https://hibudget.halotec.my.id`, pilih **Lupa kata sandi** dengan surel Admin. Tanpa
   SMTP, tautannya dibaca dari log: `docker compose -f docker-compose.prod.yml logs api`.

Perintah berguna di server (dari folder penerapan):

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml exec db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > cadangan.sql
```
