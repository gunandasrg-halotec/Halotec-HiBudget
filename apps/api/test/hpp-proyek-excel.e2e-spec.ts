/**
 * US-96 — lembar HPP Proyek (Kode Proyek · akun HPP · bulan) dan HPP Umum pada ekspor/impor
 * Excel (FR-13, K-57, K-58): semua galat dilaporkan sekaligus, tanpa simpanan sebagian,
 * round trip tidak mengubah angka, berkas lama (lembar "HPP") dibaca sebagai HPP umum.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import {
  JALUR,
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Sesi;
let gaf: Sesi;
let ama: Sesi;
const id: Record<string, string> = {};
let dok27: string;

async function unduh(sesi: Sesi): Promise<Buffer> {
  const res = await request(l.app.getHttpServer())
    .get(JALUR('annual/2027/lines/export'))
    .set('Cookie', sesi.kuki)
    .buffer(true)
    .parse((r, cb) => {
      const bagian: Buffer[] = [];
      r.on('data', (c: Buffer) => bagian.push(c));
      r.on('end', () => cb(null, Buffer.concat(bagian)));
    });
  expect(res.status).toBe(200);
  return res.body as Buffer;
}
async function buka(isi: Buffer): Promise<ExcelJS.Workbook> {
  const buku = new ExcelJS.Workbook();
  await buku.xlsx.load(isi as unknown as ArrayBuffer);
  return buku;
}
const keBase64 = async (b: ExcelJS.Workbook) =>
  Buffer.from(await b.xlsx.writeBuffer()).toString('base64');
const impor = (sesi: Sesi, isi: string, terapkan: boolean) =>
  minta(l, sesi.kuki).post('annual/2027/lines/import', { isi, terapkan });

function cari(s: ExcelJS.Worksheet, kodeProyek: string, kodeAkun: string): ExcelJS.Row {
  for (let r = 1; r <= s.rowCount; r++) {
    const row = s.getRow(r);
    if (String(row.getCell(1).value) === kodeProyek && String(row.getCell(2).value) === kodeAkun)
      return row;
  }
  throw new Error(`Baris ${kodeProyek} ${kodeAkun} tidak ditemukan`);
}

async function sel(akun: string, bulan: number) {
  const b = await l.prisma.barisAnggaranTahunan.findFirst({
    where: { annualBudgetId: dok27, accountId: id[akun], category: null, month: bulan },
  });
  return { amount: (b?.amount ?? 0).toString(), proyek: (b?.projectAmount ?? 0).toString() };
}

const jan = (v: string) => Array.from({ length: 12 }, (_, i) => (i === 0 ? v : '0'));

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string) =>
    l.prisma.akun.create({ data: { code, name, type: type as never } }).then((a) => a.id);
  id.jual = await buat('4-10000', 'Autogate Sales', 'revenue');
  id.sub = await buat('5-31100', 'Subkontraktor', 'cogs');
  id.mat = await buat('5-32100', 'Material', 'cogs');
  id.pph = await buat('5-40000', 'PPh 22/23', 'cogs');
  id.opex = await buat('6-61000', 'Gaji', 'opex');
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dok27 = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
    })
  ).id;
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  ama = await masukSebagai(l, 'ama');
  const p = await minta(l, amf.kuki).post('projects', {
    year: 2027,
    client: 'UJI',
    projectType: 'Lainnya',
    name: 'Terminal K',
    category: 'contracted',
    revenueAccountId: id.jual,
    bulan: jan('1000'),
    hpp: [{ accountId: id.sub, bulan: jan('300') }],
  });
  expect(p.status).toBe(201);
  id.kodeProyek = p.body.code;
  await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: id.sub });
  expect(
    (
      await minta(l, amf.kuki).patch('annual/2027/lines', {
        perubahan: [{ accountId: id.sub, month: 1, amount: '50' }],
      })
    ).status,
  ).toBe(200);
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-96 ekspor', () => {
  it('lembar HPP dipecah: HPP Proyek (per proyek × akun) dan HPP Umum (bagian manual saja)', async () => {
    const buku = await buka(await unduh(amf));
    expect(buku.worksheets.map((s) => s.name)).toEqual([
      'Target Penjualan',
      'HPP Proyek',
      'HPP Umum',
      'Beban Operasional',
      'Lain-lain',
    ]);
    const hp = buku.getWorksheet('HPP Proyek')!;
    expect((hp.getRow(4).values as unknown[]).slice(1, 6)).toEqual([
      'Kode Proyek',
      'Kode Akun',
      'Nama Akun',
      'Nama Proyek',
      'Januari',
    ]);
    expect(cari(hp, id.kodeProyek, '5-31100').getCell(5).value).toBe(300);
    const umum = buku.getWorksheet('HPP Umum')!;
    let nilai: unknown;
    for (let r = 1; r <= umum.rowCount; r++)
      if (String(umum.getRow(r).getCell(1).value) === '5-31100')
        nilai = umum.getRow(r).getCell(5).value;
    expect(nilai).toBe(50); // efektif 350 − proyeksi 300
  });
});

describe('US-96 impor', () => {
  it('round trip tanpa perubahan: tidak ada sel berubah', async () => {
    const res = await impor(amf, await keBase64(await buka(await unduh(amf))), false);
    expect(res.status).toBe(200);
    expect(res.body.galat).toEqual([]);
    expect(res.body.totalSelBerubah).toBe(0);
  });

  it('menulis biaya proyek, memperbarui proyeksi, HPP umum utuh, dan mencatat audit', async () => {
    const buku = await buka(await unduh(amf));
    const hp = buku.getWorksheet('HPP Proyek')!;
    cari(hp, id.kodeProyek, '5-31100').getCell(6).value = 120; // Feb
    hp.addRow([id.kodeProyek, '5-32100', 'Material', 'Terminal K', 70]).commit(); // akun baru
    const isi = await keBase64(buku);
    const pra = await impor(amf, isi, false);
    expect(pra.body.galat).toEqual([]);
    expect(pra.body.totalSelBerubah).toBe(2);
    const res = await impor(amf, isi, true);
    expect(res.body.diterapkan).toBe(true);
    expect(await sel('sub', 2)).toEqual({ amount: '120', proyek: '120' });
    expect(await sel('sub', 1)).toEqual({ amount: '350', proyek: '300' });
    expect(await sel('mat', 1)).toEqual({ amount: '70', proyek: '70' });
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'proyek.hpp_diubah', summary: { contains: 'impor Excel' } },
    });
    expect(audit.after).toMatchObject({ '5-31100': '120.00', '5-32100': '70.00' });
  });

  it('galat dilaporkan sekaligus dan tidak ada simpanan sebagian', async () => {
    const buku = await buka(await unduh(amf));
    const hp = buku.getWorksheet('HPP Proyek')!;
    cari(hp, id.kodeProyek, '5-31100').getCell(7).value = 999; // sah
    hp.addRow(['', '5-31100', 'Subkontraktor', 'X', 1]).commit(); // tanpa kode proyek
    hp.addRow(['P-99-99', '5-31100', 'Subkontraktor', 'X', 1]).commit(); // kode tak dikenal
    hp.addRow([id.kodeProyek, '6-61000', 'Gaji', 'X', 1]).commit(); // bukan akun HPP
    hp.addRow([id.kodeProyek, '5-40000', 'PPh', 'X', 1]).commit(); // kelompok 5-40000
    const isi = await keBase64(buku);
    const pra = await impor(amf, isi, false);
    expect(pra.status).toBe(200);
    const galat = pra.body.galat as { lembar: string; baris: number; pesan: string }[];
    expect(galat).toHaveLength(4);
    expect(galat.every((g) => g.lembar === 'HPP Proyek' && g.baris > 0)).toBe(true);
    const teks = galat.map((g) => g.pesan).join(' | ');
    expect(teks).toContain('Kode Proyek kosong');
    expect(teks).toContain('P-99-99');
    expect(teks).toContain('6-61000');
    expect(teks).toContain('5-40000');
    const tolak = await impor(amf, isi, true);
    expect(tolak.status).toBe(422);
    expect(await sel('sub', 3)).toEqual({ amount: '0', proyek: '0' });
  });

  it('berkas lama: lembar "HPP" dibaca sebagai HPP umum', async () => {
    const buku = await buka(await unduh(amf));
    buku.removeWorksheet(buku.getWorksheet('HPP Proyek')!.id);
    const umum = buku.getWorksheet('HPP Umum')!;
    umum.name = 'HPP';
    for (let r = 1; r <= umum.rowCount; r++) {
      if (String(umum.getRow(r).getCell(1).value) === '5-31100')
        umum.getRow(r).getCell(7).value = 11;
    }
    const res = await impor(amf, await keBase64(buku), true);
    expect(res.status).toBe(200);
    expect(await sel('sub', 3)).toEqual({ amount: '11', proyek: '0' });
  });

  it('lembar HPP Proyek tanpa kolom Kode Proyek ditolak seluruhnya', async () => {
    const buku = new ExcelJS.Workbook();
    const s = buku.addWorksheet('HPP Proyek');
    s.addRow(['Judul']);
    s.addRow([]);
    s.addRow([]);
    s.addRow(['Kode Akun', 'Nama', 'Januari']);
    s.addRow(['5-31100', 'Sub', 5]);
    const res = await impor(amf, await keBase64(buku), false);
    expect(res.status).toBe(200);
    expect(res.body.galat.length).toBeGreaterThan(0);
  });

  it('hak: GAF Manajer dan peran lain tidak dapat mengimpor HPP proyek lewat Excel', async () => {
    const buku = await buka(await unduh(amf));
    cari(buku.getWorksheet('HPP Proyek')!, id.kodeProyek, '5-31100').getCell(8).value = 5;
    const isi = await keBase64(buku);
    // GAF Manajer memiliki hak HPP proyek tetapi tidak hak isi anggaran tahunan → ditolak penjaga.
    expect((await impor(gaf, isi, false)).status).toBe(403);
    expect((await impor(ama, isi, false)).status).toBe(403);
  });
});
