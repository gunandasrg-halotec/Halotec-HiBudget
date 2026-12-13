/** US-60 — API-31 ekspor laporan XLSX/PDF (FR-42): angka berkas sama dengan JSON laporan. */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let tahunId: string;
let amf: Awaited<ReturnType<typeof masukSebagai>>;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string, groupCode?: string) =>
    l.prisma.akun
      .create({ data: { code, name, type: type as never, groupCode } })
      .then((a) => a.id);
  await l.prisma.kelompokAkun.create({ data: { code: 'PURCH', name: 'Purchasing', sort: 1 } });
  const jual = await buat('4-10000', 'Autogate System Sales', 'revenue');
  const beli = await buat('5-10100', 'Pembelian Barang', 'cogs', 'PURCH');
  const listrik = await buat('6-60101', 'Listrik Kantor', 'opex');
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  tahunId = t.id;
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t.id, version: 1, status: 'draf' },
  });
  const b = (accountId: string, month: number, amount: string, category?: string) => ({
    annualBudgetId: dok.id,
    accountId,
    month,
    amount,
    category: (category ?? null) as never,
  });
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [1, 2, 3].flatMap((m) => [
      b(jual, m, '1000.00', 'contracted'),
      b(beli, m, '300.00'),
      b(listrik, m, '100.00'),
    ]),
  });
  const run = await l.prisma.sinkronisasiRun.create({
    data: { source: 'mcp', status: 'selesai', trigger: 'manual' },
  });
  const r = (accountId: string, month: number, amount: string) => ({
    fiscalYearId: t.id,
    accountId,
    month,
    amount,
    source: 'mcp' as never,
    syncRunId: run.id,
  });
  await l.prisma.realisasiAkunBulan.createMany({
    data: [
      r(jual, 1, '1200.00'),
      r(jual, 2, '800.00'),
      r(beli, 1, '250.00'),
      r(beli, 2, '350.00'),
      r(listrik, 1, '90.00'),
      r(listrik, 2, '90.00'),
    ],
  });
  await l.prisma.tahunAnggaran.update({ where: { id: tahunId }, data: { status: 'berlaku' } });
  await l.prisma.anggaranTahunan.updateMany({
    where: { fiscalYearId: tahunId },
    data: { status: 'berlaku' },
  });
  amf = await masukSebagai(l, 'amf');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

const unduh = (url: string, kuki = amf.kuki) =>
  minta(l, kuki)
    .get(url)
    .buffer(true)
    .parse((res, selesai) => {
      const bagian: Buffer[] = [];
      res.on('data', (c: Buffer) => bagian.push(c));
      res.on('end', () => selesai(null, Buffer.concat(bagian)));
    });

const URL = [
  ['budget-vs-actual', 'year=2027&from=1&to=3', 'anggaran-vs-realisasi-2027-01-03'],
  ['revenue', 'year=2027&from=1&to=3', 'pendapatan-2027-01-03'],
  ['cash-weekly', 'year=2027&month=1', 'laporan-kas-mingguan-2027-01'],
] as const;

describe('API-31 ekspor laporan', () => {
  for (const [jalur, kueri, nama] of URL) {
    it(`${jalur}: XLSX dan PDF dapat diunduh`, async () => {
      const x = await unduh(`reports/${jalur}/export?${kueri}&format=xlsx`);
      expect(x.status).toBe(200);
      expect(x.headers['content-type']).toContain('spreadsheetml');
      expect(x.headers['content-disposition']).toContain(`${nama}.xlsx`);
      const p = await unduh(`reports/${jalur}/export?${kueri}&format=pdf`);
      expect(p.status).toBe(200);
      expect(p.headers['content-type']).toContain('application/pdf');
      expect(p.headers['content-disposition']).toContain(`${nama}.pdf`);
      expect((p.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    });

    it(`${jalur}: format salah 400, staf lapangan 403`, async () => {
      expect(
        (await minta(l, amf.kuki).get(`reports/${jalur}/export?${kueri}&format=doc`)).status,
      ).toBe(400);
      expect((await minta(l, amf.kuki).get(`reports/${jalur}/export?${kueri}`)).status).toBe(400);
      const staf = await masukSebagai(l, 'staff_mdn', 'medan');
      expect(
        (await minta(l, staf.kuki).get(`reports/${jalur}/export?${kueri}&format=xlsx`)).status,
      ).toBe(403);
    });
  }

  it('angka XLSX Anggaran vs Realisasi sama dengan JSON laporan', async () => {
    const json = (await minta(l, amf.kuki).get('reports/budget-vs-actual?year=2027&from=1&to=3'))
      .body;
    const res = await unduh('reports/budget-vs-actual/export?year=2027&from=1&to=3&format=xlsx');
    const buku = new ExcelJS.Workbook();
    await buku.xlsx.load(res.body as Buffer);
    const baris = new Map<string, ExcelJS.Row>();
    buku.worksheets[0]!.eachRow((r) => baris.set(String(r.getCell(1).value), r));
    const total = baris.get('Total Pendapatan')!;
    expect(total.getCell(2).value).toBe(Number(json.pendapatan.total.anggaran));
    expect(total.getCell(3).value).toBe(Number(json.pendapatan.total.realisasi));
    expect(total.getCell(4).value).toBe(Number(json.pendapatan.total.varians));
    const laba = baris.get('Laba (Rugi) Operasional')!;
    expect(laba.getCell(3).value).toBe(Number(json.labaOperasional.realisasi));
    const purch =
      baris.get('PURCH Purchasing') ??
      [...baris.entries()].find(([k]) => k.includes('Purchasing'))?.[1];
    expect(purch!.getCell(3).value).toBe(Number(json.hpp.kelompok[0].realisasi));
  });
});
