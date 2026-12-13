/**
 * US-44 — pengisian per minggu, baris manual, penanda di luar anggaran
 * (API-24, FR-19, FR-20, FR-21, RUL-17, RUL-18, BR-13, K-11).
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
let gaji: string;
let dokId: string;
const JT = 1_000_000;
const juta = (v: string) => Number(v) / JT;

interface Baris {
  id: string;
  label: string;
  minggu: string[];
  total: string;
  dariKasTahunan: string | null;
  selisih: string | null;
  diLuarAnggaran: boolean;
  dapatDihapus: boolean;
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: String(1000 * JT) },
  });
  const dok = await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t.id, month: 1 } });
  dokId = dok.id;
  const b = await l.prisma.barisKasBulanan.create({
    data: {
      dokumenId: dok.id,
      kind: 'pengeluaran',
      source: 'anggaran',
      label: 'Gaji karyawan',
      derivedTotal: String(100 * JT),
    },
  });
  gaji = b.id;
  await l.prisma.nilaiKasBulanan.create({
    data: { barisId: b.id, week: 4, amount: String(100 * JT) },
  });
  amf = await masukSebagai(l, 'amf');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

const patch = (kuki: string[], perubahan: unknown) =>
  minta(l, kuki).patch('cash/2027/1/lines', { perubahan });
const baris = (body: { pengeluaran: Baris[]; penerimaan: Baris[] }, id: string) =>
  [...body.pengeluaran, ...body.penerimaan].find((x) => x.id === id)!;

describe('US-44 pengisian per minggu', () => {
  it('peran selain AMF ditolak 403', async () => {
    for (const peran of ['gaf', 'ama', 'staff_mdn', 'admin']) {
      const u = await masukSebagai(l, peran);
      const res = await patch(u.kuki, [{ lineId: gaji, week: 1, amount: '1' }]);
      expect(res.status, peran).toBe(403);
    }
  });

  it('total bulan = jumlah empat minggu; saldo mingguan ikut berubah', async () => {
    const res = await patch(amf.kuki, [
      { lineId: gaji, week: 2, amount: String(20 * JT) },
      { lineId: gaji, week: 4, amount: String(70 * JT) },
    ]);
    expect(res.status).toBe(200);
    const g = baris(res.body, gaji);
    expect(g.minggu.map(juta)).toEqual([0, 20, 0, 70]);
    expect(juta(g.total)).toBe(90);
    expect(juta(g.selisih!)).toBe(-10);
    expect(g.diLuarAnggaran).toBe(false);
    expect(juta(res.body.totalPengeluaran)).toBe(90);
    expect(res.body.minggu.map((m: { akhir: string }) => juta(m.akhir))).toEqual([
      1000, 980, 980, 910,
    ]);
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.nilai_diubah', entityId: dokId },
    });
    expect(log.summary).toContain('Anggaran Kas Januari 2027');
  });

  it('RUL-18: melebihi nilai turunan ditandai di luar anggaran tanpa memblokir', async () => {
    const res = await patch(amf.kuki, [{ lineId: gaji, week: 1, amount: String(30 * JT) }]);
    expect(res.status).toBe(200);
    const g = baris(res.body, gaji);
    expect(juta(g.total)).toBe(120);
    expect(g.diLuarAnggaran).toBe(true);
    // kembali ≤ turunan → penanda dicabut
    const lagi = await patch(amf.kuki, [{ lineId: gaji, week: 1, amount: '0' }]);
    expect(baris(lagi.body, gaji).diLuarAnggaran).toBe(false);
  });

  it('nilai yang sama tidak menulis audit; validasi 400 untuk minggu dan nilai tak sah', async () => {
    const sebelum = await l.prisma.logAudit.count({
      where: { action: 'anggaran_kas.nilai_diubah', entityId: dokId },
    });
    const sama = await patch(amf.kuki, [{ lineId: gaji, week: 2, amount: String(20 * JT) }]);
    expect(sama.status).toBe(200);
    expect(
      await l.prisma.logAudit.count({
        where: { action: 'anggaran_kas.nilai_diubah', entityId: dokId },
      }),
    ).toBe(sebelum);
    expect((await patch(amf.kuki, [{ lineId: gaji, week: 5, amount: '1' }])).status).toBe(400);
    expect((await patch(amf.kuki, [{ lineId: gaji, week: 1, amount: '-1' }])).status).toBe(400);
    expect((await patch(amf.kuki, [])).status).toBe(400);
  });

  it('baris dari dokumen lain atau yang tidak ada 404 ERR-04', async () => {
    const res = await patch(amf.kuki, [
      { lineId: '00000000-0000-4000-8000-000000000000', week: 1, amount: '1' },
    ]);
    expect(res.status).toBe(404);
    expect(res.body.kode).toBe('ERR-04');
  });
});

describe('US-44 baris manual', () => {
  let manual: string;

  it('menambah baris manual: di luar anggaran, terjumlah terpisah (RUL-17, FR-21)', async () => {
    const res = await minta(l, amf.kuki).post('cash/2027/1/lines', {
      jenis: 'pengeluaran',
      label: 'Setoran PPN masa lalu',
      keterangan: 'estimasi',
      minggu: ['0', '0', String(210 * JT), '0'],
    });
    expect(res.status).toBe(201);
    const b = (res.body.pengeluaran as Baris[]).find((x) => x.label === 'Setoran PPN masa lalu')!;
    manual = b.id;
    expect(b.diLuarAnggaran).toBe(true);
    expect(b.dapatDihapus).toBe(true);
    expect(b.dariKasTahunan).toBeNull();
    expect(juta(b.total)).toBe(210);
    expect(juta(res.body.totalDiLuarAnggaran)).toBe(210);
    expect(juta(res.body.totalPengeluaran)).toBe(300);
  });

  it('validasi: uraian wajib, jenis harus sah, minggu harus empat nilai', async () => {
    const k = amf.kuki;
    expect(
      (await minta(l, k).post('cash/2027/1/lines', { jenis: 'penerimaan', label: ' ' })).status,
    ).toBe(400);
    expect(
      (await minta(l, k).post('cash/2027/1/lines', { jenis: 'lain', label: 'x' })).status,
    ).toBe(400);
    expect(
      (
        await minta(l, k).post('cash/2027/1/lines', {
          jenis: 'penerimaan',
          label: 'x',
          minggu: ['1'],
        })
      ).status,
    ).toBe(400);
  });

  it('baris manual dapat diisi per minggu lalu dihapus; baris turunan tidak dapat dihapus', async () => {
    const isi = await patch(amf.kuki, [{ lineId: manual, week: 4, amount: String(5 * JT) }]);
    expect(juta(baris(isi.body, manual).total)).toBe(215);

    const tolak = await minta(l, amf.kuki).delete(`cash/2027/1/lines/${gaji}`);
    expect(tolak.status).toBe(400);
    expect(tolak.body.kode).toBe('ERR-01');

    const hapus = await minta(l, amf.kuki).delete(`cash/2027/1/lines/${manual}`);
    expect(hapus.status).toBe(200);
    expect(hapus.body.pengeluaran.find((x: Baris) => x.id === manual)).toBeUndefined();
    expect(juta(hapus.body.totalDiLuarAnggaran)).toBe(0);
    expect((await minta(l, amf.kuki).delete(`cash/2027/1/lines/${manual}`)).status).toBe(404);
  });

  it('dokumen diajukan atau ditutup menolak penyuntingan 409 ERR-03', async () => {
    await l.prisma.anggaranKasBulanan.update({
      where: { id: dokId },
      data: { status: 'diajukan' },
    });
    for (const status of ['diajukan', 'ditutup'] as const) {
      await l.prisma.anggaranKasBulanan.update({ where: { id: dokId }, data: { status } });
      const a = await patch(amf.kuki, [{ lineId: gaji, week: 1, amount: '1' }]);
      expect(a.status, status).toBe(409);
      expect(a.body.kode).toBe('ERR-03');
      const b = await minta(l, amf.kuki).post('cash/2027/1/lines', {
        jenis: 'penerimaan',
        label: 'x',
      });
      expect(b.status, status).toBe(409);
      const c = await minta(l, amf.kuki).delete(`cash/2027/1/lines/${gaji}`);
      expect(c.status, status).toBe(409);
    }
    await l.prisma.anggaranKasBulanan.update({ where: { id: dokId }, data: { status: 'draf' } });
  });
});
