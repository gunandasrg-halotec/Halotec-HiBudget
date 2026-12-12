/**
 * Uji migrasi dan data awal pada PostgreSQL sungguhan (Testcontainers, SRS-T02).
 *
 * Kriteria penerimaan US-02: `prisma migrate deploy` dan seed berjalan ulang tanpa galat.
 * Karena itu seed dijalankan dua kali dan jumlah barisnya diperiksa.
 *
 * Membutuhkan Docker yang hidup. Bila Docker tidak tersedia, uji ini gagal — itu disengaja,
 * sebab basis data adalah bagian dari kriteria penerimaan cerita ini.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { PrismaClient } from '@prisma/client';

const AKAR_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRISMA = path.join(AKAR_API, 'node_modules', '.bin', 'prisma');
const TSX = path.join(AKAR_API, 'node_modules', '.bin', 'tsx');

describe('Migrasi dan data awal (US-02)', () => {
  let wadah: StartedPostgreSqlContainer;
  let prisma: PrismaClient;
  let alamat: string;

  function jalankan(perintah: string, argumen: string[]): void {
    execFileSync(perintah, argumen, {
      cwd: AKAR_API,
      env: { ...process.env, DATABASE_URL: alamat },
      stdio: 'pipe',
    });
  }

  beforeAll(async () => {
    wadah = await new PostgreSqlContainer('postgres:17-alpine')
      .withDatabase('hibudget')
      .withUsername('hibudget')
      .withPassword('hibudget')
      .start();

    alamat = `${wadah.getConnectionUri()}?schema=public`;

    jalankan(PRISMA, ['migrate', 'deploy']);
    jalankan(TSX, ['prisma/seed.ts']);

    prisma = new PrismaClient({ datasourceUrl: alamat });
  }, 300_000);

  afterAll(async () => {
    await prisma?.$disconnect();
    await wadah?.stop();
  }, 120_000);

  it('membuat tujuh peran dengan Direktur sebagai Super User (ENT-02, K-08, K-31)', async () => {
    const peran = await prisma.peran.findMany({ orderBy: { sort: 'asc' } });
    expect(peran).toHaveLength(7);
    expect(peran.map((p) => p.code)).toEqual([
      'dir',
      'gaf',
      'amf',
      'ama',
      'staff_mdn',
      'staff_jkt',
      'admin',
    ]);
    expect(peran.filter((p) => p.isSuper).map((p) => p.code)).toEqual(['dir']);
  });

  it('membuat satu pengguna Admin tanpa kata sandi, menunggu aktivasi (FR-44d, SRS-S09)', async () => {
    const admin = await prisma.pengguna.findUniqueOrThrow({
      where: { email: 'admin@halotec.co.id' },
      include: { peran: { include: { peran: true } } },
    });

    expect(admin.passwordHash).toBeNull();
    expect(admin.status).toBe('menunggu_aktivasi');
    expect(admin.scope).toBe('all');
    expect(admin.peran.map((p) => p.peran.code)).toEqual(['admin']);
  });

  it('menjalankan migrasi dan seed ulang tanpa menggandakan baris', async () => {
    jalankan(PRISMA, ['migrate', 'deploy']);
    jalankan(TSX, ['prisma/seed.ts']);

    expect(await prisma.peran.count()).toBe(7);
    expect(await prisma.pengguna.count()).toBe(1);
    expect(await prisma.penggunaPeran.count()).toBe(1);
  }, 120_000);

  it('menolak surel ganda pada tabel pengguna (FR-44b)', async () => {
    await expect(
      prisma.pengguna.create({
        data: { email: 'admin@halotec.co.id', name: 'Ganda', scope: 'all' },
      }),
    ).rejects.toThrow();
  });
});
