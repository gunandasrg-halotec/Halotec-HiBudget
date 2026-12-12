/**
 * Uji setel ulang kata sandi (US-08, SRS-S09, API-04a): tautan sekali pakai,
 * kata sandi lama tidak berlaku lagi, sesi lama dicabut, dan surel tak dikenal
 * dijawab sama persis agar tidak membocorkan siapa yang punya akun.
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
import { UndanganService } from '../src/undangan/undangan.service.js';

const AKAR_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JALUR = (sisa: string) => `/${AWALAN_API}/${sisa}`;
const SUREL = 'lupa@uji.halotec.co.id';
const SANDI_LAMA = 'KataSandiLamaSaya2026';
const SANDI_BARU = 'KataSandiBaruSaya2026';

let wadah: StartedPostgreSqlContainer;
let app: NestFastifyApplication;
let prisma: PrismaClient;
let undangan: UndanganService;
let idPengguna: string;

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
  process.env.APP_BASE_URL = 'http://localhost:5173';

  prisma = new PrismaClient({ datasources: { db: { url } } });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.setGlobalPrefix(AWALAN_API);
  await app.register(fastifyCookie as never);
  app.useGlobalPipes(new ZodValidationPipe());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  undangan = app.get(UndanganService);
}, 300_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
  await wadah?.stop();
});

beforeEach(async () => {
  await prisma.sesi.deleteMany();
  await prisma.undangan.deleteMany();
  await prisma.penggunaPeran.deleteMany({ where: { pengguna: { email: SUREL } } });
  await prisma.pengguna.deleteMany({ where: { email: SUREL } });

  const peran = await prisma.peran.findUniqueOrThrow({ where: { code: 'staff_mdn' } });
  const pengguna = await prisma.pengguna.create({
    data: {
      email: SUREL,
      name: 'Pengguna lupa kata sandi',
      scope: 'medan',
      status: 'aktif',
      passwordHash: await sandikanKataSandi(SANDI_LAMA),
    },
  });
  await prisma.penggunaPeran.create({ data: { penggunaId: pengguna.id, peranId: peran.id } });
  idPengguna = pengguna.id;
});

/** Mengambil token yang baru dibuat langsung lewat layanan, seperti yang diterima lewat surel. */
async function tautanSetelUlang(): Promise<string> {
  const hasil = await undangan.kirim(idPengguna, 'setel_ulang', null);
  return hasil.tautan!.split('token=')[1]!;
}

describe('API-04a lupa kata sandi', () => {
  it('menjawab sama untuk surel terdaftar dan tak dikenal', async () => {
    const dikenal = await request(app.getHttpServer())
      .post(JALUR('auth/forgot-password'))
      .send({ email: SUREL });
    const asing = await request(app.getHttpServer())
      .post(JALUR('auth/forgot-password'))
      .send({ email: 'bukan.siapa-siapa@uji.halotec.co.id' });

    expect(dikenal.status).toBe(200);
    expect(asing.status).toBe(200);
    expect(asing.body).toEqual(dikenal.body);
  });

  it('membuat tautan untuk surel terdaftar saja', async () => {
    await request(app.getHttpServer())
      .post(JALUR('auth/forgot-password'))
      .send({ email: SUREL.toUpperCase() });

    const baris = await prisma.undangan.findMany({ where: { penggunaId: idPengguna } });
    expect(baris).toHaveLength(1);
    expect(baris[0]!.purpose).toBe('setel_ulang');
    expect(baris[0]!.createdBy).toBeNull();
  });

  it('mencatat permintaan untuk surel tak dikenal di log audit', async () => {
    await request(app.getHttpServer())
      .post(JALUR('auth/forgot-password'))
      .send({ email: 'bukan.siapa-siapa@uji.halotec.co.id' });

    const baris = await prisma.logAudit.findMany({
      where: { action: 'setel-ulang.ditolak' },
      orderBy: { at: 'desc' },
      take: 1,
    });
    expect(baris[0]!.summary).toContain('bukan.siapa-siapa@uji.halotec.co.id');
  });

  it('menolak surel yang tidak sah dengan 400', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/forgot-password'))
      .send({ email: 'bukan-surel' });
    expect(res.status).toBe(400);
  });

  it('akun nonaktif tidak menerima tautan', async () => {
    await prisma.pengguna.update({ where: { id: idPengguna }, data: { status: 'nonaktif' } });

    const res = await request(app.getHttpServer())
      .post(JALUR('auth/forgot-password'))
      .send({ email: SUREL });

    expect(res.status).toBe(200);
    expect(await prisma.undangan.count({ where: { penggunaId: idPengguna } })).toBe(0);
  });
});

describe('API-04a setel ulang kata sandi', () => {
  it('kata sandi lama tidak berlaku setelah diganti', async () => {
    const token = await tautanSetelUlang();

    const res = await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: SANDI_BARU });
    expect(res.status).toBe(201);

    const lama = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI_LAMA });
    expect(lama.status).toBe(401);

    const baru = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI_BARU });
    expect(baru.status).toBe(201);
  });

  it('mencabut sesi yang sedang berjalan', async () => {
    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI_LAMA });
    const nilai = masuk.headers['set-cookie'] as unknown as string[];
    const kuki = nilai.map((k) => k.split(';')[0] ?? '');

    const token = await tautanSetelUlang();
    await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: SANDI_BARU });

    // Token penyegar lama tidak dapat lagi dipakai memperbarui sesi.
    const perbarui = await request(app.getHttpServer())
      .post(JALUR('auth/refresh'))
      .set('Cookie', kuki);
    expect(perbarui.status).toBe(401);

    const hidup = await prisma.sesi.count({ where: { penggunaId: idPengguna, revokedAt: null } });
    expect(hidup).toBe(0);
  });

  it('tautan hanya sekali pakai', async () => {
    const token = await tautanSetelUlang();
    await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: SANDI_BARU });

    const ulang = await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: 'KataSandiKetigaSaya2026' });
    expect(ulang.status).toBe(400);
    expect(ulang.body.kode).toBe('ERR-04');
  });

  it('permintaan baru membatalkan tautan sebelumnya', async () => {
    const lama = await tautanSetelUlang();
    await tautanSetelUlang();

    const res = await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token: lama, kataSandi: SANDI_BARU });
    expect(res.status).toBe(400);
  });

  it('menolak kata sandi di bawah 12 karakter', async () => {
    const token = await tautanSetelUlang();
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: 'pendek' });
    expect(res.status).toBe(400);
  });

  it('mencatat setel ulang di log audit', async () => {
    const token = await tautanSetelUlang();
    await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: SANDI_BARU });

    const baris = await prisma.logAudit.findMany({
      where: { action: 'kata-sandi.disetel-ulang', entityId: idPengguna },
    });
    expect(baris).toHaveLength(1);
  });

  it('membuka kunci akun yang terkunci karena salah berulang (SRS-S04)', async () => {
    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer())
        .post(JALUR('auth/login'))
        .send({ email: SUREL, kataSandi: 'SalahSekaliIni2026' });
    }
    const terkunci = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI_LAMA });
    expect(terkunci.status).toBe(401);

    const token = await tautanSetelUlang();
    await request(app.getHttpServer())
      .post(JALUR('auth/reset-password'))
      .send({ token, kataSandi: SANDI_BARU });

    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL, kataSandi: SANDI_BARU });
    expect(masuk.status).toBe(201);
  });
});
