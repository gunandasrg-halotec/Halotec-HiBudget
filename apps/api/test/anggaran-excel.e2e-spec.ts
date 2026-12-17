/**
 * US-67 — impor/ekspor Excel anggaran tahunan (FR-13, SRS-S05, SRS-S06): ekspor satu lembar per
 * tab, impor dengan pratinjau, semua-atau-tidak-sama-sekali, hak per akun, dan jejak audit.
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
let stafMedan: Sesi;
let ama: Sesi;
const id: Record<string, string> = {};

async function unduh(sesi: Sesi, jalur: string): Promise<Buffer> {
  const res = await request(l.app.getHttpServer())
    .get(JALUR(jalur))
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

/** Mencari baris akun (dan kategori) pada lembar. */
function cariBaris(s: ExcelJS.Worksheet, kode: string, kategori?: string): ExcelJS.Row {
  for (let r = 1; r <= s.rowCount; r++) {
    const row = s.getRow(r);
    if (
      String(row.getCell(1).value) === kode &&
      (kategori === undefined || String(row.getCell(3).value) === kategori)
    ) {
      return row;
    }
  }
  throw new Error(`Baris ${kode} tidak ditemukan`);
}

const impor = (sesi: Sesi, isi: string, terapkan: boolean, tahun = 2027) =>
  minta(l, sesi.kuki).post(`annual/${tahun}/lines/import`, { isi, terapkan });

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string, sisa: object = {}) =>
    l.prisma.akun.create({ data: { code, name, type: type as never, ...sisa } }).then((a) => a.id);
  id.autogate = await buat('4-10000', 'Autogate System Sales', 'revenue');
  id.listrikMdn = await buat('6-60101', 'Listrik Kantor Medan', 'opex', { location: 'medan' });
  id.listrikJkt = await buat('6-60201', 'Listrik Kantor Jakarta', 'opex', { location: 'jakarta' });
  id.hardware = await buat('5-12000', 'Hardware', 'cogs', { location: 'bersama' });
  id.sewaBaru = await buat('6-60301', 'Sewa Baru', 'opex', { location: 'medan' });
  id.kas = await buat('1-10001', 'Kas', 'asset');
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
  });
  const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'ditutup' } });
  await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t26.id, version: 1, status: 'ditutup' },
  });
  amf = await masukSebagai(l, 'amf');
  stafMedan = await masukSebagai(l, 'staff_mdn', 'medan');
  ama = await masukSebagai(l, 'ama');
  for (const akun of [id.autogate, id.listrikMdn, id.listrikJkt, id.hardware]) {
    const r = await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: akun });
    expect(r.status).toBe(201);
  }
  // nilai awal lewat layar: Autogate Contracted Jan 100 jt, Listrik Medan Jan 2 jt
  const awal = await minta(l, amf.kuki).patch('annual/2027/lines', {
    perubahan: [
      { accountId: id.autogate, category: 'contracted', month: 1, amount: '100000000.00' },
      { accountId: id.listrikMdn, month: 1, amount: '2000000.00' },
    ],
  });
  expect(awal.status).toBe(200);
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-67 ekspor Excel', () => {
  it('menghasilkan satu lembar per tab dengan nilai rupiah penuh', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    expect(buku.worksheets.map((s) => s.name)).toEqual([
      'Target Penjualan',
      'HPP',
      'Beban Operasional',
      'Lain-lain',
    ]);
    const pend = buku.getWorksheet('Target Penjualan')!;
    const baris = cariBaris(pend, '4-10000', 'Berkontrak (Contracted Work)');
    expect(baris.getCell(5).value).toBe(100000000);
    const opex = buku.getWorksheet('Beban Operasional')!;
    expect(cariBaris(opex, '6-60101').getCell(5).value).toBe(2000000);
    expect(String(pend.getCell('A1').value)).toContain('Anggaran Tahunan 2027');
  });

  it('dapat diunduh pelihat anggaran mana pun', async () => {
    expect((await unduh(ama, 'annual/2027/lines/export')).length).toBeGreaterThan(1000);
  });
});

