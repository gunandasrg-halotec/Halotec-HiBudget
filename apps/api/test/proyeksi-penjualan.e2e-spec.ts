/**
 * US-86 — rencana penjualan bulanan adalah proyeksi nilai proyek (ENT-09 → ENT-15), ditulis ulang
 * dari awal dalam transaksi yang sama (FR-04a, BR-10, BR-11, K-26; Sprint 14 keputusan 4, 9, 12, 16).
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
let akunA: string;
let akunB: string;
let idProyek: string;
let tahun27: string;
let dok27: string;
let dok26: string;

const bulanan = (jan: string, jul: string) =>
  Array.from({ length: 12 }, (_, i) => (i === 0 ? jan : i === 6 ? jul : '0'));

async function proyeksi(akun: string, kategori: string, bulan: number): Promise<string> {
  const b = await l.prisma.barisAnggaranTahunan.findFirst({
    where: { annualBudgetId: dok27, accountId: akun, category: kategori as never, month: bulan },
  });
  return (b?.amount ?? 0).toString();
}

async function totalProyeksi(akun?: string): Promise<string> {
  const s = await l.prisma.barisAnggaranTahunan.aggregate({
    where: { annualBudgetId: dok27, ...(akun ? { accountId: akun } : {}) },
    _sum: { amount: true },
  });
  return s._sum.amount?.toFixed(2) ?? '0.00';
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  akunA = (
    await l.prisma.akun.create({
      data: { code: '4-10000', name: 'Autogate Sales', type: 'revenue' },
    })
  ).id;
  akunB = (
    await l.prisma.akun.create({
      data: { code: '4-20000', name: 'Software Sales', type: 'revenue' },
    })
  ).id;
  const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'ditutup' } });
  dok26 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t26.id, version: 1, status: 'ditutup' },
    })
  ).id;
  await l.prisma.barisAnggaranTahunan.create({
    data: {
      annualBudgetId: dok26,
      accountId: akunA,
      category: 'contracted',
      month: 1,
      amount: '77',
    },
  });
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  tahun27 = t27.id;
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
    })
  ).id;
  const amf = await masukSebagai(l, 'amf');
  const p = await minta(l, amf.kuki).post('projects', {
    year: 2027,
    client: 'UJI',
    projectType: 'Lainnya',
    name: 'Autogate Terminal K',
    category: 'leads',
    revenueAccountId: akunA,
  });
  idProyek = p.body.id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-86 proyeksi penjualan dari nilai proyek', () => {
  it('Leads tidak diproyeksikan: nilai Leads tidak masuk baris penjualan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: bulanan('200000000', '400000000'),
    });
    expect(res.status).toBe(200);
    expect(res.body.nilai).toBe('600000000.00');
    expect(await proyeksi(akunA, 'leads', 1)).toBe('0');
    expect(await totalProyeksi()).toBe('0.00');
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idProyek, action: 'proyek.nilai_diubah' },
    });
    expect(audit.summary).toContain('Mengubah nilai proyek');
    expect(audit.summary).toContain('0.00 → 600000000.00');
  });

  it('Leads → Berkontrak menambah nilai ke proyeksi bulan demi bulan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'contracted',
    });
    expect(res.status).toBe(200);
    expect(await proyeksi(akunA, 'contracted', 1)).toBe('200000000');
    expect(await proyeksi(akunA, 'contracted', 7)).toBe('400000000');
    expect(await totalProyeksi()).toBe('600000000.00');
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idProyek, action: 'proyek.kategori_diubah' },
    });
    expect(audit.after).toMatchObject({ category: 'contracted', akun: '4-10000' });
  });

  it('Berkontrak → Committed Work memindahkan nilai; kembali ke Leads menghapusnya', async () => {
    const amf = await masukSebagai(l, 'amf');
    const api = minta(l, amf.kuki);
    await api.patch(`projects/${idProyek}/category`, { year: 2027, category: 'committed' });
    expect(await proyeksi(akunA, 'contracted', 1)).toBe('0');
    expect(await proyeksi(akunA, 'committed', 1)).toBe('200000000');
    expect(await totalProyeksi()).toBe('600000000.00');
    await api.patch(`projects/${idProyek}/category`, { year: 2027, category: 'leads' });
    expect(await totalProyeksi()).toBe('0.00');
    await api.patch(`projects/${idProyek}/category`, { year: 2027, category: 'contracted' });
    expect(await totalProyeksi()).toBe('600000000.00');
  });

  it('ditulis ulang dari awal: baris penjualan yang tidak berasal dari proyek hilang', async () => {
    await l.prisma.barisAnggaranTahunan.create({
      data: {
        annualBudgetId: dok27,
        accountId: akunB,
        category: 'contracted',
        month: 3,
        amount: '999',
      },
    });
    const amf = await masukSebagai(l, 'amf');
    await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: bulanan('200000000', '400000000'),
    });
    expect(await totalProyeksi(akunB)).toBe('0.00');
    expect(await totalProyeksi()).toBe('600000000.00');
  });

  it('mengganti akun memindahkan nilainya ke akun baru', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}`, { revenueAccountId: akunB });
    expect(res.status).toBe(200);
    expect(await proyeksi(akunA, 'contracted', 1)).toBe('0');
    expect(await proyeksi(akunB, 'contracted', 1)).toBe('200000000');
    expect(await totalProyeksi()).toBe('600000000.00');
  });

  it('Laba Rugi dan Anggaran Kas B2 mengikuti nilai proyek', async () => {
    const amf = await masukSebagai(l, 'amf');
    const lr = await minta(l, amf.kuki).get('annual/2027/income-statement');
    expect(lr.body.pendapatan.total.total).toBe('600000000.00');
    const kas = await minta(l, amf.kuki).get('annual/2027/cash');
    if (kas.status === 200) {
      const teks = JSON.stringify(kas.body);
      expect(teks).toContain('Nilai proyek kategori');
      expect(teks).not.toContain('Target penjualan');
    }
  });

  it('proyek baru dapat diisi dan ikut ke proyeksi', async () => {
    const amf = await masukSebagai(l, 'amf');
    const baru = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Proyek Committed',
      category: 'committed',
      revenueAccountId: akunA,
    });
    const id = baru.body.id as string;
    await minta(l, amf.kuki).patch(`projects/${id}/budget`, {
      year: 2027,
      bulan: bulanan('10', '20'),
    });
    expect(await proyeksi(akunA, 'committed', 7)).toBe('20');
    expect(await totalProyeksi()).toBe('600000030.00');
  });

  it('peran dengan hak: AMF, GAF Manajer, Direktur; peran lain hanya melihat', async () => {
    for (const peran of ['gaf', 'dir']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).patch(`projects/${idProyek}/budget`, {
        year: 2027,
        bulan: bulanan('200000000', '400000000'),
      });
      expect(res.status).toBe(200);
    }
    for (const peran of ['ama', 'admin']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).patch(`projects/${idProyek}/budget`, {
        year: 2027,
        bulan: bulanan('1', '1'),
      });
      expect(res.status).toBe(403);
    }
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    expect(
      (
        await minta(l, staf.kuki).patch(`projects/${idProyek}/budget`, {
          year: 2027,
          bulan: bulanan('1', '1'),
        })
      ).status,
    ).toBe(403);
  });

  it('GAF Manajer tidak mendapat hak menambah proyek atau mengubah kategori', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    expect(
      (
        await minta(l, gaf.kuki).post('projects', {
          year: 2027,
          client: 'UJI',
          projectType: 'Lainnya',
          name: 'X',
          category: 'leads',
          revenueAccountId: akunA,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await minta(l, gaf.kuki).patch(`projects/${idProyek}/category`, {
          year: 2027,
          category: 'leads',
        })
      ).status,
    ).toBe(403);
  });

  it('nilai proyek divalidasi: dua belas bulan, tidak negatif', async () => {
    const amf = await masukSebagai(l, 'amf');
    expect(
      (await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, { year: 2027, bulan: ['1'] }))
        .status,
    ).toBe(400);
    expect(
      (
        await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
          year: 2027,
          bulan: bulanan('-1', '0'),
        })
      ).status,
    ).toBe(400);
  });

  it('tab penjualan tidak dapat diketik langsung (tidak ada jalur lain yang menulis baris)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: akunB, category: 'contracted', month: 1, amount: '5' }],
    });
    expect(res.status).toBe(422);
    expect(await totalProyeksi()).toBe('600000030.00');
    const tambah = await minta(l, amf.kuki).post('annual/2027/lines/add-account', {
      accountId: akunA,
    });
    expect(tambah.status).toBe(422);
  });

  it('dokumen tahun lain (versi lama) tidak berubah', async () => {
    const b = await l.prisma.barisAnggaranTahunan.findMany({ where: { annualBudgetId: dok26 } });
    expect(b).toHaveLength(1);
    expect(b[0]!.amount.toString()).toBe('77');
  });

  it('dokumen berlaku dipakai bila ada; versi draf lain tidak berubah', async () => {
    const t = await l.prisma.tahunAnggaran.create({ data: { year: 2028, status: 'berlaku' } });
    const v1 = await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'berlaku' },
    });
    const v2 = await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 2, status: 'draf' },
    });
    const amf = await masukSebagai(l, 'amf');
    const p = await minta(l, amf.kuki).post('projects', {
      year: 2028,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Proyek 2028',
      category: 'contracted',
      revenueAccountId: akunA,
    });
    await minta(l, amf.kuki).patch(`projects/${p.body.id}/budget`, {
      year: 2028,
      bulan: bulanan('5', '0'),
    });
    expect(await l.prisma.barisAnggaranTahunan.count({ where: { annualBudgetId: v1.id } })).toBe(
      36,
    );
    expect(await l.prisma.barisAnggaranTahunan.count({ where: { annualBudgetId: v2.id } })).toBe(0);
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: p.body.id, action: 'proyek.nilai_diubah' },
    });
    expect(audit.summary).toContain('penyesuaian setelah Berlaku');
  });

  it('dokumen yang diajukan mengunci nilai proyek dan kategori (ERR-03)', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dok27 }, data: { status: 'diajukan' } });
    await l.prisma.tahunAnggaran.update({ where: { id: tahun27 }, data: { status: 'diajukan' } });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: bulanan('1', '1'),
    });
    expect(res.status).toBe(409);
    const kat = await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'leads',
    });
    expect(kat.status).toBe(409);
  });
});
