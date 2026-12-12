# Citra web HiBudget — berkas statis di belakang Caddy (SRS-O01).
# Dibangun dari akar repositori:
#   docker build -f infra/docker/web.Dockerfile -t hibudget-web .

FROM node:22-alpine AS pembangun
WORKDIR /app
ENV CI=true
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY apps/api/prisma apps/api/prisma

RUN pnpm install --frozen-lockfile --filter @hibudget/web... --filter @hibudget/shared...

COPY packages/shared packages/shared
COPY apps/web apps/web

# Alamat API disisipkan saat membangun (Vite menyalin nilainya ke berkas statis).
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN pnpm --filter @hibudget/shared build && pnpm --filter @hibudget/web build

FROM caddy:2-alpine AS penjalan
COPY infra/docker/Caddyfile /etc/caddy/Caddyfile
COPY --from=pembangun /app/apps/web/dist /srv
EXPOSE 80
