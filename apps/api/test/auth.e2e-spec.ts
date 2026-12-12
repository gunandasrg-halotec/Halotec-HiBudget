/**
 * Uji autentikasi di atas PostgreSQL sungguhan (SRS-T02): masuk, cookie `httpOnly`,
 * penguncian lima percobaan (SRS-S04), pembaruan sesi, keluar, dan log audit
 * yang menolak `UPDATE`/`DELETE` (ENT-24, SRS-D05).
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import { ZodValidationPipe } from 'nestjs-zod';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../src/app.module.js';
import { AWALAN_API } from '../src/konstanta.js';
import { sandikanKataSandi } from '../src/auth/kata-sandi.js';

const AKAR_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SANDI = 'KataSandiUjiCoba2026';
const SUREL = 'amf@uji.halotec.co.id';
const JALUR = (sisa: string) => `/${AWALAN_API}/${sisa}`;

let wadah: StartedPostgreSqlContainer;
let app: NestFastifyApplication;
let prisma: PrismaClient;

function kuki(res: request.Response): string[] {
  const nilai = res.headers['set-cookie'];
  return Array.isArray(nilai) ? nilai : nilai ? [nilai] : [];
}

function nilaiKuki(daftar: string[], nama: string): string | undefined {
  const baris = daftar.find((k) => k.startsWith(`${nama}=`));
  return baris?.split(';')[0]?.split('=')[1];
}

async function buatPengguna(): Promise<string> {
  const peran = await prisma.peran.findUniqueOrThrow({ where: { code: 'amf' } });
  const pengguna = await prisma.pengguna.create({
    data: {
      email: SUREL,
      name: 'Asisten Manajer Finance (uji)',
      scope: 'all',
      status: 'aktif',
      passwordHash: await sandikanKataSandi(SANDI),
    },
  });
  await prisma.penggunaPeran.create({
    data: { penggunaId: pengguna.id, peranId: peran.id },
  });
  return pengguna.id;
}

beforeAll(async () => {
  wadah = await new PostgreSqlContainer('postgres:17-alpine')
    .withDatabase('hibudget')
    .withUsername('hibudget')
    .withPassword('hibudget')
    .start();

  const url = wadah.getConnectionUri();
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: AKAR_API,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
  execFileSync('pnpm', ['exec', 'tsx', 'prisma/seed.ts'], {
    cwd: AKAR_API,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });

  process.env.DATABASE_URL = url;
  process.env.JWT_SECRET = 'rahasia-uji-yang-cukup-panjang-untuk-lolos-pemeriksaan';

  prisma = new PrismaClient({ datasources: { db: { url } } });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.setGlobalPrefix(AWALAN_API);
  // Tipe pengaya @fastify/cookie tidak sejalan dengan pembungkus Nest; perilakunya tepat.
  await app.register(fastifyCookie as never);
  app.useGlobalPipes(new ZodValidationPipe());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
}, 300_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
  await wadah?.stop();
});

beforeEach(async () => {
  await prisma.sesi.deleteMany();
  await prisma.penggunaPeran.deleteMany({ where: { pengguna: { email: SUREL } } });
  await prisma.pengguna.deleteMany({ where: { email: SUREL } });
  await buatPengguna();
});

describe('API-01 masuk', () => {
  it('menerima kredensial benar dan menetapkan dua cookie httpOnly (SRS-S02)', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: SUREL, peran: ['amf'], cakupan: 'all', super: false });

    const daftar = kuki(res);
    const akses = daftar.find((k) => k.startsWith('hb_akses='));
    const segar = daftar.find((k) => k.startsWith('hb_segar='));

    expect(akses).toMatch(/HttpOnly/i);
    expect(akses).toMatch(/SameSite=Lax/i);
    expect(segar).toMatch(/HttpOnly/i);
    // Token tidak pernah dikirim di badan jawaban.
    expect(JSON.stringify(res.body)).not.toContain('hb_akses');
  });

  it('menerima surel dengan huruf besar', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL.toUpperCase(), kataSandi: SANDI });
    expect(res.status).toBe(201);
  });

  it('menolak kata sandi salah dengan ERR-01 tanpa membocorkan sebabnya', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: 'SalahSekaliIni2026' });

    expect(res.status).toBe(401);
    expect(res.body.kode).toBe('ERR-01');
    expect(res.body.pesan).toBe('Surel atau kata sandi salah.');
  });

  it('memberi pesan sama untuk surel tak dikenal', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: 'bukan@uji.halotec.co.id', kataSandi: SANDI });

    expect(res.status).toBe(401);
    expect(res.body.pesan).toBe('Surel atau kata sandi salah.');
  });

  it('menolak badan permintaan yang tidak sah (Zod)', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: 'bukan-surel', kataSandi: 'pendek' });
    expect(res.status).toBe(400);
  });

  it('menolak pengguna yang belum aktivasi (SRS-S09)', async () => {
    await prisma.pengguna.update({
      where: { email: SUREL },
      data: { status: 'menunggu_aktivasi', passwordHash: null },
    });

    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    expect(res.status).toBe(401);
    expect(res.body.pesan).toContain('belum diaktifkan');
  });
});

describe('SRS-S04 penguncian lima percobaan', () => {
  it('mengunci akun setelah lima kegagalan berturut-turut, meski kata sandi berikutnya benar', async () => {
    for (let i = 0; i < 4; i++) {
      const gagal = await request(app.getHttpServer())
        .post(JALUR('auth/login'))
        .send({ email: SUREL, kataSandi: 'SalahSekaliIni2026' });
      expect(gagal.body.pesan).toBe('Surel atau kata sandi salah.');
    }

    const kelima = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: 'SalahSekaliIni2026' });
    expect(kelima.status).toBe(401);
    expect(kelima.body.pesan).toContain('terkunci');

    const benar = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });
    expect(benar.status).toBe(401);
    expect(benar.body.pesan).toContain('terkunci');

    const pengguna = await prisma.pengguna.findUniqueOrThrow({ where: { email: SUREL } });
    expect(pengguna.lockedUntil).not.toBeNull();
  });

  it('mencatat setiap percobaan gagal dan penguncian di audit_log', async () => {
    await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: 'SalahSekaliIni2026' });

    const baris = await prisma.logAudit.findMany({ where: { action: 'masuk.gagal' } });
    expect(baris.length).toBeGreaterThan(0);
    expect(baris.at(-1)?.summary).toContain('gagal');
  });
});

describe('API-03 GET /me', () => {
  it('menolak permintaan tanpa cookie dengan ERR-01', async () => {
    const res = await request(app.getHttpServer()).get(JALUR('me'));
    expect(res.status).toBe(401);
    expect(res.body.kode).toBe('ERR-01');
  });

  it('menjawab profil pengguna yang sedang masuk', async () => {
    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    const res = await request(app.getHttpServer()).get(JALUR('me')).set('Cookie', kuki(masuk));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: SUREL, peran: ['amf'], cakupan: 'all' });
  });

  it('menolak cookie akses palsu', async () => {
    const res = await request(app.getHttpServer())
      .get(JALUR('me'))
      .set('Cookie', ['hb_akses=token.palsu.sekali']);
    expect(res.status).toBe(401);
  });

  it('menandai Direktur sebagai Super User (K-31)', async () => {
    const peranDir = await prisma.peran.findUniqueOrThrow({ where: { code: 'dir' } });
    const pengguna = await prisma.pengguna.findUniqueOrThrow({ where: { email: SUREL } });
    await prisma.penggunaPeran.create({
      data: { penggunaId: pengguna.id, peranId: peranDir.id },
    });

    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    expect(masuk.body.super).toBe(true);
    expect(masuk.body.peran).toEqual(['amf', 'dir']);
  });
});

describe('API-02 perbarui dan keluar', () => {
  it('memperbarui sesi dan memutar token penyegar', async () => {
    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    const segarLama = nilaiKuki(kuki(masuk), 'hb_segar');

    const perbarui = await request(app.getHttpServer())
      .post(JALUR('auth/refresh'))
      .set('Cookie', kuki(masuk));

    expect(perbarui.status).toBe(201);
    const segarBaru = nilaiKuki(kuki(perbarui), 'hb_segar');
    expect(segarBaru).toBeDefined();
    expect(segarBaru).not.toBe(segarLama);

    // Token penyegar lama tidak berlaku lagi.
    const ulang = await request(app.getHttpServer())
      .post(JALUR('auth/refresh'))
      .set('Cookie', kuki(masuk));
    expect(ulang.status).toBe(401);
  });

  it('menolak pembaruan tanpa cookie penyegar', async () => {
    const res = await request(app.getHttpServer()).post(JALUR('auth/refresh'));
    expect(res.status).toBe(401);
  });

  it('keluar mencabut sesi dan membuang cookie', async () => {
    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    const keluar = await request(app.getHttpServer())
      .post(JALUR('auth/logout'))
      .set('Cookie', kuki(masuk));

    expect(keluar.status).toBe(201);
    expect(nilaiKuki(kuki(keluar), 'hb_akses')).toBeFalsy();

    const sesi = await prisma.sesi.findMany();
    expect(sesi.every((s) => s.revokedAt !== null)).toBe(true);

    const perbarui = await request(app.getHttpServer())
      .post(JALUR('auth/refresh'))
      .set('Cookie', kuki(masuk));
    expect(perbarui.status).toBe(401);
  });

  it('menyimpan hanya hash token penyegar, bukan tokennya', async () => {
    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    const segar = nilaiKuki(kuki(masuk), 'hb_segar')!;
    const sesi = await prisma.sesi.findFirst({ where: { revokedAt: null } });

    expect(sesi).not.toBeNull();
    expect(sesi!.refreshTokenHash).not.toBe(segar);
    expect(sesi!.refreshTokenHash).toHaveLength(64);
  });
});

describe('ENT-24 log audit hanya tambah (SRS-D05)', () => {
  it('mencatat masuk berhasil', async () => {
    await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    const baris = await prisma.logAudit.findMany({ where: { action: 'masuk.berhasil' } });
    expect(baris.length).toBeGreaterThan(0);
    expect(baris.at(-1)?.actorRole).toBe('amf');
  });

  it('menolak UPDATE pada audit_log', async () => {
    await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI });

    await expect(
      prisma.$executeRawUnsafe(`UPDATE "audit_log" SET summary = 'diubah'`),
    ).rejects.toThrow(/hanya menerima INSERT/);
  });

  it('menolak DELETE pada audit_log', async () => {
    await expect(prisma.$executeRawUnsafe(`DELETE FROM "audit_log"`)).rejects.toThrow(
      /hanya menerima INSERT/,
    );
  });
});
