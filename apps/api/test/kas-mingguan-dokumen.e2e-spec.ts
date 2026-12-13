/**
 * US-42 — dokumen anggaran kas per bulan, status, dan saldo awal berantai
 * (API-22, ENT-20, FR-15, FR-16, RUL-15, RUL-16, BR-06).
 */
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
let amf: Sesi;
let gaf: Sesi;
let tahunId: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: '850000000' },
  });
  tahunId = t.id;
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-42 dokumen kas bulanan', () => {
  it('bulan yang belum dibuat: GET 404 ERR-04', async () => {
    const res = await minta(l, amf.kuki).get('cash/2027/1');
    expect(res.status).toBe(404);
    expect(res.body.kode).toBe('ERR-04');
  });

  it('hanya Asisten Manajer Finance yang membuat dokumen (403 untuk lainnya)', async () => {
    for (const peran of ['gaf', 'ama', 'staff_mdn', 'admin']) {
      const u = await masukSebagai(l, peran);
      expect((await minta(l, u.kuki).post('cash/2027/1')).status, peran).toBe(403);
    }
  });

  it('bulan di luar 1–12 ditolak 400; tahun tanpa tahun anggaran 404', async () => {
    expect((await minta(l, amf.kuki).post('cash/2027/13')).status).toBe(400);
    expect((await minta(l, amf.kuki).post('cash/2031/1')).status).toBe(404);
  });

  it('membuat Januari: draf, saldo awal = saldo kas awal tahun, audit tercatat', async () => {
    const res = await minta(l, amf.kuki).post('cash/2027/1');
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('draf');
    expect(res.body.saldoAwalBulan).toBe('850000000.00');
    expect(res.body.saldoAkhirBulan).toBe('850000000.00');
    expect(res.body.bolehSunting).toBe(true);
    expect(res.body.minggu).toHaveLength(4);
    expect(res.body.penerimaan).toEqual([]);

    const dok = await l.prisma.anggaranKasBulanan.findFirstOrThrow({
      where: { fiscalYearId: tahunId, month: 1 },
    });
    expect(dok.openingBalance.toFixed(2)).toBe('850000000.00');
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.buat', entityId: dok.id },
    });
    expect(log.summary).toContain('Anggaran Kas Januari 2027');
  });

  it('membuat dokumen yang sama dua kali 409 ERR-03', async () => {
    const res = await minta(l, amf.kuki).post('cash/2027/1');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('GAF Manajer boleh melihat tetapi tidak boleh menyunting', async () => {
    const res = await minta(l, gaf.kuki).get('cash/2027/1');
    expect(res.status).toBe(200);
    expect(res.body.bolehSunting).toBe(false);
  });

  it('RUL-16: saldo awal Februari = saldo akhir minggu 4 Januari', async () => {
    const jan = await l.prisma.anggaranKasBulanan.findFirstOrThrow({
      where: { fiscalYearId: tahunId, month: 1 },
    });
    const baris = await l.prisma.barisKasBulanan.create({
      data: { dokumenId: jan.id, kind: 'penerimaan', source: 'manual', label: 'Uji' },
    });
    await l.prisma.nilaiKasBulanan.createMany({
      data: [
        { barisId: baris.id, week: 1, amount: '100000000' },
        { barisId: baris.id, week: 3, amount: '50000000' },
      ],
    });
    const keluar = await l.prisma.barisKasBulanan.create({
      data: { dokumenId: jan.id, kind: 'pengeluaran', source: 'manual', label: 'Uji keluar' },
    });
    await l.prisma.nilaiKasBulanan.create({
      data: { barisId: keluar.id, week: 4, amount: '200000000' },
    });

    const lihatJan = await minta(l, amf.kuki).get('cash/2027/1');
    expect(lihatJan.body.minggu.map((m: { akhir: string }) => m.akhir)).toEqual([
      '950000000.00',
      '950000000.00',
      '1000000000.00',
      '800000000.00',
    ]);
    expect(lihatJan.body.totalPenerimaan).toBe('150000000.00');
    expect(lihatJan.body.totalPengeluaran).toBe('200000000.00');

    const feb = await minta(l, amf.kuki).post('cash/2027/2');
    expect(feb.status).toBe(201);
    expect(feb.body.saldoAwalBulan).toBe('800000000.00');
    expect(feb.body.minggu[0].awal).toBe('800000000.00');
  });

  it('saldo awal mengikuti perubahan bulan sebelumnya saat dibaca ulang', async () => {
    const jan = await l.prisma.anggaranKasBulanan.findFirstOrThrow({
      where: { fiscalYearId: tahunId, month: 1 },
    });
    await l.prisma.barisKasBulanan.deleteMany({
      where: { dokumenId: jan.id, label: 'Uji keluar' },
    });
    const feb = await minta(l, amf.kuki).get('cash/2027/2');
    expect(feb.body.saldoAwalBulan).toBe('1000000000.00');
  });
});
