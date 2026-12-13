/**
 * US-40 — D2 dan D3 anggaran kas tahunan dihitung dari anggaran tahunan lewat Aturan Waktu Kas
 * (API-18, FR-14f, FR-17, RUL-05, RUL-06, RUL-09, BR-19).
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
const akun: Record<string, string> = {};
let dok27: string;
const JT = 1_000_000;
const rp = (juta: number) => (juta * JT).toFixed(2);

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

interface Bagian {
  kode: string;
  bulan: string[];
  total: string;
  peringatan?: string[];
  baris: {
    id: string | null;
    label: string;
    keterangan: string;
    sumber: string;
    dapatDiisi: boolean;
    bulan: string[];
    total: string;
  }[];
}

async function bacaKas() {
  const amf = await masukSebagai(l, 'amf');
  const res = await minta(l, amf.kuki).get('annual/2027/cash');
  expect(res.status).toBe(200);
  const bagian = (k: string) => res.body.bagian.find((b: Bagian) => b.kode === k) as Bagian;
  return { body: res.body, D2: bagian('D2'), D3: bagian('D3') };
}

const baris = (b: Bagian, awal: string) => b.baris.find((x) => x.label.startsWith(awal))!;

beforeAll(async () => {
  l = await siapkanLingkungan();
  for (const [code, name, type] of [
    ['5-30100', 'Gaji Teknisi', 'cogs'],
    ['5-40100', 'PPh 23 Dibayar', 'cogs'],
    ['6-48000', 'Penyusutan', 'opex'],
    ['6-56100', 'Sewa Kantor Medan', 'opex'],
    ['6-99000', 'Beban Konsultan Khusus', 'opex'],
    ['4-40100', 'Pendapatan Jasa', 'revenue'],
  ] as const) {
    akun[code] = (await l.prisma.akun.create({ data: { code, name, type } })).id;
  }
  expect(await pasangAturanBawaan(l.prisma)).toBe(16);

  const t27 = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: String(1000 * JT) },
  });
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
    })
  ).id;
  for (let m = 1; m <= 12; m++) await anggaran(dok27, '5-30100', m, 100);
  await anggaran(dok27, '5-40100', 1, 10);
  await anggaran(dok27, '5-40100', 3, 5);
  await anggaran(dok27, '5-40100', 12, 20);
  await anggaran(dok27, '6-48000', 1, 50);
  await anggaran(dok27, '6-56100', 2, 30);
  await anggaran(dok27, '6-99000', 2, 7);
  await anggaran(dok27, '4-40100', 1, 500);

  const amf = await masukSebagai(l, 'amf');
  const capex = await minta(l, amf.kuki).post('capex-items', {
    year: 2027,
    name: 'Server pusat data',
    category: 'Hardware',
    month: 3,
    amount: String(150 * JT),
  });
  expect(capex.status).toBe(201);
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-18 D2/D3 dari anggaran tahunan (US-40)', () => {
  it('D2: satu baris per aturan kas aktif (tanpa nonkas dan CAPEX), urut sort, hasil hitung', async () => {
    const { D2 } = await bacaKas();
    expect(D2.baris).toHaveLength(14);
    expect(D2.baris.map((b) => b.label)).not.toContain('Penyusutan (6-48) — dihitung di Jurnal');
    expect(D2.baris[0]).toMatchObject({
      id: null,
      sumber: 'anggaran',
      dapatDiisi: false,
      label: 'Gaji karyawan (5-3xxxx, 6-41/42/43)',
      keterangan: 'Bulan berjalan · minggu 4',
    });
    expect(baris(D2, 'Gaji').bulan).toEqual(Array(12).fill(rp(100)));
    expect(baris(D2, 'Sewa kantor').bulan[1]).toBe(rp(30));
    expect(baris(D2, 'Sewa kantor').keterangan).toBe('Bulan berjalan · minggu 1');
  });

  it('nxt_*: Januari nol tanpa anggaran tahun lalu; Desember tahun berjalan tidak masuk (RUL-05, BR-19)', async () => {
    const { D2 } = await bacaKas();
    const pph = baris(D2, 'PPh 22/23');
    expect(pph.keterangan).toBe('Bulan berikut · minggu 2');
    expect(pph.bulan.slice(0, 4)).toEqual([rp(0), rp(10), rp(0), rp(5)]);
    expect(pph.total).toBe(rp(15));
    // Akrual nonkas (penyusutan) dan akun tanpa aturan tidak masuk; pendapatan diabaikan.
    expect(D2.bulan.slice(0, 3)).toEqual([rp(100), rp(140), rp(100)]);
    expect(D2.total).toBe(rp(1200 + 30 + 15));
  });

  it('RUL-06: akun beranggaran tanpa aturan diperingatkan pada D2', async () => {
    const { D2, D3 } = await bacaKas();
    expect(D2.peringatan).toEqual([
      '1 akun beranggaran tanpa Aturan Waktu Kas tidak dihitung (6-99000)',
    ]);
    expect(D3.peringatan).toBeUndefined();
  });

  it('D3: CAPEX menurut aturan is_capex; masuk total pengeluaran dan saldo (RUL-09, RUL-10)', async () => {
    const { body, D3 } = await bacaKas();
    expect(D3.baris).toHaveLength(1);
    expect(D3.baris[0]).toMatchObject({ id: null, dapatDiisi: false });
    expect(D3.bulan.slice(0, 4)).toEqual([rp(0), rp(0), rp(150), rp(0)]);
    expect(body.pengeluaran.bulan.slice(0, 3)).toEqual([rp(100), rp(140), rp(250)]);
    expect(body.saldoAkhir.slice(0, 3)).toEqual([rp(900), rp(760), rp(510)]);
    expect(body.pengeluaran.total).toBe(rp(1245 + 150));
    expect(body.saldoAkhir[11]).toBe(rp(1000 - 1395));

    await l.prisma.aturanKas.updateMany({ where: { isCapex: true }, data: { timing: 'nxt_w1' } });
    const geser = await bacaKas();
    expect(geser.D3.bulan.slice(0, 4)).toEqual([rp(0), rp(0), rp(0), rp(150)]);
    expect(geser.D3.baris[0]!.keterangan).toBe('Bulan berikut · minggu 1');
    await l.prisma.aturanKas.updateMany({ where: { isCapex: true }, data: { timing: 'ini_w2' } });
  });

  it('Januari nxt_* memakai akrual Desember tahun sebelumnya bila dokumennya ada', async () => {
    const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'berlaku' } });
    // Dokumen berlaku dipilih walau ada versi lebih baru yang masih draf.
    const dok26 = await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t26.id, version: 1, status: 'berlaku' },
    });
    const draf26 = await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t26.id, version: 2, status: 'draf' },
    });
    await anggaran(dok26.id, '5-40100', 12, 40);
    await anggaran(dok26.id, '5-30100', 12, 999);
    await anggaran(draf26.id, '5-40100', 12, 77);

    const { D2, body } = await bacaKas();
    expect(baris(D2, 'PPh 22/23').bulan[0]).toBe(rp(40));
    // Aturan ini_* tidak terpengaruh tahun lalu.
    expect(baris(D2, 'Gaji').bulan[0]).toBe(rp(100));
    expect(body.pengeluaran.bulan[0]).toBe(rp(140));
    expect(body.saldoAkhir[0]).toBe(rp(860));
  });

  it('aturan nonaktif tidak dihitung; akunnya menjadi peringatan RUL-06', async () => {
    await l.prisma.aturanKas.updateMany({
      where: { label: { startsWith: 'Sewa kantor' } },
      data: { isActive: false },
    });
    const { D2 } = await bacaKas();
    expect(D2.baris).toHaveLength(13);
    expect(D2.peringatan![0]).toBe(
      '2 akun beranggaran tanpa Aturan Waktu Kas tidak dihitung (6-56100, 6-99000)',
    );
    await l.prisma.aturanKas.updateMany({
      where: { label: { startsWith: 'Sewa kantor' } },
      data: { isActive: true },
    });
  });

  it('akun pada dua aturan dihitung sekali, pada aturan pertama menurut sort (FR-17a)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('cash-rules', {
      label: 'Gaji ganda',
      timing: 'ini_w1',
      accountIds: [akun['5-30100']],
    });
    expect(res.status).toBe(201);
    const { D2 } = await bacaKas();
    expect(baris(D2, 'Gaji ganda').total).toBe(rp(0));
    expect(baris(D2, 'Gaji karyawan').total).toBe(rp(1200));
    expect(D2.peringatan).toContain(
      '1 akun dicakup lebih dari satu aturan; dihitung sekali pada aturan pertama (5-30100)',
    );
  });
});
