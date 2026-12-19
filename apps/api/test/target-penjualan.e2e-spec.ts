/**
 * US-85 — Target Penjualan satu nilai per tahun, diisi Direktur (Sprint 14, keputusan 1–5, 9;
 * K-53). Hak, penguncian, Log Audit, dan target kosong.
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
let dokId: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dokId = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-85 Target Penjualan', () => {
  it('target kosong sampai Direktur mengisi; hak isiTarget hanya Direktur', async () => {
    const dir = await masukSebagai(l, 'dir');
    const amf = await masukSebagai(l, 'amf');
    const a = await minta(l, dir.kuki).get('annual/2027');
    expect(a.body.targetPenjualan).toBeNull();
    expect(a.body.hak.isiTarget).toBe(true);
    const b = await minta(l, amf.kuki).get('annual/2027');
    expect(b.body.hak.isiTarget).toBe(false);
  });

  it('peran selain Direktur ditolak (ERR-02)', async () => {
    for (const peran of ['amf', 'gaf', 'ama']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).put('annual/2027/sales-target', { nilai: '1000' });
      expect(res.status).toBe(403);
      expect(res.body.kode).toBe('ERR-02');
    }
  });

  it('Direktur mengisi dan mengubah; nilai tidak sah ditolak; tercatat di Log Audit', async () => {
    const dir = await masukSebagai(l, 'dir');
    const api = minta(l, dir.kuki);
    expect((await api.put('annual/2027/sales-target', { nilai: '-5' })).status).toBe(400);
    expect((await api.put('annual/2027/sales-target', { nilai: 'abc' })).status).toBe(400);
    const satu = await api.put('annual/2027/sales-target', { nilai: '50000000000' });
    expect(satu.status).toBe(200);
    expect(satu.body.targetPenjualan).toBe('50000000000.00');
    const dua = await api.put('annual/2027/sales-target', { nilai: '60000000000' });
    expect(dua.body.targetPenjualan).toBe('60000000000.00');
    const log = await l.prisma.logAudit.findMany({
      where: { action: 'anggaran_tahunan.target_penjualan_diubah' },
      orderBy: { at: 'asc' },
    });
    expect(log).toHaveLength(2);
    expect(log[1]!.summary).toContain('50000000000.00 → 60000000000.00');
    expect(log[0]!.summary).toContain('belum diisi → 50000000000.00');
  });

  it('dapat dikosongkan kembali (null)', async () => {
    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).put('annual/2027/sales-target', { nilai: null });
    expect(res.status).toBe(200);
    expect(res.body.targetPenjualan).toBeNull();
  });

  it('terkunci saat diajukan atau ditutup (ERR-03)', async () => {
    const dir = await masukSebagai(l, 'dir');
    for (const status of ['diajukan', 'ditutup'] as const) {
      await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status } });
      const res = await minta(l, dir.kuki).put('annual/2027/sales-target', { nilai: '1' });
      expect(res.status).toBe(409);
      expect(res.body.kode).toBe('ERR-03');
    }
  });

  it('dokumen berlaku: boleh diubah dan ditandai penyesuaian', async () => {
    const dir = await masukSebagai(l, 'dir');
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'berlaku' } });
    const res = await minta(l, dir.kuki).put('annual/2027/sales-target', { nilai: '7' });
    expect(res.status).toBe(200);
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.target_penjualan_diubah' },
      orderBy: { at: 'desc' },
    });
    expect(log.summary).toContain('penyesuaian setelah Berlaku');
  });
});
