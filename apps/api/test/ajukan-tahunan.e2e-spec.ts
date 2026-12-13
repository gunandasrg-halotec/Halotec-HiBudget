/**
 * US-28 — mengajukan anggaran tahunan (API-17 `submit`, FR-24, FR-27, BR-02, FR-28).
 * Dokumen terkunci setelah diajukan dan penyetuju tahap 1 (GAF Manajer) menerima notifikasi.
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
let tahunId: string;
let listrik: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  listrik = (
    await l.prisma.akun.create({
      data: { code: '6-60101', name: 'Listrik Kantor', type: 'opex' as never },
    })
  ).id;
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  tahunId = t.id;
  dokId = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  const amf = await masukSebagai(l, 'amf');
  await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: listrik });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-28 ajukan anggaran tahunan', () => {
  it('peran tanpa hak ajukan ditolak 403', async () => {
    for (const peran of ['gaf', 'staff_mdn', 'admin', 'ama']) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('annual/2027/submit');
      expect(res.status, peran).toBe(403);
    }
  });

  it('AMF mengajukan: status diajukan, tahap GAF, tahun ikut, audit tercatat', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/submit');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('diajukan');
    expect(res.body.statusTampil).toBe('menunggu_gaf');
    expect(res.body.hak.ajukan).toBe(false);
    expect(res.body.hak.isi).toBe(false);
    expect(res.body.diajukan).not.toBeNull();

    const tahun = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: tahunId } });
    expect(tahun.status).toBe('diajukan');

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.ajukan', entityId: dokId },
    });
    expect(log.actorUserId).toBe(amf.id);
    expect(log.actorRole).toBe('amf');
    expect(log.summary).toContain('Anggaran Tahunan 2027 versi 1');

    // FR-28: penyetuju tahap 1 menerima notifikasi; penyusun sendiri tidak.
    const notif = await l.prisma.notifikasi.findMany({
      where: { docId: dokId, event: 'diajukan', channel: 'email' },
    });
    expect(notif.map((n) => n.penggunaId)).toEqual([gaf.id]);
    expect(notif[0]?.status).toBe('terkirim');
    expect(notif[0]?.link).toContain('setuju');

    // GAF Manajer melihat hak menyetujui tahap 1, Direktur belum (SRS-S08).
    const lihatGaf = await minta(l, gaf.kuki).get('annual/2027');
    expect(lihatGaf.body.hak.setujui).toBe(true);
    const dir = await masukSebagai(l, 'dir');
    const lihatDir = await minta(l, dir.kuki).get('annual/2027');
    expect(lihatDir.body.hak.setujui).toBe(false);
  });

  it('dokumen yang diajukan terkunci untuk penyuntingan (BR-02, FR-27)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrik, category: null, month: 1, amount: '1000000' }],
    });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('mengajukan ulang dokumen yang sudah diajukan ditolak 409', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/submit');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('Direktur (Super User) dapat mengajukan dokumen draf (K-31)', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'draf' } });
    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).post('annual/2027/submit');
    expect(res.status).toBe(200);
    expect(res.body.statusTampil).toBe('menunggu_gaf');
  });

  it('tahun yang tidak ada menghasilkan 404', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2031/submit');
    expect(res.status).toBe(404);
  });
});
