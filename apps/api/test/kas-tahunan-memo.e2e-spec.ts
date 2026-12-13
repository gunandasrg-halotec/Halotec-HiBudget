/**
 * US-41 — memo piutang & hutang akhir tahun pada anggaran kas tahunan (API-18, FR-14g, RUL-11,
 * BR-19, BR-20).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';
import { pasangAturanBawaan } from '../src/aturan-kas/aturan-bawaan.js';

let l: Lingkungan;
let dok27: string;
let t27: string;
const akun: Record<string, string> = {};
const JT = 1_000_000;
const rp = (juta: number) => (juta * JT).toFixed(2);
const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

interface Memo {
  piutang: string[] | null;
  piutangAwal: string | null;
  hutang: string[] | null;
  bawaanTahunLalu: { piutang: string; hutang: string } | null;
}

async function memo(year: number): Promise<Memo> {
  const amf = await masukSebagai(l, 'amf');
  const res = await minta(l, amf.kuki).get(`annual/${year}/cash`);
  expect(res.status).toBe(200);
  return res.body.memo;
}

async function anggaran(dok: string, kode: string, bulan: number, juta: number) {
  await l.prisma.barisAnggaranTahunan.create({
    data: {
      annualBudgetId: dok,
      accountId: akun[kode]!,
      month: bulan,
      amount: String(juta * JT),
      ...(kode.startsWith('4') ? { category: 'contracted' as const } : {}),
    },
  });
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  for (const [code, name, type] of [
    ['4-10000', 'Autogate System Sales', 'revenue'],
    ['5-40100', 'PPh 23 Dibayar', 'cogs'],
    ['5-30100', 'Gaji Teknisi', 'cogs'],
  ] as const) {
    akun[code] = (await l.prisma.akun.create({ data: { code, name, type } })).id;
  }
  await pasangAturanBawaan(l.prisma);

  const t = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: '0' },
  });
  t27 = t.id;
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27, version: 1, status: 'draf' },
    })
  ).id;
  // Pendapatan (RUL-01): Jan 100, Feb 200.
  await anggaran(dok27, '4-10000', 1, 100);
  await anggaran(dok27, '4-10000', 2, 200);
  // Biaya: PPh 22/23 (nxt_w2) Desember 20 → memo hutang; gaji (ini_*) tidak.
  await anggaran(dok27, '5-40100', 6, 5);
  await anggaran(dok27, '5-40100', 12, 20);
  await anggaran(dok27, '5-30100', 12, 100);
  // Aturan tagih Berkontrak bulan berjalan agar invoice Januari tertagih Januari.
  await l.prisma.aturanTagih.create({
    data: { fiscalYearId: t27, category: 'contracted', timing: 'ini_w2' },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-18 memo bawaan ke tahun berikutnya (US-41)', () => {
  it('tanpa B1 dan tanpa dokumen tahun lalu: piutang awal 0, piutang = kumulatif pendapatan', async () => {
    const m = await memo(2027);
    expect(m.bawaanTahunLalu).toBeNull();
    expect(m.piutangAwal).toBe(rp(0));
    expect(m.piutang!.slice(0, 3)).toEqual([rp(100), rp(300), rp(300)]);
    expect(m.piutang![11]).toBe(rp(300));
  });

  it('memo hutang: hanya Desember = akrual Desember aturan nxt_* (BR-19)', async () => {
    const m = await memo(2027);
    expect(m.hutang).toEqual([...Array(11).fill(rp(0)), rp(20)]);
  });

  it('RUL-11: piutang awal Σ outstanding ar_open rujukan B1; berantai dengan B1 dan B2', async () => {
    const jalan = await l.prisma.sinkronisasiRun.create({
      data: { source: 'mcp', status: 'selesai', startedAt: new Date(Date.UTC(2026, 11, 31)) },
    });
    await l.prisma.piutangTerbuka.createMany({
      data: [
        { customer: 'PT A', invoiceNumber: 'INV-A', dueDate: tgl('2027-02-15'), outstanding: 300 },
        { customer: 'PT B', invoiceNumber: 'INV-B', dueDate: null, outstanding: 100 },
      ].map((b) => ({
        ...b,
        outstanding: b.outstanding * JT,
        amount: b.outstanding * JT,
        snapshotDate: tgl('2026-12-31'),
        granularity: 'invoice' as const,
        source: 'mcp' as const,
        syncRunId: jalan.id,
      })),
    });
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    expect((await m.post('annual/2027/cash/pull-aging')).status).toBe(200);
    // PT B hanya dijadwalkan 60 dari 100 pada Januari.
    const pb = await l.prisma.barisKasTahunan.findFirstOrThrow({
      where: { annualBudgetId: dok27, section: 'B1', label: { startsWith: 'INV-B' } },
    });
    const ubah = await m.patch('annual/2027/cash/lines', {
      perubahan: [{ lineId: pb.id, month: 1, amount: String(60 * JT) }],
    });
    expect(ubah.status).toBe(200);
    // B2: rencana invoice Januari 100, tertagih Januari.
    const inv = await m.post('annual/2027/cash/planned-invoices', {
      category: 'contracted',
      number: 'INV-27-01',
      issueMonth: 1,
      amount: String(100 * JT),
    });
    expect(inv.status).toBe(201);
    expect(inv.body.bulan[0]).toBe(rp(100));

    const memo27 = await memo(2027);
    // Σ outstanding 400, bukan Σ jadwal B1 (360).
    expect(memo27.piutangAwal).toBe(rp(400));
    // Jan: 400 + 100 − (60 + 100) = 340; Feb: 340 + 200 − (300 + 0) = 240.
    expect(memo27.piutang!.slice(0, 3)).toEqual([rp(340), rp(240), rp(240)]);
    expect(memo27.piutang![11]).toBe(rp(240));
  });

  it('BR-20: tahun berikutnya menampilkan bawaan Desember dan memakainya sebagai piutang awal', async () => {
    const t28 = await l.prisma.tahunAnggaran.create({
      data: { year: 2028, status: 'penyusunan', openingCash: '0' },
    });
    const dok28 = await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t28.id, version: 1, status: 'draf' },
    });
    await anggaran(dok28.id, '4-10000', 3, 50);

    const m = await memo(2028);
    expect(m.bawaanTahunLalu).toEqual({ piutang: rp(240), hutang: rp(20) });
    expect(m.piutangAwal).toBe(rp(240));
    expect(m.piutang!.slice(0, 3)).toEqual([rp(240), rp(240), rp(290)]);
    // Akrual Desember 2027 nxt_* dibayar Januari 2028 (D2), bukan memo hutang 2028.
    expect(m.hutang).toEqual(Array(12).fill(rp(0)));
  });

  it('bawaan memakai dokumen tahun lalu yang berlaku walau ada versi lebih baru', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dok27 }, data: { status: 'berlaku' } });
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27, version: 2, status: 'draf' },
    });
    const m = await memo(2028);
    expect(m.bawaanTahunLalu).toEqual({ piutang: rp(240), hutang: rp(20) });
  });
});
