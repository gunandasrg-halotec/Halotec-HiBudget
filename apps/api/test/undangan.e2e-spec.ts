/**
 * Uji undangan dan aktivasi di atas PostgreSQL sungguhan (US-07, SRS-S09, SRS-T02):
 * tautan 72 jam sekali pakai, undangan ulang membatalkan yang lama, hanya Admin boleh
 * mengundang, dan kata sandi hanya ditetapkan pemiliknya sendiri (FR-44d, K-37).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
const JALUR = (sisa: string) => `/${AWALAN_API}/${sisa}`;
const SANDI_ADMIN = 'KataSandiAdminUji2026';
const SANDI_BARU = 'KataSandiBaruSaya2026';
const SUREL_ADMIN = 'admin@uji.halotec.co.id';
const SUREL_STAF = 'staf@uji.halotec.co.id';
const SUREL_UNDANGAN = 'baru@uji.halotec.co.id';

let wadah: StartedPostgreSqlContainer;
let app: NestFastifyApplication;
let prisma: PrismaClient;

function kukiMasuk(res: request.Response): string[] {
  const nilai = res.headers['set-cookie'];
  return Array.isArray(nilai) ? nilai : nilai ? [nilai] : [];
}

async function buatPengguna(email: string, peranKode: string, sandi?: string): Promise<string> {
  const peran = await prisma.peran.findUniqueOrThrow({ where: { code: peranKode } });
  const pengguna = await prisma.pengguna.create({
    data: {
      email,
      name: `Pengguna uji ${peranKode}`,
      scope: 'all',
      status: sandi ? 'aktif' : 'menunggu_aktivasi',
      passwordHash: sandi ? await sandikanKataSandi(sandi) : null,
    },
  });
  await prisma.penggunaPeran.create({ data: { penggunaId: pengguna.id, peranId: peran.id } });
  return pengguna.id;
}

async function masukSebagai(email: string, kataSandi: string): Promise<string[]> {
  const res = await request(app.getHttpServer())
    .post(JALUR('auth/login'))
    .send({ email, kataSandi });
  expect(res.status).toBe(201);
  return kukiMasuk(res).map((k) => k.split(';')[0] ?? '');
}

/** Mengambil token dari tautan yang dikembalikan di luar produksi. */
function tokenDari(tautan: string): string {
  return tautan.split('token=')[1] ?? '';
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
  process.env.APP_BASE_URL = 'http://localhost:5173';

  prisma = new PrismaClient({ datasources: { db: { url } } });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.setGlobalPrefix(AWALAN_API);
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

let idAdmin: string;
let idUndangan: string;
let kukiAdmin: string[];

beforeEach(async () => {
  const surel = [SUREL_ADMIN, SUREL_STAF, SUREL_UNDANGAN];
  await prisma.sesi.deleteMany();
  await prisma.undangan.deleteMany();
  await prisma.penggunaPeran.deleteMany({ where: { pengguna: { email: { in: surel } } } });
  await prisma.pengguna.deleteMany({ where: { email: { in: surel } } });

  idAdmin = await buatPengguna(SUREL_ADMIN, 'admin', SANDI_ADMIN);
  idUndangan = await buatPengguna(SUREL_UNDANGAN, 'staff_mdn');
  kukiAdmin = await masukSebagai(SUREL_ADMIN, SANDI_ADMIN);
});

describe('Undangan', () => {
  it('Admin dapat mengundang; tautan berlaku 72 jam dan hanya hash yang disimpan', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiAdmin);

    expect(res.status).toBe(201);
    const token = tokenDari(res.body.tautan as string);
    expect(token).toHaveLength(64);

    const baris = await prisma.undangan.findMany({ where: { penggunaId: idUndangan } });
    expect(baris).toHaveLength(1);
    const undangan = baris[0]!;
    expect(undangan.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    // Token mentah tidak pernah tersimpan.
    expect(undangan.tokenHash).not.toContain(token);
    expect(undangan.createdBy).toBe(idAdmin);

    const jam = (undangan.expiresAt.getTime() - Date.now()) / 3_600_000;
    expect(jam).toBeGreaterThan(71.9);
    expect(jam).toBeLessThan(72.1);
  });

  it('peran selain Admin ditolak dengan ERR-02', async () => {
    await buatPengguna(SUREL_STAF, 'staff_jkt', SANDI_ADMIN);
    const kukiStaf = await masukSebagai(SUREL_STAF, SANDI_ADMIN);

    const res = await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiStaf);

    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('tanpa sesi ditolak dengan ERR-01', async () => {
    const res = await request(app.getHttpServer()).post(JALUR(`users/${idUndangan}/invite`));
    expect(res.status).toBe(401);
    expect(res.body.kode).toBe('ERR-01');
  });

  it('mengundang ulang membatalkan tautan lama (SRS-S09)', async () => {
    const pertama = await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiAdmin);
    const kedua = await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiAdmin);

    const tokenLama = tokenDari(pertama.body.tautan as string);
    const tokenBaru = tokenDari(kedua.body.tautan as string);

    const lama = await request(app.getHttpServer()).get(JALUR(`auth/invitation/${tokenLama}`));
    expect(lama.body).toEqual({ sah: false, sebab: 'dibatalkan' });

    const baru = await request(app.getHttpServer()).get(JALUR(`auth/invitation/${tokenBaru}`));
    expect(baru.body).toMatchObject({ sah: true, email: SUREL_UNDANGAN, tujuan: 'undangan' });
  });

  it('mencatat pengiriman undangan di log audit', async () => {
    await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiAdmin);

    // Log audit tidak dapat dihapus (SRS-D05), jadi baris disaring per pengguna uji.
    const baris = await prisma.logAudit.findMany({
      where: { action: 'undangan.dikirim', entityId: idUndangan },
    });
    expect(baris).toHaveLength(1);
    expect(baris[0]!.actorUserId).toBe(idAdmin);
    expect(baris[0]!.entityId).toBe(idUndangan);
  });

  it('pengguna yang tidak ada menjawab ERR-04', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('users/00000000-0000-4000-8000-000000000000/invite'))
      .set('Cookie', kukiAdmin);
    expect(res.status).toBe(404);
    expect(res.body.kode).toBe('ERR-04');
  });
});

