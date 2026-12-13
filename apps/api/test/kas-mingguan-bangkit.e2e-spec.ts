/**
 * US-43 — membangkitkan baris anggaran kas bulanan dari anggaran kas tahunan
 * (API-23, RUL-14, RUL-05, RUL-04, FR-17, FR-14h, BR-13).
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
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Sesi;
let gaf: Sesi;
const akun: Record<string, string> = {};
let dok27: string;
const JT = 1_000_000;

async function anggaran(kode: string, bulan: number, juta: number) {
  await l.prisma.barisAnggaranTahunan.create({
    data: {
      annualBudgetId: dok27,
      accountId: akun[kode]!,
      month: bulan,
      amount: String(juta * JT),
    },
  });
}

interface Baris {
  label: string;
  sumber: string;
  keterangan: string;
  minggu: string[];
  total: string;
  dariKasTahunan: string | null;
  selisih: string | null;
  diLuarAnggaran: boolean;
}
const juta = (v: string) => Number(v) / JT;
const cari = (b: Baris[], awal: string) => b.find((x) => x.label.startsWith(awal))!;

beforeAll(async () => {
  l = await siapkanLingkungan();
  for (const [code, name, type] of [
    ['5-30100', 'Gaji Teknisi', 'cogs'],
    ['5-40100', 'PPh 23 Dibayar', 'cogs'],
    ['6-56100', 'Sewa Kantor Medan', 'opex'],
  ] as const) {
    akun[code] = (await l.prisma.akun.create({ data: { code, name, type } })).id;
  }
  await pasangAturanBawaan(l.prisma);
  const t = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: String(1000 * JT) },
  });
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  for (let m = 1; m <= 12; m++) await anggaran('5-30100', m, 100);
  await anggaran('5-40100', 1, 10);
  await anggaran('6-56100', 2, 30);
  // Baris manual pajak (D4) pada kas tahunan: Februari 8 juta.
  const d4 = await l.prisma.barisKasTahunan.create({
    data: { annualBudgetId: dok27, section: 'D4', source: 'manual', label: 'Setoran PPN' },
  });
  await l.prisma.nilaiKasTahunan.create({
    data: { annualCashLineId: d4.id, month: 2, amount: String(8 * JT) },
  });
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-43 pembangkitan baris kas bulanan', () => {
  it('hanya Asisten Manajer Finance yang membangkitkan (403 untuk lainnya)', async () => {
    for (const peran of ['gaf', 'dir', 'ama', 'staff_jkt', 'admin']) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('cash/2027/2/generate');
      // Direktur sebagai Super User boleh (K-31); lainnya ditolak.
      expect(res.status, peran).toBe(peran === 'dir' ? 200 : 403);
    }
    // Dokumen Februari dibuat Direktur pada loop di atas; hapus agar uji berikutnya bersih.
    await l.prisma.anggaranKasBulanan.deleteMany({ where: { month: 2 } });
  });

  it('Februari: gaji minggu 4, sewa minggu 1, PPh Januari dibayar minggu 2, pajak manual minggu 3', async () => {
    const res = await minta(l, amf.kuki).post('cash/2027/2/generate');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('draf');
    const keluar = res.body.pengeluaran as Baris[];

    const gaji = cari(keluar, 'Gaji karyawan');
    expect(gaji.minggu.map(juta)).toEqual([0, 0, 0, 100]);
    expect(gaji.sumber).toBe('anggaran');
    expect(gaji.keterangan).toBe('Anggaran tahunan · Bulan berjalan · minggu 4');
    expect(gaji.dariKasTahunan).toBe(gaji.total);
    expect(gaji.selisih).toBe('0.00');

    const sewa = cari(keluar, 'Sewa kantor');
    expect(sewa.minggu.map(juta)).toEqual([30, 0, 0, 0]);

    const pph = cari(keluar, 'PPh 22/23');
    expect(pph.minggu.map(juta)).toEqual([0, 10, 0, 0]);

    const ppn = cari(keluar, 'Setoran PPN');
    expect(ppn.sumber).toBe('manual');
    expect(ppn.minggu.map(juta)).toEqual([0, 0, 8, 0]);

    expect(juta(res.body.totalPengeluaran)).toBe(148);
    // Saldo awal Februari = kas awal tahun (Januari belum dibuat → saldo akhir kas tahunan Jan).
    expect(res.body.minggu).toHaveLength(4);
  });

  it('baris bernilai nol tidak dibangkitkan; Januari tanpa PPh karena tidak ada Desember lalu', async () => {
    const res = await minta(l, amf.kuki).post('cash/2027/1/generate');
    expect(res.status).toBe(200);
    const keluar = res.body.pengeluaran as Baris[];
    expect(keluar.find((x) => x.label.startsWith('PPh 22/23'))?.total ?? '0.00').toBe('0.00');
    expect(keluar.find((x) => x.label.startsWith('Sewa kantor'))).toBeUndefined();
    expect(cari(keluar, 'Gaji karyawan').minggu.map(juta)).toEqual([0, 0, 0, 100]);
  });

  it('RUL-14: nilai tersalin dan tidak berubah saat anggaran tahunan disunting', async () => {
    await l.prisma.barisAnggaranTahunan.updateMany({
      where: { annualBudgetId: dok27, accountId: akun['5-30100']! },
      data: { amount: String(999 * JT) },
    });
    const lihat = await minta(l, amf.kuki).get('cash/2027/2');
    expect(juta(cari(lihat.body.pengeluaran, 'Gaji karyawan').total)).toBe(100);
  });

  it('membangkitkan ulang mengganti baris turunan tetapi mempertahankan baris manual pengguna', async () => {
    const feb = await l.prisma.anggaranKasBulanan.findFirstOrThrow({ where: { month: 2 } });
    await l.prisma.barisKasBulanan.create({
      data: {
        dokumenId: feb.id,
        kind: 'pengeluaran',
        source: 'manual',
        label: 'Kas cadangan',
        isOutOfBudget: true,
      },
    });
    const res = await minta(l, amf.kuki).post('cash/2027/2/generate');
    expect(res.status).toBe(200);
    // Anggaran tahunan kini 999 → nilai baru diambil.
    expect(juta(cari(res.body.pengeluaran, 'Gaji karyawan').total)).toBe(999);
    expect(cari(res.body.pengeluaran, 'Kas cadangan').diLuarAnggaran).toBe(true);
    // Tidak ada baris ganda.
    expect(
      res.body.pengeluaran.filter((x: Baris) => x.label.startsWith('Gaji karyawan')),
    ).toHaveLength(1);
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.bangkitkan', entityId: feb.id },
      orderBy: { at: 'desc' },
    });
    expect(log.summary).toContain('Anggaran Kas Februari 2027');
  });

  it('dokumen yang bukan draf menolak 409 ERR-03', async () => {
    await minta(l, amf.kuki).post('cash/2027/2/submit');
    const res = await minta(l, amf.kuki).post('cash/2027/2/generate');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
    expect((await minta(l, gaf.kuki).get('cash/2027/2')).status).toBe(200);
  });

  it('bulan di luar 1–12 ditolak 400', async () => {
    expect((await minta(l, amf.kuki).post('cash/2027/0/generate')).status).toBe(400);
  });
});
