/** US-59 — Laporan Kas Mingguan (API-30, FR-40, FR-56, RUL-25, BR-22). */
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
let runId: string;
const JT = 1_000_000;

async function baris(
  dokId: string,
  kind: 'penerimaan' | 'pengeluaran',
  label: string,
  nilai: number[],
  source: 'anggaran' | 'jurnal' | 'manual' = 'anggaran',
) {
  const b = await l.prisma.barisKasBulanan.create({
    data: { dokumenId: dokId, kind, source, label, isOutOfBudget: source === 'manual' },
  });
  for (const [i, v] of nilai.entries()) {
    if (v)
      await l.prisma.nilaiKasBulanan.create({
        data: { barisId: b.id, week: i + 1, amount: String(v * JT) },
      });
  }
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  tahunId = (
    await l.prisma.tahunAnggaran.create({
      data: { year: 2027, status: 'berlaku', openingCash: String(100 * JT) },
    })
  ).id;
  const jan = await l.prisma.anggaranKasBulanan.create({
    data: { fiscalYearId: tahunId, month: 1, status: 'disetujui' },
  });
  await l.prisma.anggaranKasBulanan.create({
    data: { fiscalYearId: tahunId, month: 2, status: 'draf' },
  });
  await baris(jan.id, 'penerimaan', 'Invoice A', [10, 0, 20, 0], 'jurnal');
  await baris(jan.id, 'pengeluaran', 'Gaji', [0, 0, 0, 15]);
  await baris(jan.id, 'pengeluaran', 'Pajak', [0, 0, 0, 3], 'manual');
  runId = (
    await l.prisma.sinkronisasiRun.create({
      data: { source: 'mcp', status: 'selesai', trigger: 'manual' },
    })
  ).id;
  const akun = await l.prisma.akun.create({
    data: { code: '1-10001', name: 'Kas Bank', type: 'asset' },
  });
  await l.prisma.realisasiPenerimaan.createMany({
    data: [
      {
        paidDate: new Date('2027-01-05'),
        invoiceNumber: 'HI.1/INV/I/2027',
        amount: String(10 * JT),
        bankAccount: 'BCA',
        source: 'mcp',
        syncRunId: runId,
      },
      {
        paidDate: new Date('2027-01-18'),
        invoiceNumber: 'HI.2/INV/XII/2026',
        amount: String(15 * JT),
        bankAccount: 'BCA',
        source: 'mcp',
        syncRunId: runId,
      },
    ],
  });
  await l.prisma.realisasiSaldoBank.createMany({
    data: [
      {
        accountId: akun.id,
        asOfDate: new Date('2026-12-31'),
        balance: String(100 * JT),
        source: 'mcp',
        syncRunId: runId,
      },
      {
        accountId: akun.id,
        asOfDate: new Date('2027-01-31'),
        balance: String(95 * JT),
        source: 'mcp',
        syncRunId: runId,
      },
    ],
  });
  ama = await masukSebagai(l, 'ama');
  staff = await masukSebagai(l, 'staff_mdn');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

const ambil = (kuki: string[], bulan: number) =>
  minta(l, kuki).get(`reports/cash-weekly?year=2027&month=${bulan}`);

describe('US-59 Laporan Kas Mingguan', () => {
  it('bulan disetujui: proyeksi, realisasi, selisih berarah', async () => {
    const res = await ambil(ama.kuki, 1);
    expect(res.status).toBe(200);
    expect(res.body.gerbang.terbuka).toBe(true);
    expect(res.body.adaRealisasi).toBe(true);
    const b = res.body.baris as {
      jenis: string;
      arah: string;
      label: string;
      sumber: string | null;
      minggu: { proyeksi: string; realisasi: string | null; warna: string | null }[];
      bulan: {
        proyeksi: string;
        realisasi: string | null;
        selisih: string | null;
        warna: string | null;
      };
    }[];
    expect(b[0]!.label).toBe('A. SALDO AWAL');
    expect(Number(b[0]!.bulan.proyeksi)).toBe(100 * JT);
    expect(Number(b[0]!.bulan.realisasi)).toBe(100 * JT);
    const tr = b.find((x) => x.jenis === 'total' && x.arah === 'penerimaan')!;
    expect(Number(tr.bulan.proyeksi)).toBe(30 * JT);
    expect(Number(tr.bulan.realisasi)).toBe(25 * JT);
    expect(tr.bulan.warna).toBe('merah');
    expect(Number(tr.minggu[0]!.realisasi)).toBe(10 * JT);
    expect(Number(tr.minggu[2]!.realisasi)).toBe(15 * JT);
    const te = b.find((x) => x.jenis === 'total' && x.arah === 'pengeluaran')!;
    expect(Number(te.bulan.realisasi)).toBe(30 * JT); // 100 + 25 − 95
    expect(te.bulan.warna).toBe('merah');
    expect(te.minggu[0]!.realisasi).toBeNull();
    expect(b.find((x) => x.label === 'Invoice A')!.sumber).toBe('jurnal');
    expect(Number(res.body.pengeluaranDiLuarAnggaran)).toBe(3 * JT);
    expect(res.body.grafik.realisasi[3]).not.toBeNull();
    expect(res.body.ringkasan).toHaveLength(4);
  });

  it('pengeluaran per minggu dari real_cash_out (K-41, RUL-32); per baris tetap "—"', async () => {
    await l.prisma.realisasiPengeluaranKas.createMany({
      data: [
        { paidDate: new Date('2027-01-03'), refNumber: 'K1', amount: String(4 * JT) },
        { paidDate: new Date('2027-01-07'), refNumber: 'K2', amount: String(1 * JT) },
        { paidDate: new Date('2027-01-29'), refNumber: 'K3', amount: String(20 * JT) },
      ].map((x) => ({ ...x, source: 'mcp' as const, syncRunId: runId })),
    });
    const res = await ambil(ama.kuki, 1);
    const b = res.body.baris as {
      jenis: string;
      arah: string;
      label: string;
      minggu: { realisasi: string | null }[];
      bulan: { realisasi: string | null } | null;
    }[];
    const te = b.find((x) => x.jenis === 'total' && x.arah === 'pengeluaran')!;
    expect(te.minggu.map((m) => Number(m.realisasi))).toEqual([5 * JT, 0, 0, 20 * JT]);
    expect(Number(te.bulan!.realisasi)).toBe(25 * JT); // jumlah empat minggu
    const gaji = b.find((x) => x.label === 'Gaji')!;
    expect(gaji.minggu.every((m) => m.realisasi === null)).toBe(true);
    expect(gaji.bulan!.realisasi).toBeNull();
    expect(res.body.catatan.join(' ')).toContain('mutasi kredit');
    await l.prisma.realisasiPengeluaranKas.deleteMany();
  });

  it('bulan draf: gerbang tertutup, realisasi "—" dengan sebab', async () => {
    const res = await ambil(ama.kuki, 2);
    expect(res.status).toBe(200);
    expect(res.body.gerbang.terbuka).toBe(false);
    expect(res.body.gerbang.sebab).toContain('Disetujui');
    expect(res.body.adaRealisasi).toBe(false);
    expect(res.body.baris[0].bulan.realisasi).toBeNull();
  });

  it('bulan tanpa dokumen: baris kosong dan catatan', async () => {
    const res = await ambil(ama.kuki, 5);
    expect(res.status).toBe(200);
    expect(res.body.statusDokumen).toBeNull();
    expect(res.body.baris).toEqual([]);
  });

  it('bulan tidak sah 400; Staff Finance ditolak 403; tanpa sesi 401', async () => {
    expect((await ambil(ama.kuki, 13)).status).toBe(400);
    expect((await ambil(staff.kuki, 1)).status).toBe(403);
    expect((await ambil([], 1)).status).toBe(401);
  });
});
