/**
 * Uji perkakas data uji US-68 di atas PostgreSQL sungguhan (SRS-T02).
 * Menjalankan migrasi, seed peran, lalu `seed:jurnal` dari berkas ekspor nyata,
 * dan memeriksa isi basis data yang dihasilkan.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { PrismaClient, Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const AKAR_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let wadah: StartedPostgreSqlContainer;
let prisma: PrismaClient;

function jalankan(perintah: string, argumen: string[], urlBasisData: string): void {
  execFileSync(perintah, argumen, {
    cwd: AKAR_API,
    env: { ...process.env, DATABASE_URL: urlBasisData, NODE_ENV: 'test' },
    stdio: 'pipe',
  });
}

beforeAll(async () => {
  wadah = await new PostgreSqlContainer('postgres:17-alpine')
    .withDatabase('hibudget')
    .withUsername('hibudget')
    .withPassword('hibudget')
    .start();

  const url = wadah.getConnectionUri();
  jalankan('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], url);
  jalankan('pnpm', ['exec', 'tsx', 'prisma/seed-jurnal.ts'], url);

  prisma = new PrismaClient({ datasources: { db: { url } } });
}, 300_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await wadah?.stop();
});

describe('seed:jurnal (US-68)', () => {
  it('mengisi daftar akun lengkap dari COA', async () => {
    expect(await prisma.akun.count()).toBe(197);
    expect(await prisma.kelompokAkun.count()).toBeGreaterThan(10);

    const piutang = await prisma.akun.findUnique({ where: { code: '1-12100' } });
    expect(piutang?.type).toBe('asset');
  });

  it('menandai lokasi akun kas kantor Medan dan Jakarta (ENT-05)', async () => {
    const medan = await prisma.akun.findUnique({ where: { code: '1-11120' } });
    const jakarta = await prisma.akun.findUnique({ where: { code: '1-11130' } });
    expect(medan?.location).toBe('medan');
    expect(jakarta?.location).toBe('jakarta');
  });

  it('membuat tahun anggaran 2026 beserta kas awal', async () => {
    const tahun = await prisma.tahunAnggaran.findUnique({ where: { year: 2026 } });
    expect(tahun).not.toBeNull();
    expect(new Prisma.Decimal(tahun!.openingCash).greaterThan(0)).toBe(true);
  });

  it('mencatat satu kali jalannya impor yang selesai (ENT-25)', async () => {
    const jalan = await prisma.sinkronisasiRun.findMany();
    expect(jalan).toHaveLength(1);
    expect(jalan[0]!.status).toBe('selesai');
    expect(jalan[0]!.source).toBe('csv');
    expect(jalan[0]!.finishedAt).not.toBeNull();
  });

  it('mengisi realisasi, invoice, penerimaan, saldo bank, dan piutang', async () => {
    expect(await prisma.realisasiAkunBulan.count()).toBeGreaterThan(100);
    expect(await prisma.realisasiInvoice.count()).toBeGreaterThan(50);
    expect(await prisma.realisasiPenerimaan.count()).toBeGreaterThan(50);
    expect(await prisma.realisasiSaldoBank.count()).toBeGreaterThan(10);
    expect(await prisma.piutangTerbuka.count()).toBe(6);
  });

  it('menyimpan piutang terbuka per pelanggan, bukan per invoice (ENT-32)', async () => {
    const piutang = await prisma.piutangTerbuka.findMany();
    expect(piutang.every((p) => p.granularity === 'customer')).toBe(true);
    expect(piutang.every((p) => p.invoiceNumber === null)).toBe(true);

    const total = piutang.reduce(
      (jumlah, p) => jumlah.plus(new Prisma.Decimal(p.outstanding)),
      new Prisma.Decimal(0),
    );
    expect(total.toFixed(2)).toBe('3918015371.58');
  });

  it('menyimpan hutang & kewajiban terbuka dari neraca karena umur hutang kosong (ENT-33, US-39)', async () => {
    const hutang = await prisma.hutangTerbuka.findMany({
      include: { akun: { select: { code: true } } },
      orderBy: { akun: { code: 'asc' } },
    });
    expect(hutang.every((h) => h.sourceKind === 'neraca')).toBe(true);
    expect(hutang.every((h) => h.accountId !== null && h.supplier === null)).toBe(true);
    expect(hutang.every((h) => h.snapshotDate.toISOString().startsWith('2026-11-30'))).toBe(true);
    // Hanya akun daun: kelompok 2-14000/2-18000 dan pinjaman 2-23000 tidak ikut.
    expect(hutang.map((h) => h.akun!.code)).toEqual([
      '2-14100',
      '2-14200',
      '2-15000',
      '2-17000',
      '2-18100',
      '2-18200',
      '2-18500',
    ]);
    const total = hutang.reduce(
      (jumlah, h) => jumlah.plus(new Prisma.Decimal(h.outstanding)),
      new Prisma.Decimal(0),
    );
    expect(total.toFixed(2)).toBe('2372813901.87');
  });

  it('realisasi bulanan pendapatan bernilai positif pada tanda alaminya', async () => {
    const pendapatan = await prisma.realisasiAkunBulan.findMany({
      where: { akun: { type: 'revenue' } },
      take: 20,
    });
    expect(pendapatan.length).toBeGreaterThan(0);
    const total = pendapatan.reduce(
      (jumlah, r) => jumlah.plus(new Prisma.Decimal(r.amount)),
      new Prisma.Decimal(0),
    );
    expect(total.greaterThan(0)).toBe(true);
  });

  it('dapat dijalankan ulang tanpa menggandakan data', async () => {
    jalankan('pnpm', ['exec', 'tsx', 'prisma/seed-jurnal.ts'], wadah.getConnectionUri());

    expect(await prisma.akun.count()).toBe(197);
    expect(await prisma.sinkronisasiRun.count()).toBe(1);
    expect(await prisma.piutangTerbuka.count()).toBe(6);
    expect(await prisma.hutangTerbuka.count()).toBe(7);
  }, 180_000);
});
