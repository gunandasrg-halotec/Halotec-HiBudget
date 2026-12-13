/** US-53…US-55 — API-27 Dasbor (FR-46…FR-57, RUL-20…RUL-27). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string) =>
    l.prisma.akun.create({ data: { code, name, type: type as never } }).then((a) => a.id);
  const pend = await buat('4-10000', 'Autogate System Sales', 'revenue');
  await l.prisma.kelompokAkun.createMany({
    data: [
      { code: 'G-PURCH', name: 'Purchasing', sort: 1 },
      { code: 'G-MKT', name: 'Marketing', sort: 2 },
    ],
  });
  const hppId = await l.prisma.akun
    .create({
      data: { code: '5-10000', name: 'Pembelian', type: 'cogs', groupCode: 'G-PURCH' },
    })
    .then((a) => a.id);
  const opexId = await l.prisma.akun
    .create({
      data: { code: '6-10000', name: 'Iklan', type: 'opex', groupCode: 'G-MKT' },
    })
    .then((a) => a.id);
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
  await l.prisma.tahunAnggaran.create({ data: { year: 2028, status: 'penyusunan' } });
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t.id, version: 1, status: 'berlaku' },
  });
  const proyek = await l.prisma.proyek.create({
    data: { code: 'PGGT', name: 'Autogate PGGT', startYear: 2026, revenueAccountId: pend },
  });
  await l.prisma.proyekTahun.create({
    data: { projectId: proyek.id, fiscalYearId: t.id, category: 'contracted' },
  });
  // Anggaran pendapatan: contracted 100 jt/bulan; committed 20 jt mulai Mei.
  const baris = [];
  for (let m = 1; m <= 12; m++) {
    baris.push({
      annualBudgetId: dok.id,
      accountId: pend,
      month: m,
      amount: '100000000.00',
      category: 'contracted' as never,
    });
    if (m >= 5) {
      baris.push({
        annualBudgetId: dok.id,
        accountId: pend,
        month: m,
        amount: '20000000.00',
        category: 'committed' as never,
      });
    }
  }
  for (let m = 1; m <= 12; m++) {
    baris.push(
      {
        annualBudgetId: dok.id,
        accountId: hppId,
        month: m,
        amount: '30000000.00',
        category: null as never,
      },
      {
        annualBudgetId: dok.id,
        accountId: opexId,
        month: m,
        amount: '10000000.00',
        category: null as never,
      },
    );
  }
  await l.prisma.barisAnggaranTahunan.createMany({ data: baris });
  const run = await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp', status: 'selesai' } });
  // Realisasi akrual ada untuk Jan–Mar.
  await l.prisma.realisasiAkunBulan.createMany({
    data: [1, 2, 3].flatMap((month) =>
      [
        { accountId: pend, amount: '90000000.00' },
        { accountId: hppId, amount: '20000000.00' },
        { accountId: opexId, amount: '4000000.00' },
      ].map((r) => ({
        fiscalYearId: t.id,
        month,
        source: 'mcp' as never,
        syncRunId: run.id,
        ...r,
      })),
    ),
  });
  await l.prisma.realisasiInvoice.createMany({
    data: [
      ['HI.001/INV/I/2027', '2027-01-15', '80000000.00'],
      ['HI.002/INV/II/2027', '2027-02-10', '60000000.00'],
      ['HI.003/INV/III/2027', '2027-03-05', '70000000.00'],
    ].map(([number, tgl, amount]) => ({
      number: number!,
      issueDate: new Date(`${tgl}T00:00:00Z`),
      amount: amount!,
      projectId: proyek.id,
      source: 'mcp' as never,
      syncRunId: run.id,
    })),
  });
  // Kas Jan–Feb disetujui/ditutup; Maret masih diajukan → kas Maret tidak ditarik (BR-22).
  await l.prisma.anggaranKasBulanan.createMany({
    data: [
      { fiscalYearId: t.id, month: 1, status: 'ditutup' },
      { fiscalYearId: t.id, month: 2, status: 'disetujui' },
      { fiscalYearId: t.id, month: 3, status: 'diajukan' },
    ],
  });
  await l.prisma.realisasiPenerimaan.createMany({
    data: [
      ['2027-01-20', 'HI.001/INV/I/2027', '30000000.00'],
      ['2027-01-25', 'HI.900/INV/XI/2026', '50000000.00'],
      ['2027-02-12', 'HI.002/INV/II/2027', '40000000.00'],
      ['2027-02-14', 'HI.901/INV/XII/2026', '10000000.00'],
      ['2027-03-10', 'HI.003/INV/III/2027', '99000000.00'],
    ].map(([tgl, nomor, amount]) => ({
      paidDate: new Date(`${tgl}T00:00:00Z`),
      invoiceNumber: nomor!,
      amount: amount!,
      bankAccount: '1-11200',
      source: 'mcp' as never,
      syncRunId: run.id,
    })),
  });
  await l.prisma.piutangTerbuka.create({
    data: {
      snapshotDate: new Date('2026-12-31T00:00:00Z'),
      granularity: 'customer' as never,
      customer: 'PT Contoh',
      amount: '200000000.00',
      outstanding: '200000000.00',
      source: 'mcp' as never,
      syncRunId: run.id,
    },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-27 dasbor — Pendapatan (US-53)', () => {
  it('periode 1 tahun: anggaran penuh, realisasi Jan–Mar, omzet dua komponen', async () => {
    const amf = await masukSebagai(l, 'amf', 'all');
    const res = await minta(l, amf.kuki).get('dashboard?year=2027&period=tahun');
    expect(res.status).toBe(200);
    const d = res.body;
    expect(d.periode.kode).toBe('tahun');
    expect(d.periode.terealisasi).toEqual([1, 2, 3]);
    expect(d.periode.status).toBe('sebagian');
    const p = d.pendapatan;
    expect(p.anggaranPeriode).toBe('1360000000.00'); // 12×100 + 8×20 jt
    expect(p.pendapatan).toBe('210000000.00');
    // Kas Jan–Feb saja (Maret belum disetujui): tahun ini 30+40, tahun lalu 50+10.
    expect(p.omzetTahunIni).toBe('70000000.00');
    expect(p.omzetTahunLalu).toBe('60000000.00');
    expect(p.omzet).toBe('130000000.00');
    // Piutang = 200 + 210 − 130.
    expect(p.piutangAkhir).toBe('280000000.00');
    const contracted = p.kategori.find((k: { kategori: string }) => k.kategori === 'contracted');
    expect(contracted.anggaran).toBe('1200000000.00');
    expect(contracted.invoice).toBe('210000000.00');
    expect(contracted.kas).toBe('70000000.00');
    const committed = p.kategori.find((k: { kategori: string }) => k.kategori === 'committed');
    expect(committed.anggaran).toBe('160000000.00');
    expect(committed.invoice).toBe('0.00');
  });

  it('Kwartal 4 belum punya realisasi → null dan status kosong', async () => {
    const dir = await masukSebagai(l, 'dir', 'all');
    const res = await minta(l, dir.kuki).get('dashboard?year=2027&period=kw4');
    expect(res.status).toBe(200);
    expect(res.body.periode.status).toBe('kosong');
    expect(res.body.pendapatan.pendapatan).toBeNull();
    expect(res.body.pendapatan.omzet).toBeNull();
    expect(res.body.pendapatan.anggaranPeriode).toBe('360000000.00');
  });

  it('tahun belum berlaku: realisasi ditutup gerbang dengan sebab (RUL-25, FR-53)', async () => {
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year: 2028 } });
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    });
    const amf = await masukSebagai(l, 'amf', 'all');
    const res = await minta(l, amf.kuki).get('dashboard?year=2028');
    expect(res.status).toBe(200);
    expect(res.body.realisasi.tersedia).toBe(false);
    expect(res.body.realisasi.sebab).toContain('setelah Berlaku');
    expect(res.body.pendapatan.pendapatan).toBeNull();
  });

  it('parameter salah ditolak; tanpa login 401', async () => {
    const amf = await masukSebagai(l, 'amf', 'all');
    expect((await minta(l, amf.kuki).get('dashboard?year=abc')).status).toBe(400);
    expect((await minta(l, amf.kuki).get('dashboard?year=2027&period=x')).status).toBe(400);
    expect((await minta(l, []).get('dashboard?year=2027')).status).toBe(401);
  });
});

describe('API-27 dasbor — Biaya dan laba (US-54)', () => {
  it('HPP dan operasional terpisah; laba memakai pendapatan basis invoice (RUL-24)', async () => {
    const gaf = await masukSebagai(l, 'gaf', 'all');
    const res = await minta(l, gaf.kuki).get('dashboard?year=2027&period=tahun');
    expect(res.status).toBe(200);
    const b = res.body.biaya;
    expect(b.hpp.anggaranPeriode).toBe('360000000.00');
    expect(b.hpp.realisasi).toBe('60000000.00');
    expect(b.hpp.rasio).toBeCloseTo(60 / 360);
    expect(b.opex.anggaranPeriode).toBe('120000000.00');
    expect(b.opex.realisasi).toBe('12000000.00');
    expect(b.hpp.kelompok).toEqual([
      expect.objectContaining({ kode: 'G-PURCH', nama: 'Purchasing', realisasi: '60000000.00' }),
    ]);
    // Laba kotor = invoice 210 − HPP 60; operasional = − 12 (bukan kas, bukan akun pendapatan).
    expect(b.labaKotor.realisasi).toBe('150000000.00');
    expect(b.labaOperasional.realisasi).toBe('138000000.00');
    expect(b.labaKotor.anggaran).toBe('1000000000.00'); // 1360 − 360
    expect(b.rasioHppTerhadapPendapatan).toBeCloseTo(60 / 210);
  });

  it('periode tanpa realisasi: realisasi null, anggaran tetap', async () => {
    const gaf = await masukSebagai(l, 'gaf', 'all');
    const res = await minta(l, gaf.kuki).get('dashboard?year=2027&period=sem2');
    expect(res.body.biaya.hpp.realisasi).toBeNull();
    expect(res.body.biaya.hpp.anggaranPeriode).toBe('180000000.00');
    expect(res.body.biaya.labaKotor.realisasi).toBeNull();
  });
});

describe('API-27 dasbor — Kas, CAPEX, status dokumen (US-55)', () => {
  beforeAll(async () => {
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year: 2027 } });
    await l.prisma.tahunAnggaran.update({
      where: { id: t.id },
      data: { openingCash: '500000000.00' },
    });
    const dok = await l.prisma.anggaranTahunan.findFirstOrThrow({
      where: { fiscalYearId: t.id },
    });
    const run = await l.prisma.sinkronisasiRun.findFirstOrThrow();
    const bank = await l.prisma.akun.create({
      data: { code: '1-11200', name: 'Bank Mandiri', type: 'asset' },
    });
    await l.prisma.realisasiSaldoBank.createMany({
      data: [
        ['2027-01-31', '520000000.00'],
        ['2027-02-28', '480000000.00'],
        ['2027-03-31', '999000000.00'], // kas Maret belum Disetujui → tidak dipakai (BR-22)
      ].map(([tgl, balance]) => ({
        accountId: bank.id,
        asOfDate: new Date(`${tgl}T00:00:00Z`),
        balance: balance!,
        source: 'mcp' as never,
        syncRunId: run.id,
      })),
    });
    const item = await l.prisma.itemCapex.create({
      data: { code: 'A-1', name: 'Server', assetCategory: 'Hardware' },
    });
    await l.prisma.barisCapex.createMany({
      data: [
        { annualBudgetId: dok.id, capexItemId: item.id, month: 1, amount: '100000000.00' },
        { annualBudgetId: dok.id, capexItemId: item.id, month: 6, amount: '100000000.00' },
      ],
    });
    await l.prisma.realisasiCapex.create({
      data: {
        assetName: 'Server',
        acquiredAt: new Date('2027-02-10T00:00:00Z'),
        amount: '80000000.00',
        capexItemId: item.id,
        source: 'mcp' as never,
        syncRunId: run.id,
      },
    });
  }, 120_000);

  it('saldo kas: proyeksi vs realisasi (bulan berpintu kas saja) dan CAPEX', async () => {
    const dir = await masukSebagai(l, 'dir', 'all');
    const res = await minta(l, dir.kuki).get('dashboard?year=2027&period=kw1');
    expect(res.status).toBe(200);
    const k = res.body.kas;
    expect(k.proyeksiBulan[0]).toBe('500000000.00');
    expect(k.realisasiBulan).toEqual(['520000000.00', '480000000.00', null]);
    expect(k.saldo).toEqual({
      bulan: 2,
      proyeksi: '500000000.00',
      realisasi: '480000000.00',
      selisih: '-20000000.00',
    });
    expect(k.capex.anggaran).toBe('100000000.00');
    expect(k.capex.realisasi).toBe('80000000.00');
  });

  it('periode tanpa saldo bank: hanya proyeksi akhir periode', async () => {
    const dir = await masukSebagai(l, 'dir', 'all');
    const res = await minta(l, dir.kuki).get('dashboard?year=2027&period=kw4');
    expect(res.body.kas.saldo.bulan).toBe(12);
    expect(res.body.kas.saldo.realisasi).toBeNull();
    expect(res.body.kas.capex.realisasi).toBeNull();
  });

  it('status dokumen: tahunan dan 12 kas bulanan, tidak terpengaruh periode', async () => {
    const dir = await masukSebagai(l, 'dir', 'all');
    const a = await minta(l, dir.kuki).get('dashboard?year=2027&period=kw1');
    const b = await minta(l, dir.kuki).get('dashboard?year=2027&period=sem2');
    expect(a.body.statusDokumen.tahunan).toBe('berlaku');
    expect(a.body.statusDokumen.kas.slice(0, 4)).toEqual([
      'ditutup',
      'disetujui',
      'diajukan',
      null,
    ]);
    expect(b.body.statusDokumen).toEqual(a.body.statusDokumen);
  });
});
