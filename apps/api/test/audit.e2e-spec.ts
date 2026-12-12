/**
 * Uji log audit di atas PostgreSQL sungguhan (US-12, API-36, FR-45, NFR-03, SRS-T02).
 *
 * Yang dibuktikan: setiap tulis dokumen menghasilkan satu baris; `UPDATE` dan `DELETE`
 * pada `audit_log` ditolak **basis data**, bukan hanya aplikasi (SRS-D05); pembacaannya
 * tersaring dan berhalaman; dan hanya peran berhak yang boleh membacanya (SRS §6.2).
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
const JALUR = (sisa: string) => `/${AWALAN_API}/${sisa}`;

const SANDI = 'KataSandiUjiAudit2026';
const SUREL_ADMIN = 'admin-us12@uji.halotec.co.id';
const SUREL_GAF = 'gaf-us12@uji.halotec.co.id';
const SUREL_STAF = 'staf-us12@uji.halotec.co.id';
const SUREL_BARU = 'baru-us12@uji.halotec.co.id';
const SUREL_UJI = [SUREL_ADMIN, SUREL_GAF, SUREL_STAF, SUREL_BARU];

let wadah: StartedPostgreSqlContainer;
let app: NestFastifyApplication;
let prisma: PrismaClient;

function kuki(res: request.Response): string[] {
  const nilai = res.headers['set-cookie'];
  const daftar = Array.isArray(nilai) ? nilai : nilai ? [nilai] : [];
  return daftar.map((k) => k.split(';')[0] ?? '');
}

async function buatPengguna(email: string, peranKode: string): Promise<string> {
  const peran = await prisma.peran.findUniqueOrThrow({ where: { code: peranKode } });
  const pengguna = await prisma.pengguna.create({
    data: {
      email,
      name: `Pengguna uji ${peranKode}`,
      scope: 'all',
      status: 'aktif',
      passwordHash: await sandikanKataSandi(SANDI),
    },
  });
  await prisma.penggunaPeran.create({ data: { penggunaId: pengguna.id, peranId: peran.id } });
  return pengguna.id;
}

async function masukSebagai(email: string): Promise<string[]> {
  const res = await request(app.getHttpServer())
    .post(JALUR('auth/login'))
    .send({ email, kataSandi: SANDI });
  expect(res.status).toBe(201);
  return kuki(res);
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
let kukiAdmin: string[];

beforeEach(async () => {
  await prisma.sesi.deleteMany();
  await prisma.undangan.deleteMany();
  await prisma.penggunaPeran.deleteMany({ where: { pengguna: { email: { in: SUREL_UJI } } } });
  await prisma.pengguna.deleteMany({ where: { email: { in: SUREL_UJI } } });

  idAdmin = await buatPengguna(SUREL_ADMIN, 'admin');
  await buatPengguna(SUREL_GAF, 'gaf');
  await buatPengguna(SUREL_STAF, 'staff_mdn');
  kukiAdmin = await masukSebagai(SUREL_ADMIN);
});

describe('audit_log hanya menerima INSERT (SRS-D05, NFR-03)', () => {
  it('UPDATE ditolak basis data', async () => {
    const baris = await prisma.logAudit.findFirstOrThrow({ orderBy: { at: 'desc' } });

    await expect(
      prisma.$executeRaw`UPDATE "audit_log" SET "summary" = 'diubah' WHERE "id" = ${baris.id}::uuid`,
    ).rejects.toThrow(/hanya menerima INSERT/);

    const sesudah = await prisma.logAudit.findUniqueOrThrow({ where: { id: baris.id } });
    expect(sesudah.summary).toBe(baris.summary);
  });

  it('DELETE ditolak basis data', async () => {
    const sebelum = await prisma.logAudit.count();
    const baris = await prisma.logAudit.findFirstOrThrow({ orderBy: { at: 'desc' } });

    await expect(
      prisma.$executeRaw`DELETE FROM "audit_log" WHERE "id" = ${baris.id}::uuid`,
    ).rejects.toThrow(/hanya menerima INSERT/);

    expect(await prisma.logAudit.count()).toBe(sebelum);
  });

  it('DELETE tanpa syarat pun ditolak, sehingga log tidak dapat dikosongkan', async () => {
    const sebelum = await prisma.logAudit.count();
    expect(sebelum).toBeGreaterThan(0);

    await expect(prisma.$executeRaw`DELETE FROM "audit_log"`).rejects.toThrow(
      /hanya menerima INSERT/,
    );
    expect(await prisma.logAudit.count()).toBe(sebelum);
  });

  it('tidak ada titik akhir yang menulis, mengubah, atau menghapus log audit', async () => {
    for (const metode of ['post', 'patch', 'delete'] as const) {
      const res = await request(app.getHttpServer())
        [metode](JALUR('audit'))
        .set('Cookie', kukiAdmin);
      expect(res.status, metode).toBe(404);
    }
  });
});

describe('setiap tulis dokumen menghasilkan satu baris (SRS-A05)', () => {
  it('menambah pengguna menulis tepat satu baris audit', async () => {
    const sebelum = await prisma.logAudit.count({ where: { action: 'pengguna.ditambahkan' } });

    const res = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Andi Saputra', email: SUREL_BARU, peran: ['ama'], cakupan: 'all' });
    expect(res.status).toBe(201);

    const baris = await prisma.logAudit.findMany({
      where: { action: 'pengguna.ditambahkan', entityId: res.body.pengguna.id as string },
    });
    expect(baris).toHaveLength(1);
    expect(await prisma.logAudit.count({ where: { action: 'pengguna.ditambahkan' } })).toBe(
      sebelum + 1,
    );
  });

  it('tindakan yang ditolak tidak meninggalkan baris audit', async () => {
    const sebelum = await prisma.logAudit.count({ where: { action: 'pengguna.ditambahkan' } });

    // Surel ganda: ditolak sebelum apa pun ditulis.
    const res = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Kembar', email: SUREL_GAF, peran: ['ama'], cakupan: 'all' });
    expect(res.status).toBe(400);

    expect(await prisma.logAudit.count({ where: { action: 'pengguna.ditambahkan' } })).toBe(
      sebelum,
    );
  });
});

describe('API-36 GET /audit', () => {
  it('membaca log dari yang terbaru beserta nama pelakunya', async () => {
    const res = await request(app.getHttpServer()).get(JALUR('audit')).set('Cookie', kukiAdmin);

    expect(res.status).toBe(200);
    const baris = res.body.baris as { waktu: string; pelaku: { nama: string } | null }[];
    expect(baris.length).toBeGreaterThan(0);

    const waktu = baris.map((b) => Date.parse(b.waktu));
    expect([...waktu].sort((a, b) => b - a)).toEqual(waktu);

    const masuk = baris.find((b) => b.pelaku?.nama === 'Pengguna uji admin');
    expect(masuk).toBeDefined();
  });

  it('menyaring menurut entitas', async () => {
    const res = await request(app.getHttpServer())
      .get(JALUR('audit'))
      .query({ entity: 'user' })
      .set('Cookie', kukiAdmin);

    expect(res.status).toBe(200);
    const entitas = (res.body.baris as { entitas: string }[]).map((b) => b.entitas);
    expect(entitas.length).toBeGreaterThan(0);
    expect(new Set(entitas)).toEqual(new Set(['user']));
  });

  it('menyaring menurut rentang waktu', async () => {
    const besok = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const kosong = await request(app.getHttpServer())
      .get(JALUR('audit'))
      .query({ from: besok })
      .set('Cookie', kukiAdmin);

    expect(kosong.status).toBe(200);
    expect(kosong.body.baris).toHaveLength(0);
    expect(kosong.body.berikutnya).toBeNull();
  });

  it('berhalaman dengan kursor tanpa mengulang baris', async () => {
    const pertama = await request(app.getHttpServer())
      .get(JALUR('audit'))
      .query({ limit: 1 })
      .set('Cookie', kukiAdmin);

    expect(pertama.status).toBe(200);
    expect(pertama.body.baris).toHaveLength(1);
    expect(pertama.body.berikutnya).not.toBeNull();

    const kedua = await request(app.getHttpServer())
      .get(JALUR('audit'))
      .query({ limit: 1, cursor: pertama.body.berikutnya as string })
      .set('Cookie', kukiAdmin);

    expect(kedua.status).toBe(200);
    expect(kedua.body.baris[0].id).not.toBe(pertama.body.baris[0].id);
  });

  it('menolak saringan yang tidak sah', async () => {
    const waktu = await request(app.getHttpServer())
      .get(JALUR('audit'))
      .query({ from: 'bukan-tanggal' })
      .set('Cookie', kukiAdmin);
    expect(waktu.status).toBe(400);

    const batas = await request(app.getHttpServer())
      .get(JALUR('audit'))
      .query({ limit: 9999 })
      .set('Cookie', kukiAdmin);
    expect(batas.status).toBe(400);
  });
});

describe('hak membaca log audit (SRS §6.2)', () => {
  it('GAF Manajer boleh membaca', async () => {
    const kukiGaf = await masukSebagai(SUREL_GAF);
    const res = await request(app.getHttpServer()).get(JALUR('audit')).set('Cookie', kukiGaf);
    expect(res.status).toBe(200);
  });

  it('Staff Finance ditolak dengan ERR-02', async () => {
    const kukiStaf = await masukSebagai(SUREL_STAF);
    const res = await request(app.getHttpServer()).get(JALUR('audit')).set('Cookie', kukiStaf);
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('tanpa sesi ditolak dengan ERR-01', async () => {
    const res = await request(app.getHttpServer()).get(JALUR('audit'));
    expect(res.status).toBe(401);
    expect(res.body.kode).toBe('ERR-01');
  });

  it('peristiwa tanpa pelaku tetap tercatat dan terbaca', async () => {
    // Percobaan masuk dengan surel tak dikenal: tidak ada sesi, tetap tercatat (SRS-S04).
    await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: 'entah@uji.halotec.co.id', kataSandi: 'KataSandiApaSajaUji2026' });

    const res = await request(app.getHttpServer()).get(JALUR('audit')).set('Cookie', kukiAdmin);
    const tanpaPelaku = (res.body.baris as { pelaku: unknown }[]).filter((b) => b.pelaku === null);
    expect(tanpaPelaku.length).toBeGreaterThan(0);
    expect(idAdmin).toBeTruthy();
  });
});
