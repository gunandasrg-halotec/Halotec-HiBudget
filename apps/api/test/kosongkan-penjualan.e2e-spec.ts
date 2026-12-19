/**
 * US-91 (Sprint 14) — pengosongan data penjualan lama: hanya dokumen draf, proyeksi dibangun
 * ulang dari nilai proyek, Log Audit per dokumen, idempoten, temuan untuk dokumen lain.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';
import { cetakLaporan, kosongkanPenjualanLama } from '../src/proyek/kosongkan-penjualan.js';

let l: Lingkungan;
let akun: string;
let hpp: string;
const dok: Record<string, string> = {};

const total = async (id: string) =>
  (
    await l.prisma.barisAnggaranTahunan.aggregate({
      where: { annualBudgetId: id, akun: { type: 'revenue' } },
      _sum: { amount: true },
    })
  )._sum.amount?.toFixed(2) ?? '0.00';

async function siapkanDokumen(year: number, status: 'draf' | 'berlaku' | 'diajukan') {
  const t = await l.prisma.tahunAnggaran.create({
    data: { year, status: status === 'draf' ? 'penyusunan' : status },
  });
  const d = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t.id, version: 1, status, salesTarget: '5000' },
  });
  // data lama: baris penjualan tanpa proyek + satu baris HPP yang tidak boleh tersentuh
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [
      { annualBudgetId: d.id, accountId: akun, category: 'leads', month: 1, amount: '900' },
      { annualBudgetId: d.id, accountId: akun, category: 'contracted', month: 2, amount: '700' },
      { annualBudgetId: d.id, accountId: hpp, category: null, month: 1, amount: '55' },
    ],
  });
  dok[status] = d.id;
  return { tahun: t, dok: d };
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  akun = (
    await l.prisma.akun.create({
      data: { code: '4-10000', name: 'Autogate Sales', type: 'revenue' },
    })
  ).id;
  hpp = (await l.prisma.akun.create({ data: { code: '5-10000', name: 'HPP', type: 'cogs' } })).id;
  const a = await siapkanDokumen(2027, 'draf');
  await siapkanDokumen(2028, 'berlaku');
  await siapkanDokumen(2029, 'diajukan');
  // satu proyek Berkontrak 2027 senilai 300 pada Maret dan satu Leads 400 (tidak diproyeksikan)
  const buat = async (code: string, category: 'contracted' | 'leads', nilai: string) => {
    const p = await l.prisma.proyek.create({
      data: { code, name: code, startYear: 2027, revenueAccountId: akun },
    });
    const pt = await l.prisma.proyekTahun.create({
      data: { projectId: p.id, fiscalYearId: a.tahun.id, category },
    });
    await l.prisma.barisAnggaranProyek.create({
      data: { projectYearId: pt.id, month: 3, amount: nilai },
    });
  };
  await buat('P-27-01', 'contracted', '300');
  await buat('P-27-02', 'leads', '400');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-91 pengosongan penjualan lama', () => {
  it('periksa saja: melaporkan dan tidak menulis apa pun', async () => {
    const laporan = await kosongkanPenjualanLama(l.prisma, {
      tahun: [2027, 2028, 2029],
      tulis: false,
    });
    const d27 = laporan.dokumen.find((d) => d.tahun === 2027)!;
    expect(d27).toMatchObject({ hasil: 'diubah', barisDihapus: 2, totalSebelum: '1600.00' });
    expect(d27.totalSesudah).toBe('300.00'); // hanya Berkontrak; Leads tidak diproyeksikan
    expect(await total(dok.draf!)).toBe('1600.00');
    expect(
      await l.prisma.logAudit.count({
        where: { action: 'anggaran_tahunan.penjualan_dikosongkan' },
      }),
    ).toBe(0);
    expect(cetakLaporan(laporan)).toContain('PERIKSA SAJA');
  });

  it('tulis: draf dibangun ulang dari nilai proyek, dicatat di audit; target dan HPP utuh', async () => {
    const laporan = await kosongkanPenjualanLama(l.prisma, {
      tahun: [2027, 2028, 2029],
      tulis: true,
    });
    expect(laporan.dokumen.find((d) => d.tahun === 2027)!.hasil).toBe('diubah');
    expect(await total(dok.draf!)).toBe('300.00');
    const maret = await l.prisma.barisAnggaranTahunan.findFirstOrThrow({
      where: { annualBudgetId: dok.draf!, accountId: akun, category: 'contracted', month: 3 },
    });
    expect(maret.amount.toFixed(2)).toBe('300.00');
    expect(
      await l.prisma.barisAnggaranTahunan.count({
        where: { annualBudgetId: dok.draf!, category: 'leads', amount: { not: 0 } },
      }),
    ).toBe(0);
    const hppBaris = await l.prisma.barisAnggaranTahunan.count({
      where: { annualBudgetId: dok.draf!, accountId: hpp },
    });
    expect(hppBaris).toBe(1);
    const dokumen = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok.draf! } });
    expect(dokumen.salesTarget?.toFixed(2)).toBe('5000.00'); // skrip tidak menyentuh target
    const audit = await l.prisma.logAudit.findMany({
      where: { action: 'anggaran_tahunan.penjualan_dikosongkan' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.entityId).toBe(dok.draf);
    expect(audit[0]!.summary).toContain('2 baris dihapus');
    expect(audit[0]!.summary).toContain('1600.00 → 300.00');
  });

  it('dokumen berlaku dan diajukan tidak disentuh dan dilaporkan sebagai temuan', async () => {
    const laporan = await kosongkanPenjualanLama(l.prisma, { tahun: [2028, 2029], tulis: true });
    expect(laporan.dokumen.map((d) => [d.tahun, d.hasil])).toEqual([
      [2028, 'dilewati'],
      [2029, 'dilewati'],
    ]);
    expect(laporan.dokumen[0]!.alasan).toContain('berlaku');
    expect(await total(dok.berlaku!)).toBe('1600.00');
    expect(await total(dok.diajukan!)).toBe('1600.00');
    expect(cetakLaporan(laporan)).toContain('temuan');
  });

  it('idempoten: dijalankan lagi tidak mengubah dan tidak mencatat audit baru', async () => {
    const laporan = await kosongkanPenjualanLama(l.prisma, { tahun: [2027], tulis: true });
    expect(laporan.dokumen[0]!.hasil).toBe('bersih');
    expect(await total(dok.draf!)).toBe('300.00');
    expect(
      await l.prisma.logAudit.count({
        where: { action: 'anggaran_tahunan.penjualan_dikosongkan' },
      }),
    ).toBe(1);
  });

  it('cakupan awal hanya 2027 bila tahun tidak diberikan', async () => {
    const laporan = await kosongkanPenjualanLama(l.prisma, { tulis: false });
    expect(laporan.dokumen.map((d) => d.tahun)).toEqual([2027]);
  });
});
