/**
 * Pembantu uji e2e bersama (Sprint 2): PostgreSQL 17 sungguhan lewat Testcontainers,
 * migrasi + seed, aplikasi Nest lengkap, dan pengguna uji per peran × cakupan.
 *
 * Pola ini sama dengan uji Sprint 1 (mis. `audit.e2e-spec.ts`), hanya dihimpun di satu
 * tempat agar tiap cerita tidak menyalinnya lagi.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import { ZodValidationPipe } from 'nestjs-zod';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../src/app.module.js';
import { AWALAN_API, BATAS_BADAN_PERMINTAAN } from '../src/konstanta.js';
import { sandikanKataSandi } from '../src/auth/kata-sandi.js';

const AKAR_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const JALUR = (sisa: string) => `/${AWALAN_API}/${sisa}`;
export const SANDI_UJI = 'KataSandiUjiSprintDua2026';

export interface Lingkungan {
  app: NestFastifyApplication;
  prisma: PrismaClient;
  wadah: StartedPostgreSqlContainer;
  /** Jalankan skrip seed tambahan, mis. `prisma/seed-jurnal.ts`. */
  seed: (skrip: string) => void;
}

/**
 * PostgreSQL uji. Bawaan: kontainer Testcontainers. Tanpa Docker (mis. lingkungan cloud), set
 * `E2E_PG_URL` ke server PostgreSQL yang boleh membuat basis data; tiap lingkungan memakai
 * basis data barunya sendiri dan menghapusnya saat ditutup.
 */
export async function mulaiBasisData(): Promise<StartedPostgreSqlContainer> {
  const server = process.env.E2E_PG_URL;
  if (!server) {
    return new PostgreSqlContainer('postgres:17-alpine')
      .withDatabase('hibudget')
      .withUsername('hibudget')
      .withPassword('hibudget')
      .start();
  }
  const nama = `uji_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const admin = new PrismaClient({ datasources: { db: { url: server } } });
  await admin.$executeRawUnsafe(`CREATE DATABASE ${nama}`);
  await admin.$disconnect();
  const u = new URL(server);
  u.pathname = `/${nama}`;
  return {
    getConnectionUri: () => u.toString(),
    stop: async () => {
      const a = new PrismaClient({ datasources: { db: { url: server } } });
      await a.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${nama} WITH (FORCE)`);
      await a.$disconnect();
    },
  } as unknown as StartedPostgreSqlContainer;
}

export async function siapkanLingkungan(): Promise<Lingkungan> {
  const wadah = await mulaiBasisData();

  const url = wadah.getConnectionUri();
  const env = { ...process.env, DATABASE_URL: url };
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: AKAR_API,
    env,
    stdio: 'pipe',
  });
  const seed = (skrip: string) =>
    void execFileSync('pnpm', ['exec', 'tsx', skrip], { cwd: AKAR_API, env, stdio: 'pipe' });
  seed('prisma/seed.ts');

  process.env.DATABASE_URL = url;
  process.env.JWT_SECRET = 'rahasia-uji-yang-cukup-panjang-untuk-lolos-pemeriksaan';
  process.env.APP_BASE_URL = 'http://localhost:5173';

  const prisma = new PrismaClient({ datasources: { db: { url } } });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    new FastifyAdapter({ bodyLimit: BATAS_BADAN_PERMINTAAN }),
  );
  app.setGlobalPrefix(AWALAN_API);
  await app.register(fastifyCookie as never);
  app.useGlobalPipes(new ZodValidationPipe());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return { app, prisma, wadah, seed };
}

export async function tutupLingkungan(l: Partial<Lingkungan> | undefined): Promise<void> {
  await l?.app?.close();
  await l?.prisma?.$disconnect();
  await l?.wadah?.stop();
}

function kuki(res: request.Response): string[] {
  const nilai = res.headers['set-cookie'];
  const daftar = Array.isArray(nilai) ? nilai : nilai ? [nilai] : [];
  return daftar.map((k) => k.split(';')[0] ?? '');
}

/** Membuat (atau memakai ulang) pengguna aktif berperan `peranKode`, lalu masuk. */
export async function masukSebagai(
  l: Lingkungan,
  peranKode: string,
  cakupan: 'all' | 'medan' | 'jakarta' = 'all',
): Promise<{ id: string; kuki: string[] }> {
  const email = `${peranKode}-${cakupan}@uji.halotec.co.id`;
  const peran = await l.prisma.peran.findUniqueOrThrow({ where: { code: peranKode } });
  let pengguna = await l.prisma.pengguna.findUnique({ where: { email } });
  if (!pengguna) {
    pengguna = await l.prisma.pengguna.create({
      data: {
        email,
        name: `Uji ${peranKode} ${cakupan}`,
        scope: cakupan,
        status: 'aktif',
        passwordHash: await sandikanKataSandi(SANDI_UJI),
      },
    });
    await l.prisma.penggunaPeran.create({ data: { penggunaId: pengguna.id, peranId: peran.id } });
  }
  const res = await request(l.app.getHttpServer())
    .post(JALUR('auth/login'))
    .send({ email, kataSandi: SANDI_UJI });
  expect(res.status).toBe(201);
  return { id: pengguna.id, kuki: kuki(res) };
}

/** Pembuat permintaan bersesi singkat: `minta(l, kuki).get('fiscal-years')`. */
export function minta(l: Lingkungan, kukiSesi: string[]) {
  const s = () => request(l.app.getHttpServer());
  return {
    get: (j: string) => s().get(JALUR(j)).set('Cookie', kukiSesi),
    post: (j: string, b?: object) =>
      s()
        .post(JALUR(j))
        .set('Cookie', kukiSesi)
        .send(b ?? {}),
    patch: (j: string, b?: object) =>
      s()
        .patch(JALUR(j))
        .set('Cookie', kukiSesi)
        .send(b ?? {}),
    put: (j: string, b?: object) =>
      s()
        .put(JALUR(j))
        .set('Cookie', kukiSesi)
        .send(b ?? {}),
    delete: (j: string) => s().delete(JALUR(j)).set('Cookie', kukiSesi),
  };
}