describe('Pemeriksaan tautan', () => {
  it('token asing dijawab tanpa membocorkan apa pun', async () => {
    const res = await request(app.getHttpServer()).get(JALUR(`auth/invitation/${'a'.repeat(64)}`));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sah: false, sebab: 'tidak-dikenal' });
  });

  it('tautan kedaluwarsa ditolak', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiAdmin);
    const token = tokenDari(res.body.tautan as string);

    await prisma.undangan.updateMany({
      where: { penggunaId: idUndangan },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const periksa = await request(app.getHttpServer()).get(JALUR(`auth/invitation/${token}`));
    expect(periksa.body).toEqual({ sah: false, sebab: 'kedaluwarsa' });
  });
});

describe('Aktivasi', () => {
  async function tokenUndangan(): Promise<string> {
    const res = await request(app.getHttpServer())
      .post(JALUR(`users/${idUndangan}/invite`))
      .set('Cookie', kukiAdmin);
    return tokenDari(res.body.tautan as string);
  }

  it('pengguna yang diundang belum dapat masuk sebelum aktivasi (SRS-S09)', async () => {
    await tokenUndangan();
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL_UNDANGAN, kataSandi: SANDI_BARU });
    expect(res.status).toBe(401);
  });

  it('menetapkan kata sandi, mengaktifkan akun, lalu dapat dipakai masuk', async () => {
    const token = await tokenUndangan();

    const aktivasi = await request(app.getHttpServer())
      .post(JALUR('auth/activate'))
      .send({ token, kataSandi: SANDI_BARU });
    expect(aktivasi.status).toBe(201);
    expect(aktivasi.body).toEqual({ aktif: true, email: SUREL_UNDANGAN });

    const pengguna = await prisma.pengguna.findUniqueOrThrow({ where: { id: idUndangan } });
    expect(pengguna.status).toBe('aktif');
    expect(pengguna.passwordHash?.startsWith('$argon2id$')).toBe(true);

    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL_UNDANGAN, kataSandi: SANDI_BARU });
    expect(masuk.status).toBe(201);
  });

  it('tautan hanya sekali pakai', async () => {
    const token = await tokenUndangan();
    await request(app.getHttpServer())
      .post(JALUR('auth/activate'))
      .send({ token, kataSandi: SANDI_BARU });

    const ulang = await request(app.getHttpServer())
      .post(JALUR('auth/activate'))
      .send({ token, kataSandi: SANDI_BARU });
    expect(ulang.status).toBe(400);
    expect(ulang.body.kode).toBe('ERR-04');

    const periksa = await request(app.getHttpServer()).get(JALUR(`auth/invitation/${token}`));
    expect(periksa.body).toEqual({ sah: false, sebab: 'sudah-dipakai' });
  });

  it('menolak kata sandi di bawah 12 karakter (SRS-S01)', async () => {
    const token = await tokenUndangan();
    const res = await request(app.getHttpServer())
      .post(JALUR('auth/activate'))
      .send({ token, kataSandi: 'pendek' });
    expect(res.status).toBe(400);

    const pengguna = await prisma.pengguna.findUniqueOrThrow({ where: { id: idUndangan } });
    expect(pengguna.passwordHash).toBeNull();
    expect(pengguna.status).toBe('menunggu_aktivasi');
  });

  it('tautan kedaluwarsa tidak dapat dipakai mengaktifkan', async () => {
    const token = await tokenUndangan();
    await prisma.undangan.updateMany({
      where: { penggunaId: idUndangan },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await request(app.getHttpServer())
      .post(JALUR('auth/activate'))
      .send({ token, kataSandi: SANDI_BARU });
    expect(res.status).toBe(400);
    expect(res.body.pesan).toMatch(/kedaluwarsa/i);
  });

  it('mencatat aktivasi di log audit dan mencabut sesi lama', async () => {
    const token = await tokenUndangan();
    await request(app.getHttpServer())
      .post(JALUR('auth/activate'))
      .send({ token, kataSandi: SANDI_BARU });

    const baris = await prisma.logAudit.findMany({
      where: { action: 'akun.diaktifkan', entityId: idUndangan },
    });
    expect(baris).toHaveLength(1);
    expect(baris[0]!.entityId).toBe(idUndangan);

    const hidup = await prisma.sesi.count({
      where: { penggunaId: idUndangan, revokedAt: null },
    });
    expect(hidup).toBe(0);
  });
});
