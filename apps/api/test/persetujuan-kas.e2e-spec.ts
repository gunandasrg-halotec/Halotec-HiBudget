/**
 * US-30 — persetujuan paralel anggaran kas (API-25, ENT-20, ENT-23, FR-25, FR-26, FR-27,
 * FR-28, K-12): GAF Manajer ‖ Direktur dalam urutan apa pun; disetujui hanya bila keduanya
 * menyetujui. Dokumen kas disemai langsung lewat Prisma (pembentukannya US-42).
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
let jan: string;
let feb: string;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Sesi;
let gaf: Sesi;
let dir: Sesi;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  jan = (await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t.id, month: 1 } })).id;
  feb = (await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t.id, month: 2 } })).id;
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

const notifikasi = (docId: string, event: string) =>
  l.prisma.notifikasi.findMany({ where: { docId, event: event as never, channel: 'email' } });

describe('US-30 persetujuan paralel anggaran kas', () => {
  it('peran tanpa hak ditolak 403', async () => {
    for (const peran of ['staff_mdn', 'admin', 'ama', 'gaf']) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('cash/2027/1/submit');
      expect(res.status, `${peran} submit`).toBe(403);
    }
    for (const peran of ['staff_mdn', 'admin', 'ama', 'amf']) {
      const u = await masukSebagai(l, peran);
      const setuju = await minta(l, u.kuki).post('cash/2027/1/approve');
      expect(setuju.status, `${peran} approve`).toBe(403);
      const tolak = await minta(l, u.kuki).post('cash/2027/1/reject', { alasan: 'x' });
      expect(tolak.status, `${peran} reject`).toBe(403);
    }
  });

  it('bulan di luar 1–12 ditolak 400; dokumen yang tidak ada 404', async () => {
    const r13 = await minta(l, amf.kuki).post('cash/2027/13/submit');
    expect(r13.status).toBe(400);
    expect((await minta(l, amf.kuki).get('cash/2027/0')).status).toBe(400);
    const r404 = await minta(l, amf.kuki).post('cash/2027/3/submit');
    expect(r404.status).toBe(404);
    expect(r404.body.kode).toBe('ERR-04');
    expect((await minta(l, amf.kuki).get('cash/2031/1')).status).toBe(404);
  });

  it('dokumen draf belum dapat disetujui (409)', async () => {
    const res = await minta(l, gaf.kuki).post('cash/2027/1/approve');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('AMF mengajukan: diajukan, audit, notifikasi ke GAF Manajer dan Direktur', async () => {
    const res = await minta(l, amf.kuki).post('cash/2027/1/submit');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('diajukan');
    expect(res.body.statusTampil).toBe('Diajukan');
    expect(res.body.diajukan).not.toBeNull();
    expect(res.body.persetujuan).toEqual({ gaf: null, dir: null });
    expect(res.body.hak).toEqual({
      ajukan: false,
      setujui: false,
      tutup: false,
      bukaKembali: false,
    });

    const dok = await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: jan } });
    expect(dok.submittedBy).toBe(amf.id);

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.ajukan', entityId: jan },
    });
    expect(log.actorRole).toBe('amf');
    expect(log.summary).toContain('Anggaran Kas Januari 2027');

    const notif = await notifikasi(jan, 'diajukan');
    expect(notif.map((n) => n.penggunaId).sort()).toEqual([gaf.id, dir.id].sort());
    expect(notif.every((n) => n.docType === 'monthly_cash')).toBe(true);
    expect(notif[0]?.link).toContain('setuju');

    const lagi = await minta(l, amf.kuki).post('cash/2027/1/submit');
    expect(lagi.status).toBe(409);
  });

  it('GAF Manajer menyetujui lebih dulu: tetap diajukan; kursi yang sama dua kali 409', async () => {
    const lihat = await minta(l, gaf.kuki).get('cash/2027/1');
    expect(lihat.body.hak.setujui).toBe(true);

    const res = await minta(l, gaf.kuki).post('cash/2027/1/approve');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('diajukan');
    expect(res.body.persetujuan.gaf).not.toBeNull();
    expect(res.body.persetujuan.dir).toBeNull();
    expect(res.body.hak.setujui).toBe(false);

    const lagi = await minta(l, gaf.kuki).post('cash/2027/1/approve');
    expect(lagi.status).toBe(409);
    expect(lagi.body.kode).toBe('ERR-03');
    // Setelah memutuskan, GAF Manajer juga tidak dapat menolak (mockup: tombol hilang).
    const tolak = await minta(l, gaf.kuki).post('cash/2027/1/reject', {
      alasan: 'berubah pikiran',
    });
    expect(tolak.status).toBe(409);

    // Belum ada notifikasi keputusan selama satu kursi masih kosong.
    expect(await notifikasi(jan, 'disetujui')).toHaveLength(0);
  });

  it('Direktur menyetujui kemudian: disetujui, penyusun diberi tahu (K-12)', async () => {
    const res = await minta(l, dir.kuki).post('cash/2027/1/approve');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('disetujui');
    expect(res.body.statusTampil).toBe('Disetujui');
    expect(res.body.persetujuan.dir).not.toBeNull();

    const dok = await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: jan } });
    expect(dok.approvedGafBy).toBe(gaf.id);
    expect(dok.approvedDirBy).toBe(dir.id);

    const keputusan = await l.prisma.persetujuan.findMany({
      where: { docType: 'monthly_cash', docId: jan },
      orderBy: { decidedAt: 'asc' },
    });
    expect(keputusan.map((k) => [k.roleCode, k.decision, k.decidedBy])).toEqual([
      ['gaf', 'setuju', gaf.id],
      ['dir', 'setuju', dir.id],
    ]);

    const log = await l.prisma.logAudit.findMany({
      where: { action: 'anggaran_kas.setujui', entityId: jan },
      orderBy: { at: 'asc' },
    });
    expect(log).toHaveLength(2);
    expect(log[0]?.summary).toContain('Menyetujui Anggaran Kas Januari 2027');
    expect(log[1]?.actorRole).toBe('dir');

    const notif = await notifikasi(jan, 'disetujui');
    expect(notif.map((n) => n.penggunaId)).toEqual([amf.id]);

    const lagi = await minta(l, gaf.kuki).post('cash/2027/1/approve');
    expect(lagi.status).toBe(409);
  });

  it('urutan sebaliknya (Direktur lalu GAF Manajer) juga berakhir disetujui', async () => {
    expect((await minta(l, amf.kuki).post('cash/2027/2/submit')).status).toBe(200);
    const d = await minta(l, dir.kuki).post('cash/2027/2/approve');
    expect(d.body.status).toBe('diajukan');
    expect((await minta(l, dir.kuki).post('cash/2027/2/approve')).status).toBe(409);
    const g = await minta(l, gaf.kuki).post('cash/2027/2/approve');
    expect(g.status).toBe(200);
    expect(g.body.status).toBe('disetujui');
  });

  it('penolakan: alasan wajib, kembali ke draf, persetujuan dihapus, catatan tampil', async () => {
    // Kembalikan Februari ke keadaan diajukan dengan satu persetujuan GAF.
    await l.prisma.anggaranKasBulanan.update({
      where: { id: feb },
      data: { status: 'draf', approvedGafAt: null, approvedDirAt: null },
    });
    expect((await minta(l, amf.kuki).post('cash/2027/2/submit')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('cash/2027/2/approve')).status).toBe(200);

    const kosong = await minta(l, dir.kuki).post('cash/2027/2/reject', { alasan: '   ' });
    expect(kosong.status).toBe(400);
    const tanpa = await minta(l, dir.kuki).post('cash/2027/2/reject', {});
    expect(tanpa.status).toBe(400);

    const alasan = 'Saldo akhir minggu 3 negatif; tambahkan kas cadangan.';
    const res = await minta(l, dir.kuki).post('cash/2027/2/reject', { alasan });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('draf');
    expect(res.body.persetujuan).toEqual({ gaf: null, dir: null });
    expect(res.body.catatanTolak).toBe(alasan);
    expect(res.body.diajukan).toBeNull();

    const tolak = await l.prisma.persetujuan.findFirstOrThrow({
      where: { docType: 'monthly_cash', docId: feb, decision: 'tolak' },
    });
    expect(tolak.roleCode).toBe('dir');
    expect(tolak.reason).toBe(alasan);

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.tolak', entityId: feb },
    });
    expect(log.summary).toBe(`Menolak Anggaran Kas Februari 2027: ${alasan}`);

    const notif = await notifikasi(feb, 'ditolak');
    expect(notif.map((n) => n.penggunaId)).toEqual([amf.id]);

    // AMF melihat catatan dan dapat mengajukan ulang.
    const lihat = await minta(l, amf.kuki).get('cash/2027/2');
    expect(lihat.body.catatanTolak).toBe(alasan);
    expect(lihat.body.hak.ajukan).toBe(true);
  });

  it('GAF Manajer dapat menolak lebih dulu; dokumen draf tidak dapat ditolak', async () => {
    expect((await minta(l, amf.kuki).post('cash/2027/2/submit')).status).toBe(200);
    const ulang = await minta(l, amf.kuki).get('cash/2027/2');
    expect(ulang.body.catatanTolak).toBeNull();

    const res = await minta(l, gaf.kuki).post('cash/2027/2/reject', { alasan: 'Perbaiki gaji' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('draf');
    expect(res.body.catatanTolak).toBe('Perbaiki gaji');

    const draf = await minta(l, gaf.kuki).post('cash/2027/2/reject', { alasan: 'lagi' });
    expect(draf.status).toBe(409);
    expect(draf.body.kode).toBe('ERR-03');

    const riwayat = await l.prisma.persetujuan.count({
      where: { docType: 'monthly_cash', docId: feb },
    });
    // Feb: (dir, gaf setuju) + (gaf setuju, dir tolak) + (gaf tolak).
    expect(riwayat).toBe(5);
  });
});
