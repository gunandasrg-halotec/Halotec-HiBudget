/**
 * US-92 — HPP proyek (ENT-09a) diproyeksikan ke baris HPP dokumen tahunan (ENT-15), tanpa
 * menimpa HPP umum (K-58, RUL-35, API-48).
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
let pendapatan: string;
let hppA: string;
let hppB: string;
let pph: string;
let opex: string;
let proyekId: string;
let dok27: string;
let dok26: string;

const bulanan = (jan: string, jul: string) =>
  Array.from({ length: 12 }, (_, i) => (i === 0 ? jan : i === 6 ? jul : '0'));

async function sel(akun: string, bulan: number) {
  const b = await l.prisma.barisAnggaranTahunan.findFirst({
    where: { annualBudgetId: dok27, accountId: akun, category: null, month: bulan },
  });
  return { amount: (b?.amount ?? 0).toString(), proyek: (b?.projectAmount ?? 0).toString() };
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = async (code: string, name: string, type: 'revenue' | 'cogs' | 'opex') =>
    (await l.prisma.akun.create({ data: { code, name, type } })).id;
  pendapatan = await buat('4-10000', 'Autogate Sales', 'revenue');
  hppA = await buat('5-31100', 'Subkontraktor', 'cogs');
  hppB = await buat('5-32100', 'Material', 'cogs');
  pph = await buat('5-40000', 'PPh 22/23', 'cogs');
  opex = await buat('6-61000', 'Gaji', 'opex');
  const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'ditutup' } });
  dok26 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t26.id, version: 1, status: 'ditutup' },
    })
  ).id;
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
    })
  ).id;
  // HPP umum yang sudah ada (K2: dipertahankan sebagai HPP umum).
  await l.prisma.barisAnggaranTahunan.create({
    data: { annualBudgetId: dok27, accountId: hppA, category: null, month: 1, amount: '100' },
  });
  const amf = await masukSebagai(l, 'amf');
  const p = await minta(l, amf.kuki).post('projects', {
    year: 2027,
    client: 'UJI',
    projectType: 'Lainnya',
    name: 'Autogate Terminal K',
    category: 'leads',
    revenueAccountId: pendapatan,
  });
  proyekId = p.body.id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-92 proyeksi HPP proyek', () => {
  it('Leads: biaya tersimpan tetapi tidak diproyeksikan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${proyekId}/cost`, {
      year: 2027,
      baris: [{ accountId: hppA, bulan: bulanan('30', '40') }],
    });
    expect(res.status).toBe(200);
    expect(res.body.hppTotal).toBe('70.00');
    expect(await sel(hppA, 7)).toEqual({ amount: '0', proyek: '0' });
    expect(await sel(hppA, 1)).toEqual({ amount: '100', proyek: '0' });
  });

  it('Leads → Berkontrak memproyeksikan biaya tanpa menimpa HPP umum', async () => {
    const amf = await masukSebagai(l, 'amf');
    await minta(l, amf.kuki).patch(`projects/${proyekId}/category`, {
      year: 2027,
      category: 'contracted',
    });
    expect(await sel(hppA, 1)).toEqual({ amount: '130', proyek: '30' });
    expect(await sel(hppA, 7)).toEqual({ amount: '40', proyek: '40' });
  });

  it('menulis ulang dari awal: akun yang dihapus dari biaya hilang dari proyeksi, umum utuh', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${proyekId}/cost`, {
      year: 2027,
      baris: [{ accountId: hppB, bulan: bulanan('5', '0') }],
    });
    expect(res.status).toBe(200);
    expect(await sel(hppA, 1)).toEqual({ amount: '100', proyek: '0' });
    expect(await sel(hppA, 7)).toEqual({ amount: '0', proyek: '0' });
    expect(await sel(hppB, 1)).toEqual({ amount: '5', proyek: '5' });
  });

  it('akun yang sama pada dua baris dijumlahkan; idempoten', async () => {
    const amf = await masukSebagai(l, 'amf');
    const badan = {
      year: 2027,
      baris: [
        { accountId: hppA, bulan: bulanan('10', '0') },
        { accountId: hppA, bulan: bulanan('15', '0') },
      ],
    };
    const a = await minta(l, amf.kuki).patch(`projects/${proyekId}/cost`, badan);
    const b = await minta(l, amf.kuki).patch(`projects/${proyekId}/cost`, badan);
    expect(a.body.hppTotal).toBe('25.00');
    expect(b.body.hpp[0].bulan[0]).toBe('25.00');
    expect(await sel(hppA, 1)).toEqual({ amount: '125', proyek: '25' });
  });

  it('HPP umum yang diisi manual tidak tertimpa proyeksi dan menambah nilai efektif', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: hppA, month: 1, amount: '200' }],
    });
    expect(res.status).toBe(200);
    expect(await sel(hppA, 1)).toEqual({ amount: '225', proyek: '25' });
    const tab = await minta(l, amf.kuki).get('annual/2027/lines?tab=hpp');
    const baris = tab.body.baris.find((b: { accountId: string }) => b.accountId === hppA);
    expect(baris.bulan[0]).toBe('225.00');
    expect(baris.bulanProyek[0]).toBe('25.00');
    await minta(l, amf.kuki).patch(`projects/${proyekId}/category`, {
      year: 2027,
      category: 'committed',
    });
    expect(await sel(hppA, 1)).toEqual({ amount: '225', proyek: '25' });
  });

  it('Laba Rugi mengikuti HPP gabungan (proyek + umum)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const lr = await minta(l, amf.kuki).get('annual/2027/income-statement');
    expect(lr.status).toBe(200);
    expect(JSON.stringify(lr.body)).toContain('225');
  });

  it('akun non-HPP dan kelompok 5-40000 ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    for (const akun of [opex, pph, pendapatan]) {
      const res = await minta(l, amf.kuki).patch(`projects/${proyekId}/cost`, {
        year: 2027,
        baris: [{ accountId: akun, bulan: bulanan('1', '0') }],
      });
      expect(res.status).toBe(422);
    }
  });

  it('Log Audit mencatat perubahan HPP proyek', async () => {
    const a = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: proyekId, action: 'proyek.hpp_diubah' },
      orderBy: { at: 'desc' },
    });
    expect(a.summary).toContain('Mengubah HPP proyek');
    expect(a.after).toMatchObject({ '5-31100': '25.00' });
  });

  it('hak: AMF, GAF Manajer, Direktur; peran lain tidak', async () => {
    for (const peran of ['gaf', 'dir']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).patch(`projects/${proyekId}/cost`, {
        year: 2027,
        baris: [{ accountId: hppA, bulan: bulanan('25', '0') }],
      });
      expect(res.status).toBe(200);
    }
    for (const peran of ['ama', 'admin']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).patch(`projects/${proyekId}/cost`, {
        year: 2027,
        baris: [],
      });
      expect(res.status).toBe(403);
    }
  });

  it('POST /projects menerima hpp awal', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'Proyek Baru',
      category: 'committed',
      revenueAccountId: pendapatan,
      bulan: bulanan('1000', '0'),
      hpp: [{ accountId: hppB, bulan: bulanan('600', '0') }],
    });
    expect(res.status).toBe(201);
    expect(res.body.hppTotal).toBe('600.00');
    expect(res.body.margin).toMatchObject({ margin: '400.00', persen: 0.4 });
    expect(await sel(hppB, 1)).toEqual({ amount: '600', proyek: '600' });
  });

  it('GET /projects mengembalikan HPP dan margin per proyek dan per kategori', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('projects?year=2027');
    const kat = res.body.ringkasan.find((k: { category: string }) => k.category === 'committed');
    expect(kat.hppProyek).toBe('625.00');
    expect(kat.margin.hppBelumDiisi).toBe(false);
  });

  it('dokumen terkunci menolak (ERR-03) dan versi lama tidak berubah', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dok27 }, data: { status: 'diajukan' } });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${proyekId}/cost`, {
      year: 2027,
      baris: [{ accountId: hppA, bulan: bulanan('9', '0') }],
    });
    expect([403, 409, 422]).toContain(res.status);
    const lama = await l.prisma.barisAnggaranTahunan.count({ where: { annualBudgetId: dok26 } });
    expect(lama).toBe(0);
    await l.prisma.anggaranTahunan.update({ where: { id: dok27 }, data: { status: 'draf' } });
  });
});
