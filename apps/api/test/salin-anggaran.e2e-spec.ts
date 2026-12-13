/** US-25 — API-16 salin dari anggaran atau realisasi tahun lalu (FR-12). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let dok27: string;
let autogate: string;
let listrik: string;
let lama: string;
let baru: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string, isActive = true) =>
    l.prisma.akun.create({ data: { code, name, type: type as never, isActive } }).then((a) => a.id);
  autogate = await buat('4-10000', 'Autogate System Sales', 'revenue');
  listrik = await buat('6-60101', 'Listrik Kantor', 'opex');
  lama = await buat('6-69999', 'Akun Lama', 'opex', false);
  baru = await buat('6-60300', 'Internet', 'opex');
  const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'ditutup' } });
  const dok26 = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t26.id, version: 1, status: 'ditutup' },
  });
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
    })
  ).id;
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [
      { annualBudgetId: dok26.id, accountId: autogate, category: 'leads', month: 1, amount: '100' },
      {
        annualBudgetId: dok26.id,
        accountId: autogate,
        category: 'contracted',
        month: 2,
        amount: '200',
      },
      { annualBudgetId: dok26.id, accountId: listrik, month: 1, amount: '30' },
      { annualBudgetId: dok26.id, accountId: lama, month: 1, amount: '5' },
      // Nilai tahun ini yang akan ditimpa.
      { annualBudgetId: dok27, accountId: baru, month: 6, amount: '999' },
    ],
  });
  const run = await l.prisma.sinkronisasiRun.create({
    data: { source: 'mcp' },
  });
  await l.prisma.realisasiAkunBulan.createMany({
    data: [
      {
        fiscalYearId: t26.id,
        accountId: autogate,
        month: 3,
        amount: '700',
        source: 'mcp',
        syncRunId: run.id,
      },
      {
        fiscalYearId: t26.id,
        accountId: listrik,
        month: 3,
        amount: '40',
        source: 'mcp',
        syncRunId: run.id,
      },
    ],
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-16 salin dari tahun lalu', () => {
  it('konfirmasi penimpaan wajib', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/copy-from', { sumber: 'anggaran' });
    expect(res.status).toBe(400);
  });

  it('staf tidak dapat menyalin (ERR-02)', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).post('annual/2027/copy-from', {
      sumber: 'anggaran',
      timpa: true,
    });
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('menyalin anggaran tahun lalu: kategori ikut, akun nonaktif dilewati, nilai lama ditimpa', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/copy-from', {
      sumber: 'anggaran',
      timpa: true,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ dariTahun: 2026, akun: 2, baris: 3, total: '330.00' });
    expect(res.body.dilewati).toEqual(['6-69999']);
    const baris = await l.prisma.barisAnggaranTahunan.findMany({
      where: { annualBudgetId: dok27 },
      orderBy: [{ month: 'asc' }],
    });
    expect(baris.map((b) => [b.month, b.category, b.amount.toFixed(0)])).toEqual([
      [1, 'leads', '100'],
      [1, null, '30'],
      [2, 'contracted', '200'],
    ]);
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.disalin' },
    });
    expect(audit.summary).toContain('Menyalin anggaran 2026');
    expect(audit.before).toMatchObject({ baris: 1, total: '999.00' });
  });

  it('menyalin realisasi: pendapatan masuk kategori Berkontrak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/copy-from', {
      sumber: 'realisasi',
      timpa: true,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ akun: 2, baris: 2, total: '740.00' });
    const pendapatan = await l.prisma.barisAnggaranTahunan.findFirstOrThrow({
      where: { annualBudgetId: dok27, accountId: autogate },
    });
    expect(pendapatan).toMatchObject({ category: 'contracted', month: 3 });
  });

  it('dokumen yang diajukan menolak salinan (ERR-03)', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dok27 }, data: { status: 'diajukan' } });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/copy-from', {
      sumber: 'anggaran',
      timpa: true,
    });
    expect(res.status).toBe(409);
    await l.prisma.anggaranTahunan.update({ where: { id: dok27 }, data: { status: 'draf' } });
  });

  it('tahun sebelumnya yang tidak ada menjawab 404', async () => {
    const t = await l.prisma.tahunAnggaran.create({ data: { year: 2029, status: 'penyusunan' } });
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2029/copy-from', {
      sumber: 'anggaran',
      timpa: true,
    });
    expect(res.status).toBe(404);
  });
});
