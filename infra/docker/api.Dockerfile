# Citra API HiBudget (SRS-O01).
# Dibangun dari akar repositori:
#   docker build -f infra/docker/api.Dockerfile -t hibudget-api .

FROM node:22-alpine AS pembangun
WORKDIR /app
ENV CI=true
RUN corepack enable

# Berkas manifes dulu agar lapisan dependensi dapat dipakai ulang.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY apps/api/prisma apps/api/prisma

RUN pnpm install --frozen-lockfile --filter @hibudget/api... --filter @hibudget/shared...

COPY packages/shared packages/shared
COPY apps/api apps/api

RUN pnpm --filter @hibudget/shared build && pnpm --filter @hibudget/api build

FROM node:22-alpine AS penjalan
WORKDIR /app
ENV NODE_ENV=production
ENV TZ=Asia/Jakarta
RUN corepack enable

COPY --from=pembangun /app /app

EXPOSE 3000
# Migrasi dijalankan sebagai langkah terpisah sebelum API dimulai (SRS-O03):
#   docker run ... pnpm --filter @hibudget/api db:deploy
CMD ["node", "apps/api/dist/main.js"]
