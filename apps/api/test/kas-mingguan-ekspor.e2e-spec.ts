/** US-46 — ekspor lembar kas PDF/XLSX (API-26, FR-23, K-22). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Sesi;
const JT = 1_000_000;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: String(1000 * JT) },
  });
  const dok = await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t.id, month: 1 } });
  const b = await l.prisma.barisKasBulanan.create({
    data: {
      dokumenId: dok.id,
      kind: 'pengeluaran',
      source: 'anggaran',
      label: 'Gaji karyawan',
      basisNote: 'Anggaran tahunan · Bulan berjalan · minggu 4',
      derivedTotal: String(90 * JT),
    },
  });
  await l.prisma.nilaiKasBulanan.create({
    data: { barisId: b.id, week: 4, amount: String(100 * JT) },
  });
  amf = await masukSebagai(l, 'amf');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

const unduh = (kuki: string[], url: string) =>
  minta(l, kuki)
    .get(url)
    .buffer(true)
    .parse((res, selesai) => {
      const bagian: Buffer[] = [];
      res.on('data', (c: Buffer) => bagian.push(c));
      res.on('end', () => selesai(null, Buffer.concat(bagian)));
    });

describe('US-46 ekspor lembar kas', () => {
  it('XLSX dapat diunduh dan isinya sama dengan layar (API-22)', async () => {
    const res = await unduh(amf.kuki, 'cash/2027/1/export?format=xlsx');
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('anggaran-kas-2027-01.xlsx');
    expect(res.headers['content-type']).toContain('spreadsheetml');

    const buku = new ExcelJS.Workbook();
    await buku.xlsx.load(res.body as Buffer);
    const lembar = buku.worksheets[0]!;
    const teks: string[][] = [];
    lembar.eachRow((r) => teks.push((r.values as unknown[]).slice(1).map((v) => String(v ?? ''))));
    expect(teks[0]![0]).toBe('Anggaran Kas Januari 2027');
    const gaji = teks.find((r) => r[0] === 'Gaji karyawan')!;
    expect(gaji.slice(2, 9)).toEqual([
      '0',
      '0',
      '0',
      '100.000.000',
      '100.000.000',
      '90.000.000',
      '10.000.000',
    ]);
    expect(teks.find((r) => r[0] === 'E. SALDO AKHIR')).toBeDefined();
    expect(teks.some((r) => r.join('|').includes('GAF Manajer'))).toBe(true);
  });

  it('PDF berawalan %PDF dan bernama berkas bulan itu', async () => {
    const res = await unduh(amf.kuki, 'cash/2027/1/export?format=pdf');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('anggaran-kas-2027-01.pdf');
    expect((res.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('format salah 400 ERR-01; dokumen tidak ada 404; tanpa masuk 401', async () => {
    const salah = await minta(l, amf.kuki).get('cash/2027/1/export?format=doc');
    expect(salah.status).toBe(400);
    expect(salah.body.kode).toBe('ERR-01');
    expect((await minta(l, amf.kuki).get('cash/2027/1/export')).status).toBe(400);
    expect((await minta(l, amf.kuki).get('cash/2027/5/export?format=pdf')).status).toBe(404);
    expect((await minta(l, []).get('cash/2027/1/export?format=pdf')).status).toBe(401);
  });

  it('peran yang boleh melihat anggaran dapat mengunduh (GAF Manajer)', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    expect((await unduh(gaf.kuki, 'cash/2027/1/export?format=pdf')).status).toBe(200);
  });
});
