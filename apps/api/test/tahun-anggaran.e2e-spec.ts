/**
 * US-13 — tahun anggaran (API-05, ENT-04, FR-01, SRS-S05, SRS-S06, SRS-S08).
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

beforeAll(async () => {
  l = await siapkanLingkungan();
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-05 tahun anggaran (US-13)', () => {
  it('GAF Manajer membuat tahun baru berstatus penyusunan dan tercatat di audit', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).post('fiscal-years', {
      year: 2027,
      openingCash: '1500000.50',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ year: 2027, status: 'penyusunan', openingCash: '1500000.50' });

    const audit = await l.prisma.logAudit.findMany({ where: { entityId: res.body.id } });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'tahun_anggaran.dibuat', actorRole: 'gaf' });
  });

  it('menolak tahun yang sudah ada dengan ERR-04', async () => {
    const adm = await masukSebagai(l, 'admin');
    const res = await minta(l, adm.kuki).post('fiscal-years', { year: 2027 });
    expect(res.status).toBe(422);
    expect(res.body.kode).toBe('ERR-04');
  });

  it('menolak tahun di luar batas', async () => {
    const adm = await masukSebagai(l, 'admin');
    expect((await minta(l, adm.kuki).post('fiscal-years', { year: 1999 })).status).toBe(400);
  });

  it('Direktur membuat tahun lewat Super User (K-31)', async () => {
    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).post('fiscal-years', { year: 2028 });
    expect(res.status).toBe(201);
    expect(res.body.openingCash).toBe('0.00');
  });

  it('peran lain tidak dapat membuat tahun (ERR-02)', async () => {
    for (const peran of ['amf', 'ama', 'staff_mdn']) {
      const p = await masukSebagai(l, peran, peran === 'staff_mdn' ? 'medan' : 'all');
      const res = await minta(l, p.kuki).post('fiscal-years', { year: 2030 });
      expect(res.status, peran).toBe(403);
      expect(res.body.kode).toBe('ERR-02');
    }
  });

  it('seluruh peran dapat melihat daftar dengan satu tahun aktif', async () => {
    const staf = await masukSebagai(l, 'staff_jkt', 'jakarta');
    const res = await minta(l, staf.kuki).get('fiscal-years');
    expect(res.status).toBe(200);
    expect(res.body.aktif).toBe(2028);
    expect(res.body.daftar.map((t: { year: number }) => t.year)).toEqual([2028, 2027]);
    expect(res.body.daftar.filter((t: { aktif: boolean }) => t.aktif)).toHaveLength(1);
  });

  it('Asisten Manajer Finance mengubah saldo kas awal; tercatat sebelum dan sesudahnya', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('fiscal-years/2027', { openingCash: '2000000' });
    expect(res.status).toBe(200);
    expect(res.body.openingCash).toBe('2000000.00');

    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: res.body.id, action: 'tahun_anggaran.saldo_awal_diubah' },
    });
    expect(audit.before).toEqual({ openingCash: '1500000.50' });
    expect(audit.after).toEqual({ openingCash: '2000000.00' });
  });

  it('Staff Finance tidak dapat mengubah saldo kas awal (ERR-02)', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    expect(
      (await minta(l, staf.kuki).patch('fiscal-years/2027', { openingCash: '1' })).status,
    ).toBe(403);
  });

  it('tahun yang sudah ditutup menolak perubahan, Super User pun (ERR-03, SRS-S08)', async () => {
    await l.prisma.tahunAnggaran.update({ where: { year: 2028 }, data: { status: 'ditutup' } });
    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).patch('fiscal-years/2028', { openingCash: '5' });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');

    // Tahun aktif pindah ke tahun terbaru yang belum ditutup.
    expect((await minta(l, dir.kuki).get('fiscal-years')).body.aktif).toBe(2027);
  });

  it('tahun yang tidak ada dijawab 404', async () => {
    const amf = await masukSebagai(l, 'amf');
    expect((await minta(l, amf.kuki).patch('fiscal-years/2099', { openingCash: '1' })).status).toBe(
      404,
    );
  });
});