describe('US-67 impor Excel', () => {
  it('pratinjau tidak mengubah apa pun; terapkan menulis dan mencatat audit', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    const pend = buku.getWorksheet('Target Penjualan')!;
    cariBaris(pend, '4-10000', 'Berkontrak (Contracted Work)').getCell(6).value = 150000000; // Feb
    cariBaris(pend, '4-10000', 'Leads').getCell(7).value = 30000000; // Mar
    const opex = buku.getWorksheet('Beban Operasional')!;
    cariBaris(opex, '6-60101').getCell(5).value = 2500000; // Jan naik
    const isi = await keBase64(buku);

    const pra = await impor(amf, isi, false);
    expect(pra.status).toBe(200);
    expect(pra.body.diterapkan).toBe(false);
    expect(pra.body.galat).toEqual([]);
    expect(pra.body.totalSelBerubah).toBe(3);
    expect(pra.body.contoh).toContainEqual(
      expect.objectContaining({
        akun: '6-60101',
        bulan: 'Januari',
        lama: '2000000.00',
        baru: '2500000.00',
      }),
    );
    expect(await l.prisma.barisAnggaranTahunan.count({ where: { amount: { not: 0 } } })).toBe(2);

    const res = await impor(amf, isi, true);
    expect(res.status).toBe(200);
    expect(res.body.diterapkan).toBe(true);
    const tab = await minta(l, amf.kuki).get('annual/2027/lines?tab=pendapatan');
    const kontrak = tab.body.baris.find(
      (b: { code: string; category: string }) =>
        b.code === '4-10000' && b.category === 'contracted',
    );
    expect(kontrak.bulan.slice(0, 2)).toEqual(['100000000.00', '150000000.00']);
    const audit = await l.prisma.logAudit.findMany({
      where: { action: 'anggaran_tahunan.impor_excel' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.summary).toContain('Impor Excel');
    expect(audit[0]!.summary).toContain('3 sel');
  });

  it('impor ulang berkas yang sama tidak mengubah apa-apa', async () => {
    const isi = (await unduh(amf, 'annual/2027/lines/export')).toString('base64');
    const res = await impor(amf, isi, true);
    expect(res.status).toBe(200);
    expect(res.body.totalSelBerubah).toBe(0);
    expect(res.body.peringatan.join(' ')).toContain('Tidak ada nilai yang berbeda');
  });

  it('galat per baris menolak seluruh impor (semua atau tidak sama sekali)', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    const pend = buku.getWorksheet('Target Penjualan')!;
    const opex = buku.getWorksheet('Beban Operasional')!;
    cariBaris(opex, '6-60101').getCell(8).value = 999; // sah
    cariBaris(pend, '4-10000', 'Leads').getCell(8).value = 'abc'; // bukan angka
    cariBaris(pend, '4-10000', 'Carry Over').getCell(1).value = '9-99999'; // akun tidak ada
    cariBaris(opex, '6-60201').getCell(3).value = 'Leads'; // kategori pada akun non-pendapatan
    const hpp = buku.getWorksheet('HPP')!;
    const salah = hpp.addRow(['6-60101', 'Listrik', '', 'Medan', 5]); // akun opex di lembar HPP
    salah.commit();
    const isi = await keBase64(buku);

    const pra = await impor(amf, isi, false);
    expect(pra.status).toBe(200);
    const pesan = (pra.body.galat as { pesan: string }[]).map((g) => g.pesan).join(' | ');
    expect(pesan).toContain('bukan angka');
    expect(pesan).toContain('9-99999');
    expect(pesan).toContain('kolom Kategori harus kosong');
    expect(pesan).toContain('bukan akun lembar HPP');

    const terap = await impor(amf, isi, true);
    expect(terap.status).toBe(422);
    expect(terap.body.kode).toBe('ERR-04');
    const baris = await l.prisma.barisAnggaranTahunan.findFirstOrThrow({
      where: { accountId: id.listrikMdn, month: 4 },
    });
    expect(baris.amount.toString()).toBe('0'); // 999 pada Apr tidak tertulis
  });

  it('baris ganda dan kategori tak dikenal dilaporkan', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    const pend = buku.getWorksheet('Target Penjualan')!;
    pend.addRow(['4-10000', 'Autogate System Sales', 'Leads', 'Umum', 1]).commit();
    cariBaris(pend, '4-10000', 'Carry Over').getCell(3).value = 'Kategori Ngawur';
    const pra = await impor(amf, await keBase64(buku), false);
    const pesan = (pra.body.galat as { pesan: string }[]).map((g) => g.pesan).join(' | ');
    expect(pesan).toContain('lebih dari sekali');
    expect(pesan).toContain('Kategori Ngawur');
  });

  it('berkas yang bukan Excel ditolak 400; lembar tak dikenal hanya diperingatkan', async () => {
    const rusak = await impor(amf, Buffer.from('bukan excel').toString('base64'), false);
    expect(rusak.status).toBe(400);
    expect(rusak.body.kode).toBe('ERR-01');

    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    buku.addWorksheet('Catatan').addRow(['bebas']);
    const pra = await impor(amf, await keBase64(buku), false);
    expect(pra.body.galat).toEqual([]);
    expect(pra.body.peringatan.join(' ')).toContain('Catatan');
  });

  it('hak per akun: staf Medan boleh akun Medan, ditolak untuk Jakarta dan pendapatan', async () => {
    const buku = await buka(await unduh(stafMedan, 'annual/2027/lines/export'));
    const opex = buku.getWorksheet('Beban Operasional')!;
    cariBaris(opex, '6-60101').getCell(10).value = 1111; // Medan: boleh
    const isi1 = await keBase64(buku);
    expect((await impor(stafMedan, isi1, true)).status).toBe(200);

    cariBaris(opex, '6-60201').getCell(10).value = 2222; // Jakarta: tidak boleh
    cariBaris(buku.getWorksheet('Target Penjualan')!, '4-10000', 'Leads').getCell(10).value = 3333;
    const pra = await impor(stafMedan, await keBase64(buku), false);
    const pesan = (pra.body.galat as { pesan: string }[]).map((g) => g.pesan);
    expect(pesan.filter((p) => p.includes('tidak berwenang'))).toHaveLength(2);
    expect((await impor(stafMedan, await keBase64(buku), true)).status).toBe(422);
  });

  it('akun yang belum ada pada anggaran hanya dapat ditambah AMF', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    const opex = buku.getWorksheet('Beban Operasional')!;
    opex.addRow(['6-60301', 'Sewa Baru', '', 'Umum', 7777]).commit();
    const isi = await keBase64(buku);
    const staf = await impor(stafMedan, isi, false);
    expect((staf.body.galat as { pesan: string }[]).map((g) => g.pesan).join(' ')).toContain(
      'hanya Asisten Manajer Finance',
    );
    const ok = await impor(amf, isi, true);
    expect(ok.status).toBe(200);
    expect(ok.body.totalSelBerubah).toBe(1);
  });

  it('ditolak bagi yang tanpa hak isi, dan bila dokumen sudah ditutup', async () => {
    const isi = (await unduh(amf, 'annual/2027/lines/export')).toString('base64');
    expect((await impor(ama, isi, false)).status).toBe(403);
    const tutup = (await impor(amf, isi, false, 2026)).status;
    expect(tutup).toBe(409);
  });
});
