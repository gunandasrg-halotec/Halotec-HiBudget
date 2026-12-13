/** US-20 — tab Pendapatan dan baris anggaran tahunan (API-12–API-14, FR-06, FR-06a, FR-08). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let autogate: string;
let maintenance: string;
let listrikMedan: string;
let pembelian: string;
let kelompok: string;
let kas: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string, sisa: object = {}) =>
    l.prisma.akun.create({ data: { code, name, type: type as never, ...sisa } }).then((a) => a.id);
  autogate = await buat('4-10000', 'Autogate System Sales', 'revenue');
  maintenance = await buat('4-30000', 'Maintenance Sales', 'revenue');
  listrikMedan = await buat('6-60101', 'Listrik Kantor Medan', 'opex', { location: 'medan' });
  pembelian = await buat('5-12000', 'Hardware', 'cogs', { location: 'bersama' });
  kelompok = await buat('4-00000', 'Pendapatan', 'revenue', { isGroup: true });
  kas = await buat('1-10001', 'Kas', 'asset');
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
  });
  const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'ditutup' } });
  await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t26.id, version: 1, status: 'ditutup' },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-14 menambah baris akun (FR-06a)', () => {
  it('AMF menambah akun pendapatan: empat kategori × 12 bulan bernilai nol', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/lines/add-account', {
      accountId: autogate,
    });
    expect(res.status).toBe(201);
    expect(res.body.map((b: { category: string }) => b.category)).toEqual([
      'carry_over',
      'contracted',
      'committed',
      'leads',
    ]);
    expect(res.body[0].bulan).toHaveLength(12);
    expect(res.body[0].total).toBe('0.00');
    expect(await l.prisma.barisAnggaranTahunan.count({ where: { accountId: autogate } })).toBe(48);
  });

  it('akun yang sudah ada, kelompok, dan akun neraca ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const ulang = await minta(l, amf.kuki).post('annual/2027/lines/add-account', {
      accountId: autogate,
    });
    expect(ulang.status).toBe(409);
    for (const id of [kelompok, kas]) {
      const res = await minta(l, amf.kuki).post('annual/2027/lines/add-account', {
        accountId: id,
      });
      expect(res.status).toBe(422);
      expect(res.body.kode).toBe('ERR-04');
    }
  });

  it('staf tidak dapat menambah baris akun', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).post('annual/2027/lines/add-account', {
      accountId: listrikMedan,
    });
    expect(res.status).toBe(403);
  });

  it('daftar akun menandai akun yang belum dianggarkan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('accounts?section=pendapatan&unbudgeted=true');
    expect(res.body.akun.map((a: { code: string }) => a.code)).toEqual(['4-30000']);
  });
});

describe('API-12/API-13 tab Pendapatan (FR-08)', () => {
  it('AMF mengisi nilai per kategori × bulan; diaudit', async () => {
    const amf = await masukSebagai(l, 'amf');
    await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: maintenance });
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [
        { accountId: autogate, category: 'contracted', month: 1, amount: '550000000' },
        { accountId: autogate, category: 'leads', month: 7, amount: 200000000.5 },
        { accountId: maintenance, category: 'carry_over', month: 1, amount: '141666666.67' },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.diubah).toBe(3);
    const audit = await l.prisma.logAudit.findFirst({
      where: { action: 'anggaran_tahunan.nilai_diubah' },
    });
    expect(audit?.summary).toContain('3 sel');
    expect(audit?.after).toMatchObject({
      sel: expect.arrayContaining([
        { akun: '4-10000', kategori: 'contracted', bulan: 'Januari', nilai: '550000000.00' },
      ]),
    });
  });

  it('nilai yang sama tidak dihitung sebagai perubahan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: autogate, category: 'contracted', month: 1, amount: '550000000' }],
    });
    expect(res.body.diubah).toBe(0);
  });

  it('tab Pendapatan mengembalikan baris per akun × kategori dengan total', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).get('annual/2027/lines?tab=pendapatan');
    expect(res.status).toBe(200);
    expect(res.body.dokumen).toMatchObject({ version: 1, status: 'draf' });
    expect(res.body.baris).toHaveLength(8);
    const kontrak = res.body.baris.find(
      (b: { code: string; category: string }) =>
        b.code === '4-10000' && b.category === 'contracted',
    );
    expect(kontrak.bulan[0]).toBe('550000000.00');
    expect(kontrak.total).toBe('550000000.00');
    expect(kontrak.bolehSunting).toBe(false); // GAF hanya melihat
  });

  it('kategori wajib untuk akun pendapatan dan kosong untuk akun lain (ERR-04)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const tanpa = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: autogate, month: 2, amount: '1' }],
    });
    expect(tanpa.status).toBe(422);
    expect(tanpa.body.kode).toBe('ERR-04');
    const salah = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: pembelian, category: 'leads', month: 2, amount: '1' }],
    });
    expect(salah.status).toBe(422);
  });

  it('bulan di luar 1–12 ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: autogate, category: 'leads', month: 13, amount: '1' }],
    });
    expect(res.status).toBe(400);
  });

  it('staf tidak dapat mengisi pendapatan (ERR-02); semua atau tidak sama sekali', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).patch('annual/2027/lines', {
      perubahan: [
        { accountId: listrikMedan, month: 1, amount: '5000000' },
        { accountId: autogate, category: 'leads', month: 1, amount: '1' },
      ],
    });
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
    expect(await l.prisma.barisAnggaranTahunan.count({ where: { accountId: listrikMedan } })).toBe(
      0,
    );
  });

  it('staf Medan mengisi akun Medan, tidak akun bersama (SRS-S05)', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const boleh = await minta(l, staf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrikMedan, month: 1, amount: '5000000' }],
    });
    expect(boleh.status).toBe(200);
    const tolak = await minta(l, staf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: pembelian, month: 1, amount: '1' }],
    });
    expect(tolak.status).toBe(403);
    const jkt = await masukSebagai(l, 'staff_jkt', 'jakarta');
    const lain = await minta(l, jkt.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrikMedan, month: 2, amount: '1' }],
    });
    expect(lain.status).toBe(403);
  });

  it('GAF dan Admin tidak berperan mengisi (ERR-02)', async () => {
    for (const peran of ['gaf', 'admin', 'ama']) {
      const s = await masukSebagai(l, peran);
      const res = await minta(l, s.kuki).patch('annual/2027/lines', {
        perubahan: [{ accountId: autogate, category: 'leads', month: 1, amount: '1' }],
      });
      expect(res.status, peran).toBe(403);
    }
  });

  it('Direktur sebagai Super User mengisi pendapatan', async () => {
    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: maintenance, category: 'committed', month: 6, amount: '10' }],
    });
    expect(res.status).toBe(200);
  });

  it('dokumen yang ditutup menolak penyuntingan (ERR-03, BR-02)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2026/lines', {
      perubahan: [{ accountId: autogate, category: 'leads', month: 1, amount: '1' }],
    });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('dokumen yang diajukan juga terkunci', async () => {
    await l.prisma.anggaranTahunan.updateMany({
      where: { tahun: { year: 2027 } },
      data: { status: 'diajukan' },
    });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: autogate, category: 'leads', month: 1, amount: '1' }],
    });
    expect(res.status).toBe(409);
    await l.prisma.anggaranTahunan.updateMany({
      where: { tahun: { year: 2027 } },
      data: { status: 'draf' },
    });
  });

  it('tab Beban Operasional: induk akun dan hak sunting menurut cakupan (US-21)', async () => {
    await l.prisma.akun.create({
      data: { code: '6-60000', name: 'Jakarta Office Expenses', type: 'opex', isGroup: true },
    });
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).get('annual/2027/lines?tab=opex');
    expect(res.status).toBe(200);
    expect(res.body.baris).toEqual([
      expect.objectContaining({
        code: '6-60101',
        category: null,
        induk: { code: '6-60000', name: 'Jakarta Office Expenses' },
        bolehSunting: true,
      }),
    ]);
    const jkt = await masukSebagai(l, 'staff_jkt', 'jakarta');
    const lain = await minta(l, jkt.kuki).get('annual/2027/lines?tab=opex');
    expect(lain.body.baris[0].bolehSunting).toBe(false);
  });
});
