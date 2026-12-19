/**
 * US-58 — GET /reports/revenue (API-29): invoice vs kas per kategori, omzet (RUL-27, K-35),
 * gerbang RUL-25 dan keadaan proyek belum terpetakan.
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
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let ama: Sesi;
let staff: Sesi;
let tahunId: string;
let jalanId: string;
let proyekId: string;

const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

beforeAll(async () => {
  l = await siapkanLingkungan();
  const akun = await l.prisma.akun.create({
    data: { code: '4-10000', name: 'Autogate Sales', type: 'revenue' },
  });
  const tahun = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
  tahunId = tahun.id;
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: tahunId, version: 1, status: 'berlaku', salesTarget: 1000 },
  });
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [1, 2, 3].map((month) => ({
      annualBudgetId: dok.id,
      accountId: akun.id,
      category: 'contracted' as const,
      month,
      amount: 100,
    })),
  });
  proyekId = (
    await l.prisma.proyek.create({
      data: {
        code: 'PGGT',
        name: 'Autogate PGGT',
        startYear: 2026,
        revenueAccountId: akun.id,
        jurnalProductName: 'Autogate PGGT',
      },
    })
  ).id;
  const pt = await l.prisma.proyekTahun.create({
    data: { projectId: proyekId, fiscalYearId: tahunId, category: 'contracted' },
  });
  await l.prisma.barisAnggaranProyek.create({
    data: { projectYearId: pt.id, month: 1, amount: 200 },
  });
  jalanId = (await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } })).id;
  await l.prisma.realisasiInvoice.createMany({
    data: [
      { number: 'A/I/2027', issueDate: tgl('2027-01-10'), amount: 60, projectId: proyekId },
      { number: 'B/II/2027', issueDate: tgl('2027-02-10'), amount: 50, projectId: proyekId },
      { number: 'C/II/2027', issueDate: tgl('2027-02-12'), amount: 7, projectId: null },
    ].map((i) => ({ ...i, source: 'mcp' as const, syncRunId: jalanId })),
  });
  await l.prisma.realisasiPenerimaan.createMany({
    data: [
      { paidDate: tgl('2027-01-20'), invoiceNumber: 'A/I/2027', amount: 40 },
      { paidDate: tgl('2027-01-25'), invoiceNumber: 'Z/XI/2026', amount: 15 },
      { paidDate: tgl('2027-02-20'), invoiceNumber: 'B/II/2027', amount: 10 },
    ].map((p) => ({ ...p, bankAccount: 'BCA', source: 'mcp' as const, syncRunId: jalanId })),
  });
  // Data akrual Jan–Feb agar bulan itu dianggap terealisasi.
  await l.prisma.realisasiAkunBulan.createMany({
    data: [1, 2].map((month) => ({
      fiscalYearId: tahunId,
      accountId: akun.id,
      month,
      amount: 1,
      source: 'mcp' as const,
      syncRunId: jalanId,
    })),
  });
  // Kas Januari ditutup, Februari belum dibuat → kas Februari "—".
  await l.prisma.anggaranKasBulanan.create({
    data: { fiscalYearId: tahunId, month: 1, status: 'ditutup' },
  });
  ama = await masukSebagai(l, 'ama');
  staff = await masukSebagai(l, 'staff_mdn');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-58 laporan pendapatan', () => {
  it('Staff Finance tidak berhak (lihat_laporan)', async () => {
    const res = await minta(l, staff.kuki).get('reports/revenue?year=2027');
    expect(res.status).toBe(403);
  });

  it('rentang tidak sah ditolak', async () => {
    const res = await minta(l, ama.kuki).get('reports/revenue?year=2027&from=5&to=2');
    expect(res.status).toBe(400);
  });

  it('menghitung per kategori, omzet dua komponen, dan menandai bulan tanpa kas', async () => {
    const res = await minta(l, ama.kuki).get('reports/revenue?year=2027&from=1&to=3');
    expect(res.status).toBe(200);
    const b = res.body;
    const ct = b.kategori.find((k: { kode: string }) => k.kode === 'contracted');
    expect(ct.anggaran.total).toBe('300.00');
    // Invoice Jan–Feb tersedia; Maret belum.
    expect(ct.invoice.bulan.slice(0, 3)).toEqual(['60.00', '50.00', null]);
    expect(ct.invoice.total).toBe('110.00');
    // Kas hanya Januari (gerbang kas) → 40.
    expect(ct.kas.bulan.slice(0, 3)).toEqual(['40.00', null, null]);
    expect(ct.kas.total).toBe('40.00');
    expect(ct).not.toHaveProperty('rasioInvoice'); // tidak ada serapan per kategori (US-88 B)
    // Serapan tahunan: penjualan tanpa PPN year-to-date (60 + 50 + 7) ÷ target 1000.
    expect(b.target).toBe('1000.00');
    expect(b.serapan.penjualanTanpaPpnYtd).toBe('117.00');
    expect(b.serapan.rasio).toBeCloseTo(0.117);
    expect(b.serapan.warna).toBe('merah');
    // Pencapaian: nilai proyek 200 (Berkontrak) terhadap target 1000.
    expect(b.pencapaian.tingkat[0]).toMatchObject({ kode: 'a', jumlah: '200.00', persen: 0.2 });
    // Invoice terhadap nilai proyek (proyek tertaut, Berkontrak): 110 ÷ 200.
    expect(b.proyek.baris[0]).toMatchObject({
      nilaiProyek: '200.00',
      invoiceTanpaPpn: '110.00',
      tertaut: true,
    });
    expect(b.proyek.baris[0].rasioInvoice).toBeCloseTo(0.55);
    expect(
      b.invoiceTerhadapProyek.find((r: { kategori: string }) => r.kategori === 'contracted'),
    ).toMatchObject({ nilaiProyek: '200.00', invoiceTanpaPpn: '110.00', belumTertaut: 0 });
    // Invoice tanpa proyek terdaftar terpisah.
    expect(b.takTerpetakan.jumlahInvoice).toBe(1);
    expect(b.takTerpetakan.invoice.total).toBe('7.00');
    // Omzet Januari: 40 tahun ini + 15 tahun lalu; Februari tertutup.
    expect(b.omzet.tahunIni.total).toBe('40.00');
    expect(b.omzet.tahunLalu.total).toBe('15.00');
    expect(b.omzet.total.total).toBe('55.00');
    expect(b.omzet.pendapatanDiakui.total).toBe('117.00');
    expect(b.catatan.join(' ')).toContain('Disetujui');
    // Rincian per proyek.
    expect(b.proyek.kosongSebab).toBeNull();
    expect(b.proyek.baris).toEqual([
      expect.objectContaining({ kode: 'PGGT', invoice: '110.00', kas: '40.00' }),
    ]);
  });

  it('rentang bulan menyaring total', async () => {
    const res = await minta(l, ama.kuki).get('reports/revenue?year=2027&from=2&to=2');
    const ct = res.body.kategori.find((k: { kode: string }) => k.kode === 'contracted');
    expect(ct.anggaran.total).toBe('100.00');
    expect(ct.invoice.total).toBe('50.00');
    expect(ct.kas.total).toBeNull();
  });

  it('PPN invoice (K-53, K-54): serapan dari penjualan tanpa PPN, laporan tetap menampilkan total invoice', async () => {
    await l.prisma.realisasiInvoice.update({
      where: { number_issueDate: { number: 'A/I/2027', issueDate: tgl('2027-01-10') } },
      data: { taxAmount: 6 },
    });
    try {
      const res = await minta(l, ama.kuki).get('reports/revenue?year=2027&from=1&to=1');
      const ct = res.body.kategori.find((k: { kode: string }) => k.kode === 'contracted');
      expect(ct.invoice.total).toBe('60.00');
      expect(ct.pajak.total).toBe('6.00');
      expect(ct.tanpaPpn.total).toBe('54.00');
      expect(res.body.serapan.penjualanTanpaPpnYtd).toBe('54.00');
      expect(res.body.serapan.rasio).toBeCloseTo(54 / 1000);
      expect(res.body.total.bulanPpnBelumTerisi).toEqual([]);
      const feb = await minta(l, ama.kuki).get('reports/revenue?year=2027&from=2&to=2');
      expect(feb.body.total.bulanPpnBelumTerisi).toEqual([2]);
    } finally {
      await l.prisma.realisasiInvoice.update({
        where: { number_issueDate: { number: 'A/I/2027', issueDate: tgl('2027-01-10') } },
        data: { taxAmount: 0 },
      });
    }
  });

  it('tahun belum berlaku: gerbang tertutup, semua realisasi "—" beserta sebabnya', async () => {
    await l.prisma.tahunAnggaran.update({ where: { id: tahunId }, data: { status: 'diajukan' } });
    const res = await minta(l, ama.kuki).get('reports/revenue?year=2027');
    expect(res.status).toBe(200);
    expect(res.body.total.invoice.total).toBeNull();
    expect(res.body.omzet.total.total).toBeNull();
    expect(res.body.proyek.kosongSebab).toContain('setelah Berlaku');
    expect(res.body.total.anggaran.total).toBe('300.00');
    await l.prisma.tahunAnggaran.update({ where: { id: tahunId }, data: { status: 'berlaku' } });
  });

  it('invoice belum terpetakan ke proyek: tabel kosong dengan sebab, invoice tetap terhitung', async () => {
    await l.prisma.realisasiInvoice.updateMany({ data: { projectId: null } });
    const res = await minta(l, ama.kuki).get('reports/revenue?year=2027');
    expect(res.body.proyek.kosongSebab).toContain('belum terpetakan');
    expect(res.body.total.invoice.total).toBe('117.00');
    expect(res.body.proyek.jumlahInvoiceTakTerpetakan).toBe(3);
  });
});
