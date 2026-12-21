/**
 * US-89 — form Tambah proyek dengan nilai proyek per bulan (opsional) dan ringkasan kategori
 * tanpa kolom anggaran/selisih (Sprint 14).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let akun: string;
let dok: string;

const bulan = (jan: string, jul: string) =>
  Array.from({ length: 12 }, (_, i) => (i === 0 ? jan : i === 6 ? jul : '0'));

beforeAll(async () => {
  l = await siapkanLingkungan();
  akun = (
    await l.prisma.akun.create({
      data: { code: '4-10000', name: 'Autogate Sales', type: 'revenue' },
    })
  ).id;
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dok = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf', salesTarget: '1000' },
    })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-89 tambah proyek dengan nilai', () => {
  it('tanpa nilai: proyek bernilai 0 dan proyeksi bernilai 0', async () => {
    const amf = await masukSebagai(l, 'amf');
    const r = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Tanpa Nilai',
      category: 'contracted',
      revenueAccountId: akun,
    });
    expect(r.status).toBe(201);
    expect(r.body.nilai).toBe('0.00');
    const s = await l.prisma.barisAnggaranTahunan.aggregate({
      where: { annualBudgetId: dok },
      _sum: { amount: true },
    });
    expect(Number(s._sum.amount ?? 0)).toBe(0);
  });

  it('dengan nilai: nilai proyek tersimpan dan proyeksi dibangun dalam transaksi yang sama', async () => {
    const amf = await masukSebagai(l, 'amf');
    const r = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Dengan Nilai',
      category: 'contracted',
      revenueAccountId: akun,
      bulan: bulan('100', '250'),
    });
    expect(r.status).toBe(201);
    expect(r.body.nilai).toBe('350.00');
    expect(r.body.bulan[0]).toBe('100.00');
    const s = await l.prisma.barisAnggaranTahunan.aggregate({
      where: { annualBudgetId: dok, accountId: akun, category: 'contracted' },
      _sum: { amount: true },
    });
    expect(s._sum.amount?.toFixed(2)).toBe('350.00');
  });

  it('Leads dengan nilai: tersimpan tetapi tidak diproyeksikan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const sebelum = await l.prisma.barisAnggaranTahunan.count({ where: { annualBudgetId: dok } });
    const r = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Prospek',
      category: 'leads',
      revenueAccountId: akun,
      bulan: bulan('500', '0'),
    });
    expect(r.body.nilai).toBe('500.00');
    expect(await l.prisma.barisAnggaranTahunan.count({ where: { annualBudgetId: dok } })).toBe(
      sebelum,
    );
  });

  it('nilai negatif atau jumlah bulan salah ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const dasar = {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Salah',
      category: 'leads',
      revenueAccountId: akun,
    };
    const a = await minta(l, amf.kuki).post('projects', { ...dasar, bulan: bulan('-1', '0') });
    expect(a.status).toBe(400);
    const b = await minta(l, amf.kuki).post('projects', { ...dasar, bulan: ['1', '2'] });
    expect(b.status).toBe(400);
  });

  it('ringkasan kategori hanya jumlah proyek dan nilai proyek (tanpa anggaran kategori/selisih)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const r = await minta(l, amf.kuki).get('projects?year=2027');
    const c = r.body.ringkasan.find((x: { category: string }) => x.category === 'contracted');
    expect(c).toMatchObject({ category: 'contracted', jumlahProyek: 2, nilaiProyek: '350.00' });
    expect(r.body.target).toBe('1000.00');
  });

  it('audit proyek.ditambah mencatat nilai awal', async () => {
    const baris = await l.prisma.logAudit.findFirst({
      where: { action: 'proyek.ditambah', summary: { contains: 'Dengan Nilai' } },
    });
    expect((baris?.after as { nilaiProyek?: string } | null)?.nilaiProyek).toBe('350.00');
  });
});
