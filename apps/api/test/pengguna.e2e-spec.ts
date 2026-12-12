/**
 * Uji administrasi pengguna di atas PostgreSQL sungguhan (US-09, API-04, FR-44b, SRS-T02).
 *
 * Yang dibuktikan: hanya Admin dan Direktur yang boleh mengelola pengguna (uji negatif
 * untuk peran lain), surel ganda ditolak, pengguna baru lahir `menunggu_aktivasi` tanpa
 * kata sandi dan langsung menerima tautan undangan (FR-44d, K-37), perubahan peran dan
 * cakupan tercatat di `audit_log`, dan menonaktifkan menghentikan sesi saat itu juga.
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

const SANDI = 'KataSandiUjiPengguna2026';
const SUREL_ADMIN = 'admin-us09@uji.halotec.co.id';
const SUREL_DIR = 'dir-us09@uji.halotec.co.id';
const SUREL_STAF = 'staf-us09@uji.halotec.co.id';
const SUREL_BARU = 'baru-us09@uji.halotec.co.id';
const SUREL_GAF = 'gaf-us09@uji.halotec.co.id';
const SUREL_UJI = [SUREL_ADMIN, SUREL_DIR, SUREL_STAF, SUREL_BARU, SUREL_GAF];

let wadah: StartedPostgreSqlContainer;
let app: NestFastifyApplication;
let prisma: PrismaClient;

function kuki(res: request.Response): string[] {
  const nilai = res.headers['set-cookie'];
  const daftar = Array.isArray(nilai) ? nilai : nilai ? [nilai] : [];
  return daftar.map((k) => k.split(';')[0] ?? '');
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
let idStaf: string;
let kukiAdmin: string[];

beforeEach(async () => {
  await prisma.sesi.deleteMany();
  await prisma.undangan.deleteMany();
  await prisma.penggunaPeran.deleteMany({ where: { pengguna: { email: { in: SUREL_UJI } } } });
  await prisma.pengguna.deleteMany({ where: { email: { in: SUREL_UJI } } });

  idAdmin = await buatPengguna(SUREL_ADMIN, 'admin', SANDI);
  await buatPengguna(SUREL_DIR, 'dir', SANDI);
  idStaf = await buatPengguna(SUREL_STAF, 'staff_mdn', SANDI);
  kukiAdmin = await masukSebagai(SUREL_ADMIN);
});

describe('Hak akses administrasi pengguna (uji negatif, FR-44b)', () => {
  it('menolak permintaan tanpa sesi dengan ERR-01', async () => {
    const res = await request(app.getHttpServer()).get(JALUR('users'));
    expect(res.status).toBe(401);
    expect(res.body.kode).toBe('ERR-01');
  });

  it('menolak Staff Finance membaca daftar pengguna dengan ERR-02', async () => {
    const kukiStaf = await masukSebagai(SUREL_STAF);
    const res = await request(app.getHttpServer()).get(JALUR('users')).set('Cookie', kukiStaf);
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('menolak Staff Finance mengubah peran orang lain dengan ERR-02', async () => {
    const kukiStaf = await masukSebagai(SUREL_STAF);
    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idAdmin}/roles`))
      .set('Cookie', kukiStaf)
      .send({ peran: ['dir'] });

    expect(res.status).toBe(403);
    // Perannya tidak ikut berubah.
    const tetap = await prisma.penggunaPeran.findMany({
      where: { penggunaId: idAdmin },
      include: { peran: true },
    });
    expect(tetap.map((p) => p.peran.code)).toEqual(['admin']);
  });

  it('menolak peran yang punya kemampuan lain, tetapi bukan kelola pengguna', async () => {
    // GAF Manajer boleh melihat log audit dan memicu sinkronisasi, tetapi tidak
    // mengelola pengguna (matriks hak akses SRS §6.2).
    await buatPengguna(SUREL_GAF, 'gaf', SANDI);
    const kukiGaf = await masukSebagai(SUREL_GAF);

    const res = await request(app.getHttpServer()).get(JALUR('users')).set('Cookie', kukiGaf);
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('mengizinkan Direktur karena Super User (K-31)', async () => {
    const kukiDir = await masukSebagai(SUREL_DIR);
    const res = await request(app.getHttpServer()).get(JALUR('users')).set('Cookie', kukiDir);
    expect(res.status).toBe(200);
  });
});

describe('Menambah pengguna (FR-44b, FR-44d)', () => {
  it('membuat pengguna menunggu aktivasi tanpa kata sandi dan mengirim tautan undangan', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Andi Saputra', email: SUREL_BARU, peran: ['staff_jkt'], cakupan: 'jakarta' });

    expect(res.status).toBe(201);
    expect(res.body.pengguna.status).toBe('menunggu_aktivasi');
    expect(res.body.pengguna.peran).toEqual(['staff_jkt']);
    expect(res.body.pengguna.cakupan).toBe('jakarta');
    expect(res.body.undangan.tautan).toContain('token=');

    const baris = await prisma.pengguna.findUniqueOrThrow({ where: { email: SUREL_BARU } });
    // Admin tidak pernah menetapkan kata sandi (K-37).
    expect(baris.passwordHash).toBeNull();
    expect(baris.createdBy).toBe(idAdmin);

    const undangan = await prisma.undangan.findMany({ where: { penggunaId: baris.id } });
    expect(undangan).toHaveLength(1);
    expect(undangan[0]!.purpose).toBe('undangan');

    const audit = await prisma.logAudit.findMany({
      where: { entityId: baris.id, action: 'pengguna.ditambahkan' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.actorUserId).toBe(idAdmin);
    expect(audit[0]!.actorRole).toBe('admin');
  });

  it('tindakan Super User dicatat dengan penanda peran Direktur (SRS-S08)', async () => {
    const kukiDir = await masukSebagai(SUREL_DIR);

    const res = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiDir)
      .send({ nama: 'Dibuat Direktur', email: SUREL_BARU, peran: ['ama'], cakupan: 'all' });
    expect(res.status).toBe(201);

    const audit = await prisma.logAudit.findFirst({
      where: { entityId: res.body.pengguna.id as string, action: 'pengguna.ditambahkan' },
    });
    expect(audit!.actorRole).toBe('dir');
  });

  it('menolak surel yang sudah terdaftar', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Kembar', email: SUREL_STAF, peran: ['ama'], cakupan: 'all' });

    expect(res.status).toBe(400);
    expect(res.body.pesan).toContain('sudah terdaftar');
  });

  it('menyamakan huruf besar surel sehingga tetap terhitung ganda', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Kembar', email: SUREL_STAF.toUpperCase(), peran: ['ama'], cakupan: 'all' });

    expect(res.status).toBe(400);
  });

  it('menolak surel tidak sah dan peran kosong', async () => {
    const surel = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Tanpa Surel', email: 'bukan-surel', peran: ['ama'], cakupan: 'all' });
    expect(surel.status).toBe(400);

    const peran = await request(app.getHttpServer())
      .post(JALUR('users'))
      .set('Cookie', kukiAdmin)
      .send({ nama: 'Tanpa Peran', email: SUREL_BARU, peran: [], cakupan: 'all' });
    expect(peran.status).toBe(400);
  });
});

describe('Mengubah peran dan cakupan (FR-44a, FR-44b, K-30)', () => {
  it('mengubah peran dan mencatatnya di log audit', async () => {
    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/roles`))
      .set('Cookie', kukiAdmin)
      .send({ peran: ['ama'] });

    expect(res.status).toBe(200);
    expect(res.body.peran).toEqual(['ama']);

    const audit = await prisma.logAudit.findFirst({
      where: { entityId: idStaf, action: 'pengguna.peran-diubah' },
    });
    expect(audit).not.toBeNull();
    expect(audit!.before).toEqual({ peran: ['staff_mdn'] });
    expect(audit!.after).toEqual({ peran: ['ama'] });
  });

  it('mengubah cakupan dan mencatatnya di log audit', async () => {
    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/scope`))
      .set('Cookie', kukiAdmin)
      .send({ cakupan: 'jakarta' });

    expect(res.status).toBe(200);
    expect(res.body.cakupan).toBe('jakarta');

    const audit = await prisma.logAudit.findFirst({
      where: { entityId: idStaf, action: 'pengguna.cakupan-diubah' },
    });
    expect(audit!.after).toEqual({ cakupan: 'jakarta' });
  });

  it('menolak Admin mencabut peran Admin dari akunnya sendiri', async () => {
    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idAdmin}/roles`))
      .set('Cookie', kukiAdmin)
      .send({ peran: ['ama'] });

    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('menolak kode peran dan cakupan yang tidak dikenal', async () => {
    const peran = await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/roles`))
      .set('Cookie', kukiAdmin)
      .send({ peran: ['bukan-peran'] });
    expect(peran.status).toBe(400);

    const cakupan = await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/scope`))
      .set('Cookie', kukiAdmin)
      .send({ cakupan: 'surabaya' });
    expect(cakupan.status).toBe(400);
  });
});

describe('Menonaktifkan dan mengaktifkan kembali (FR-44b)', () => {
  it('menonaktifkan, mencabut sesi, dan menolak masuk sesudahnya', async () => {
    const kukiStaf = await masukSebagai(SUREL_STAF);

    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'nonaktif' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('nonaktif');

    // Sesi penyegarnya ikut dicabut.
    const sesi = await prisma.sesi.findMany({ where: { penggunaId: idStaf } });
    expect(sesi.every((s) => s.revokedAt !== null)).toBe(true);

    const perbarui = await request(app.getHttpServer())
      .post(JALUR('auth/refresh'))
      .set('Cookie', kukiStaf);
    expect(perbarui.status).toBe(401);

    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL_STAF, kataSandi: SANDI });
    expect(masuk.status).toBe(401);
  });

  it('mengaktifkan kembali pengguna yang sudah punya kata sandi menjadi aktif', async () => {
    await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'nonaktif' });

    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idStaf}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'aktif' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('aktif');

    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL_STAF, kataSandi: SANDI });
    expect(masuk.status).toBe(201);
  });

  it('mengaktifkan kembali pengguna tanpa kata sandi mengembalikannya ke menunggu aktivasi', async () => {
    const idBaru = await buatPengguna(SUREL_BARU, 'ama');

    await request(app.getHttpServer())
      .patch(JALUR(`users/${idBaru}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'nonaktif' });

    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idBaru}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'aktif' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('menunggu_aktivasi');
  });

  it('menolak Admin menonaktifkan akunnya sendiri', async () => {
    const res = await request(app.getHttpServer())
      .patch(JALUR(`users/${idAdmin}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'nonaktif' });

    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('menonaktifkan ikut membatalkan tautan undangan yang masih hidup', async () => {
    const idBaru = await buatPengguna(SUREL_BARU, 'ama');
    await request(app.getHttpServer())
      .post(JALUR(`users/${idBaru}/invite`))
      .set('Cookie', kukiAdmin);

    await request(app.getHttpServer())
      .patch(JALUR(`users/${idBaru}/status`))
      .set('Cookie', kukiAdmin)
      .send({ status: 'nonaktif' });

    const undangan = await prisma.undangan.findMany({ where: { penggunaId: idBaru } });
    expect(undangan).toHaveLength(1);
    expect(undangan[0]!.revokedAt).not.toBeNull();
  });
});

describe('Daftar pengguna dan peringatan peran kosong (FR-44b)', () => {
  it('menyebut peran yang tidak dipegang pengguna aktif mana pun', async () => {
    const res = await request(app.getHttpServer()).get(JALUR('users')).set('Cookie', kukiAdmin);

    expect(res.status).toBe(200);
    const kosong = res.body.peranTanpaPenggunaAktif as string[];
    // Admin, Direktur, dan Staff Medan diisi oleh pengguna uji yang aktif.
    expect(kosong).not.toContain('admin');
    expect(kosong).not.toContain('dir');
    expect(kosong).not.toContain('staff_mdn');
    // GAF Manajer tidak dipegang siapa pun pada basis data uji ini.
    expect(kosong).toContain('gaf');
  });

  it('menandai pengguna yang tautan undangannya masih hidup', async () => {
    const idBaru = await buatPengguna(SUREL_BARU, 'ama');
    await request(app.getHttpServer())
      .post(JALUR(`users/${idBaru}/invite`))
      .set('Cookie', kukiAdmin);

    const res = await request(app.getHttpServer()).get(JALUR('users')).set('Cookie', kukiAdmin);
    const baris = (res.body.pengguna as { id: string; undanganMenunggu: boolean }[]).find(
      (p) => p.id === idBaru,
    );
    expect(baris?.undanganMenunggu).toBe(true);
  });
});

describe('Setel ulang kata sandi dari layar admin (FR-44d, K-37)', () => {
  it('mengirim tautan setel ulang, bukan kata sandi', async () => {
    const res = await request(app.getHttpServer())
      .post(JALUR(`users/${idStaf}/reset-password`))
      .set('Cookie', kukiAdmin);

    expect(res.status).toBe(200);
    expect(res.body.tautan).toContain('token=');

    const undangan = await prisma.undangan.findMany({ where: { penggunaId: idStaf } });
    expect(undangan).toHaveLength(1);
    expect(undangan[0]!.purpose).toBe('setel_ulang');
    expect(undangan[0]!.createdBy).toBe(idAdmin);

    // Kata sandi lama belum berubah: yang berganti hanya hak memakai tautan.
    const masuk = await request(app.getHttpServer())
      .post(JALUR('auth/login'))
      .send({ email: SUREL_STAF, kataSandi: SANDI });
    expect(masuk.status).toBe(201);
  });

  it('menolak Staff Finance meminta tautan setel ulang untuk orang lain', async () => {
    const kukiStaf = await masukSebagai(SUREL_STAF);
    const res = await request(app.getHttpServer())
      .post(JALUR(`users/${idAdmin}/reset-password`))
      .set('Cookie', kukiStaf);

    expect(res.status).toBe(403);
  });
});
