/** US-17 — item aset CAPEX (API-08, ENT-10, ENT-16, FR-09, K-10, BR-02). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;

beforeAll(async () => {
  l = await siapkanLingkungan();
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

describe('API-08 item aset CAPEX (US-17)', () => {
  let idServer: string;
  let idLaptop: string;

  it('AMF menambah item; nilai masuk bulan perolehan pada dokumen tahunan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('capex-items', {
      year: 2027,
      name: 'Server & storage pusat data',
      category: 'Hardware',
      month: 3,
      amount: '150000000',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      code: 'A-1',
      name: 'Server & storage pusat data',
      category: 'Hardware',
      total: '150000000.00',
    });
    expect(res.body.bulan[2]).toBe('150000000.00');
    expect(res.body.bulan[0]).toBe('0.00');
    idServer = res.body.id;
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: idServer } });
    expect(audit.map((a) => a.action)).toEqual(['capex.item_ditambah']);
  });

  it('kode berikutnya berurutan dan daftar menjumlahkan total CAPEX', async () => {
    const amf = await masukSebagai(l, 'amf');
    const tambah = await minta(l, amf.kuki).post('capex-items', {
      year: 2027,
      name: 'Laptop karyawan (10 unit)',
      category: 'Peralatan kantor',
      month: 2,
      amount: 150000000.5,
    });
    expect(tambah.body.code).toBe('A-2');
    idLaptop = tambah.body.id;

    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).get('capex-items?year=2027');
    expect(res.status).toBe(200);
    expect(res.body.tahun).toBe(2027);
    expect(res.body.dokumen).toMatchObject({ version: 1, status: 'draf' });
    expect(res.body.item.map((i: { code: string }) => i.code)).toEqual(['A-1', 'A-2']);
    expect(res.body.total).toBe('300000000.50');
  });

  it('tanpa tahun memakai tahun aktif', async () => {
    const ama = await masukSebagai(l, 'ama');
    const res = await minta(l, ama.kuki).get('capex-items');
    expect(res.body.tahun).toBe(2027);
  });

  it('kategori aset dan bulan divalidasi', async () => {
    const amf = await masukSebagai(l, 'amf');
    const kategori = await minta(l, amf.kuki).post('capex-items', {
      year: 2027,
      name: 'Tanah gudang',
      category: 'Tanah',
      month: 1,
      amount: '1',
    });
    expect(kategori.status).toBe(400);
    const bulan = await minta(l, amf.kuki).post('capex-items', {
      year: 2027,
      name: 'Genset',
      category: 'Peralatan teknis',
      month: 13,
      amount: '1',
    });
    expect(bulan.status).toBe(400);
    const negatif = await minta(l, amf.kuki).post('capex-items', {
      year: 2027,
      name: 'Genset',
      category: 'Peralatan teknis',
      month: 1,
      amount: '-5',
    });
    expect(negatif.status).toBe(400);
  });

  it('peran lain tidak boleh menambah (ERR-02)', async () => {
    for (const peran of ['gaf', 'ama', 'staff_mdn', 'admin'] as const) {
      const s = await masukSebagai(l, peran, peran === 'staff_mdn' ? 'medan' : 'all');
      const res = await minta(l, s.kuki).post('capex-items', {
        year: 2027,
        name: 'Tidak boleh',
        category: 'Hardware',
        month: 1,
        amount: '1',
      });
      expect(res.status, peran).toBe(403);
    }
  });

  it('Direktur menambah lewat Super User', async () => {
    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).post('capex-items', {
      year: 2027,
      name: 'Kendaraan operasional',
      category: 'Kendaraan',
      month: 6,
      amount: '450000000',
    });
    expect(res.status).toBe(201);
    expect(res.body.code).toBe('A-3');
  });

  it('dokumen yang ditutup tidak dapat ditambah item (ERR-03)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('capex-items', {
      year: 2026,
      name: 'Terlambat',
      category: 'Hardware',
      month: 1,
      amount: '1',
    });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('mengubah nama dan kategori tercatat di audit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`capex-items/${idLaptop}`, {
      name: 'Laptop karyawan (12 unit)',
      category: 'Hardware',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Laptop karyawan (12 unit)', category: 'Hardware' });
    expect(res.body.total).toBe('150000000.50');
    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: idLaptop, action: 'capex.item_diubah' },
    });
    expect(audit?.before).toMatchObject({ name: 'Laptop karyawan (10 unit)' });
  });

  it('menghapus item beserta nilainya', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).delete(`capex-items/${idServer}?year=2027`);
    expect(res.status).toBe(204);
    expect(await l.prisma.barisCapex.count({ where: { capexItemId: idServer } })).toBe(0);
    const daftar = await minta(l, amf.kuki).get('capex-items?year=2027');
    expect(daftar.body.item.map((i: { code: string }) => i.code)).toEqual(['A-2', 'A-3']);
    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: idServer, action: 'capex.item_dihapus' },
    });
    expect(audit?.before).toMatchObject({ total: '150000000.00' });
  });

  it('item yang dianggarkan pada dokumen lain tidak dapat dihapus', async () => {
    const t26 = await l.prisma.anggaranTahunan.findFirstOrThrow({
      where: { tahun: { year: 2026 } },
    });
    await l.prisma.barisCapex.create({
      data: { annualBudgetId: t26.id, capexItemId: idLaptop, month: 1, amount: '10' },
    });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).delete(`capex-items/${idLaptop}?year=2027`);
    expect(res.status).toBe(409);
    expect(res.body.pesan).toContain('2026');
  });

  it('US-22: AMF mengubah nilai CAPEX per bulan; diaudit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/capex', {
      perubahan: [
        { capexItemId: idLaptop, month: 2, amount: '100000000' },
        { capexItemId: idLaptop, month: 9, amount: '50000000' },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.diubah).toBe(2);
    const daftar = await minta(l, amf.kuki).get('capex-items?year=2027');
    const laptop = daftar.body.item.find((i: { id: string }) => i.id === idLaptop);
    expect(laptop.bulan[1]).toBe('100000000.00');
    expect(laptop.bulan[8]).toBe('50000000.00');
    expect(laptop.total).toBe('150000000.00');
    const audit = await l.prisma.logAudit.findFirst({ where: { action: 'capex.nilai_diubah' } });
    expect(audit?.summary).toContain('2 sel');
  });

  it('US-22: nilai nol pada sel kosong tidak dihitung perubahan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/capex', {
      perubahan: [{ capexItemId: idLaptop, month: 12, amount: '0' }],
    });
    expect(res.body.diubah).toBe(0);
  });

  it('US-22: hanya penyusun utama; dokumen ditutup menolak; item tak dikenal 404', async () => {
    for (const [peran, cakupan] of [
      ['gaf', 'all'],
      ['staff_mdn', 'medan'],
    ] as const) {
      const s = await masukSebagai(l, peran, cakupan);
      const res = await minta(l, s.kuki).patch('annual/2027/capex', {
        perubahan: [{ capexItemId: idLaptop, month: 1, amount: '1' }],
      });
      expect(res.status, peran).toBe(403);
    }
    const amf = await masukSebagai(l, 'amf');
    const tutup = await minta(l, amf.kuki).patch('annual/2026/capex', {
      perubahan: [{ capexItemId: idLaptop, month: 1, amount: '1' }],
    });
    expect(tutup.status).toBe(409);
    const hilang = await minta(l, amf.kuki).patch('annual/2027/capex', {
      perubahan: [{ capexItemId: '00000000-0000-4000-8000-000000000000', month: 1, amount: '1' }],
    });
    expect(hilang.status).toBe(404);
    const negatif = await minta(l, amf.kuki).patch('annual/2027/capex', {
      perubahan: [{ capexItemId: idLaptop, month: 1, amount: '-1' }],
    });
    expect(negatif.status).toBe(400);
  });
});
