/**
 * US-67 — impor/ekspor Excel anggaran tahunan (FR-13, SRS-S05, SRS-S06): ekspor satu lembar per
 * tab, impor dengan pratinjau, semua-atau-tidak-sama-sekali, hak per akun, dan jejak audit.
 * US-90 (Sprint 14) — lembar penjualan per proyek: kolom Kode Proyek, nilai = nilai proyek (ENT-09),
 * proyeksi dibangun ulang, kode/kategori salah menolak seluruh lembar.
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

/** Lembar penjualan: baris proyek menurut Kode Proyek (kolom 1); bulan mulai kolom 6. */
function cariProyek(s: ExcelJS.Worksheet, kode: string): ExcelJS.Row {
  for (let r = 1; r <= s.rowCount; r++) {
    if (String(s.getRow(r).getCell(1).value) === kode) return s.getRow(r);
  }
  throw new Error(`Proyek ${kode} tidak ditemukan`);
}

const nilaiProyek = async (kode: string) => {
  const hasil = await minta(l, amf.kuki).get('projects?year=2027');
  return (hasil.body.proyek as { code: string; bulan: string[] }[]).find((p) => p.code === kode)!;
};

const proyeksiBulan = async (kategori: string, bulan: number): Promise<string> => {
  const b = await l.prisma.barisAnggaranTahunan.findFirst({
    where: { accountId: id.autogate, category: kategori as never, month: bulan },
  });
  return (b?.amount ?? 0).toString();
};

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
  for (const akun of [id.listrikMdn, id.listrikJkt, id.hardware]) {
    const r = await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: akun });
    expect(r.status).toBe(201);
  }
  // nilai awal: P-27-01 Berkontrak Jan 100 jt (nilai proyek); Listrik Medan Jan 2 jt (lewat layar)
  const buatProyek = (name: string, category: string, bulan?: string[]) =>
    minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name,
      category,
      revenueAccountId: id.autogate,
      ...(bulan ? { bulan } : {}),
    });
  const jan100 = Array.from({ length: 12 }, (_, i) => (i === 0 ? '100000000' : '0'));
  expect((await buatProyek('Terminal K', 'contracted', jan100)).status).toBe(201);
  expect((await buatProyek('Prospek Pelabuhan', 'leads')).status).toBe(201);
  expect((await buatProyek('Warisan', 'carry_over')).status).toBe(201);
  const awal = await minta(l, amf.kuki).patch('annual/2027/lines', {
    perubahan: [{ accountId: id.listrikMdn, month: 1, amount: '2000000.00' }],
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
      'HPP Proyek',
      'HPP Umum',
      'Beban Operasional',
      'Lain-lain',
    ]);
    const pend = buku.getWorksheet('Target Penjualan')!;
    const kepala = pend.getRow(4).values as unknown[];
    expect(kepala.slice(1, 6)).toEqual([
      'Kode Proyek',
      'Kode Akun',
      'Nama Akun',
      'Kategori',
      'Nama Proyek',
    ]);
    const baris = cariProyek(pend, '#UJI_Lainnya_TerminalK_2027');
    expect(baris.getCell(2).value).toBe('4-10000');
    expect(baris.getCell(4).value).toBe('Berkontrak (Contracted Work)');
    expect(baris.getCell(6).value).toBe(100000000);
    expect(cariProyek(pend, '#UJI_Lainnya_ProspekPelabuhan_2027').getCell(4).value).toBe('Leads');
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
    cariProyek(pend, '#UJI_Lainnya_TerminalK_2027').getCell(7).value = 150000000; // Feb
    cariProyek(pend, '#UJI_Lainnya_ProspekPelabuhan_2027').getCell(8).value = 30000000; // Mar (Leads)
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
    // nilai proyek (ENT-09) berubah dan proyeksi dibangun ulang; Leads tidak diproyeksikan
    expect((await nilaiProyek('#UJI_Lainnya_TerminalK_2027')).bulan.slice(0, 2)).toEqual([
      '100000000.00',
      '150000000.00',
    ]);
    expect((await nilaiProyek('#UJI_Lainnya_ProspekPelabuhan_2027')).bulan[2]).toBe('30000000.00');
    expect(await proyeksiBulan('contracted', 2)).toBe('150000000');
    expect(await proyeksiBulan('leads', 3)).toBe('0');
    const audit = await l.prisma.logAudit.findMany({
      where: { action: 'anggaran_tahunan.impor_excel' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.summary).toContain('Impor Excel');
    expect(audit[0]!.summary).toContain('6-60101');
    const auditProyek = await l.prisma.logAudit.findMany({
      where: { action: 'proyek.nilai_diubah', summary: { contains: 'impor Excel' } },
    });
    expect(auditProyek).toHaveLength(2);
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
    cariProyek(pend, '#UJI_Lainnya_ProspekPelabuhan_2027').getCell(9).value = 'abc'; // bukan angka
    cariProyek(pend, '#UJI_Lainnya_Warisan_2027').getCell(1).value = 'P-27-99'; // proyek tidak dikenal
    cariBaris(opex, '6-60201').getCell(3).value = 'Leads'; // kategori pada akun non-pendapatan
    const hpp = buku.getWorksheet('HPP Umum')!;
    const salah = hpp.addRow(['6-60101', 'Listrik', '', 'Medan', 5]); // akun opex di lembar HPP
    salah.commit();
    const isi = await keBase64(buku);

    const pra = await impor(amf, isi, false);
    expect(pra.status).toBe(200);
    const pesan = (pra.body.galat as { pesan: string }[]).map((g) => g.pesan).join(' | ');
    expect(pesan).toContain('bukan angka');
    expect(pesan).toContain('P-27-99');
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
    pend
      .addRow([
        '#UJI_Lainnya_ProspekPelabuhan_2027',
        '4-10000',
        'Autogate System Sales',
        'Leads',
        'Prospek',
        1,
      ])
      .commit();
    cariProyek(pend, '#UJI_Lainnya_Warisan_2027').getCell(4).value = 'Kategori Ngawur';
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
    cariProyek(
      buku.getWorksheet('Target Penjualan')!,
      '#UJI_Lainnya_ProspekPelabuhan_2027',
    ).getCell(10).value = 3333;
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

  it('US-90: kode proyek kosong atau kategori berbeda menolak seluruh lembar penjualan', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    const pend = buku.getWorksheet('Target Penjualan')!;
    cariProyek(pend, '#UJI_Lainnya_TerminalK_2027').getCell(7).value = 5; // sah
    cariProyek(pend, '#UJI_Lainnya_ProspekPelabuhan_2027').getCell(4).value =
      'Berkontrak (Contracted Work)'; // beda kategori
    pend.addRow(['', '4-10000', 'Autogate System Sales', 'Leads', 'Tanpa kode', 9]).commit();
    const isi = await keBase64(buku);
    const pra = await impor(amf, isi, false);
    const galat = pra.body.galat as { lembar: string; baris: number; pesan: string }[];
    expect(galat).toHaveLength(2); // semua baris bermasalah dilaporkan sekaligus
    expect(galat.every((g) => g.lembar === 'Target Penjualan' && g.baris > 0)).toBe(true);
    expect(galat.map((g) => g.pesan).join(' | ')).toContain('Kode Proyek kosong');
    expect(galat.map((g) => g.pesan).join(' | ')).toContain('berbeda dari kategori proyek');
    expect((await impor(amf, isi, true)).status).toBe(422);
    expect((await nilaiProyek('#UJI_Lainnya_TerminalK_2027')).bulan[1]).toBe('150000000.00'); // tidak tersimpan sebagian
  });

  it('US-90: lembar penjualan tanpa kolom Kode Proyek (format lama) ditolak', async () => {
    const buku = await buka(await unduh(amf, 'annual/2027/lines/export'));
    const pend = buku.getWorksheet('Target Penjualan')!;
    pend.spliceColumns(1, 1); // buang kolom Kode Proyek; kolom pertama kini "Kode Akun"
    const pra = await impor(amf, await keBase64(buku), false);
    const pesan = (pra.body.galat as { pesan: string }[]).map((g) => g.pesan).join(' | ');
    expect(pesan).toContain('kolom "Kode Proyek"');
    expect((await impor(amf, await keBase64(buku), true)).status).toBe(422);
  });

  it('US-90: Target Penjualan tidak ada di berkas dan ekspor lalu impor tidak mengubah angka', async () => {
    const sebelum = await l.prisma.anggaranTahunan.findFirstOrThrow({ where: { version: 1 } });
    const isi = (await unduh(amf, 'annual/2027/lines/export')).toString('base64');
    const teks = Buffer.from(isi, 'base64').toString('latin1');
    expect(teks).not.toContain('Target Penjualan 2027');
    const res = await impor(amf, isi, true);
    expect(res.body.totalSelBerubah).toBe(0);
    const sesudah = await l.prisma.anggaranTahunan.findFirstOrThrow({ where: { version: 1 } });
    expect(sesudah.salesTarget).toEqual(sebelum.salesTarget);
    const lagi = await buka(await unduh(amf, 'annual/2027/lines/export'));
    expect(
      cariProyek(lagi.getWorksheet('Target Penjualan')!, '#UJI_Lainnya_TerminalK_2027').getCell(7)
        .value,
    ).toBe(150000000);
  });

  it('ditolak bagi yang tanpa hak isi, dan bila dokumen sudah ditutup', async () => {
    const isi = (await unduh(amf, 'annual/2027/lines/export')).toString('base64');
    expect((await impor(ama, isi, false)).status).toBe(403);
    const tutup = (await impor(amf, isi, false, 2026)).status;
    expect(tutup).toBe(409);
  });
});
