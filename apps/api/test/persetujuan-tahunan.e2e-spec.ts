/**
 * US-29 — persetujuan berjenjang anggaran tahunan (API-17 `approve`/`reject`, FR-24, FR-26,
 * FR-27, FR-28, BR-02, BR-07, SRS-S08, ENT-23).
 *
 * Direktur tidak dapat memutuskan selama dokumen menunggu GAF Manajer; penolakan di tahap
 * mana pun mengembalikan dokumen ke draf dengan alasan wajib.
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
let listrik: string;
const dok: Record<number, string> = {};
const tahun: Record<number, string> = {};

type Pengguna = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Pengguna;
let gaf: Pengguna;
let dir: Pengguna;

async function buatTahun(year: number): Promise<void> {
  const t = await l.prisma.tahunAnggaran.create({ data: { year, status: 'penyusunan' } });
  tahun[year] = t.id;
  dok[year] = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  await minta(l, amf.kuki).post(`annual/${year}/lines/add-account`, { accountId: listrik });
}

function notifikasi(docId: string, event: string, penggunaId: string) {
  return l.prisma.notifikasi.findMany({
    where: { docId, event: event as never, channel: 'email', penggunaId },
  });
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  listrik = (
    await l.prisma.akun.create({
      data: { code: '6-60101', name: 'Listrik Kantor', type: 'opex' as never },
    })
  ).id;
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');
  await buatTahun(2027);
  await buatTahun(2028);
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-29 alur setuju GAF Manajer → Direktur', () => {
  it('dokumen draf belum dapat diputuskan (409 ERR-03)', async () => {
    const res = await minta(l, gaf.kuki).post('annual/2027/approve');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('selama menunggu GAF Manajer, Direktur ditolak 403 dan tidak melihat hak setujui', async () => {
    expect((await minta(l, amf.kuki).post('annual/2027/submit')).status).toBe(200);

    const setuju = await minta(l, dir.kuki).post('annual/2027/approve');
    expect(setuju.status).toBe(403);
    expect(setuju.body.kode).toBe('ERR-02');
    expect(setuju.body.pesan).toContain('GAF Manajer (tahap 1)');
    const tolak = await minta(l, dir.kuki).post('annual/2027/reject', { alasan: 'Tidak setuju.' });
    expect(tolak.status).toBe(403);

    expect((await minta(l, gaf.kuki).get('annual/2027')).body.hak.setujui).toBe(true);
    expect((await minta(l, dir.kuki).get('annual/2027')).body.hak.setujui).toBe(false);

    const sisa = await l.prisma.persetujuan.count({ where: { docId: dok[2027] } });
    expect(sisa).toBe(0);
  });

  it('peran tanpa kemampuan menyetujui ditolak 403', async () => {
    for (const peran of ['amf', 'ama', 'staff_mdn', 'admin']) {
      const u = await masukSebagai(l, peran);
      const a = await minta(l, u.kuki).post('annual/2027/approve');
      expect(a.status, peran).toBe(403);
      expect(a.body.kode, peran).toBe('ERR-02');
      const r = await minta(l, u.kuki).post('annual/2027/reject', { alasan: 'Tidak.' });
      expect(r.status, peran).toBe(403);
    }
  });

  it('alasan penolakan wajib dan dibatasi panjangnya (BR-07, 400)', async () => {
    for (const badan of [{}, { alasan: '' }, { alasan: '   ' }, { alasan: 'x'.repeat(1001) }]) {
      const res = await minta(l, gaf.kuki).post('annual/2027/reject', badan);
      expect(res.status, JSON.stringify(badan).slice(0, 40)).toBe(400);
    }
    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2027] } });
    expect(d.status).toBe('diajukan');
  });

  it('GAF Manajer menyetujui tahap 1: diteruskan ke Direktur', async () => {
    const res = await minta(l, gaf.kuki).post('annual/2027/approve');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('diajukan');
    expect(res.body.statusTampil).toBe('menunggu_dir');
    expect(res.body.persetujuan.gaf).not.toBeNull();
    expect(res.body.persetujuan.dir).toBeNull();
    expect(res.body.hak.setujui).toBe(false);

    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2027] } });
    expect(d.approvedGafBy).toBe(gaf.id);
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: tahun[2027] } });
    expect(t.status).toBe('diajukan');

    const baris = await l.prisma.persetujuan.findMany({ where: { docId: dok[2027] } });
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({
      docType: 'annual',
      roleCode: 'gaf',
      decision: 'setuju',
      reason: null,
      decidedBy: gaf.id,
    });

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.setujui', entityId: dok[2027] },
    });
    expect(log.actorUserId).toBe(gaf.id);
    expect(log.actorRole).toBe('gaf');
    expect(log.summary).toBe(
      'Menyetujui Anggaran Tahunan 2027 versi 1 (tahap 1) — diteruskan ke Direktur',
    );

    // FR-28: Direktur diminta memutuskan tahap 2; penyusun diberi tahu tahap 1 disetujui.
    const keDir = await notifikasi(dok[2027]!, 'diajukan', dir.id);
    expect(keDir).toHaveLength(1);
    expect(keDir[0]?.link).toContain('setuju');
    const kePenyusun = await notifikasi(dok[2027]!, 'disetujui', amf.id);
    expect(kePenyusun).toHaveLength(1);
    expect(kePenyusun[0]?.link).toContain('tahunan');
    expect(await notifikasi(dok[2027]!, 'disetujui', gaf.id)).toHaveLength(0);

    expect((await minta(l, dir.kuki).get('annual/2027')).body.hak.setujui).toBe(true);
  });

  it('GAF Manajer tidak dapat memutuskan tahap 2 (403)', async () => {
    const a = await minta(l, gaf.kuki).post('annual/2027/approve');
    expect(a.status).toBe(403);
    expect(a.body.pesan).toContain('Direktur (tahap 2)');
    const r = await minta(l, gaf.kuki).post('annual/2027/reject', { alasan: 'Ubah.' });
    expect(r.status).toBe(403);
  });

  it('Direktur menyetujui tahap 2: dokumen dan tahun berlaku, pengisian terbuka lagi', async () => {
    const res = await minta(l, dir.kuki).post('annual/2027/approve');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('berlaku');
    expect(res.body.statusTampil).toBe('berlaku');
    expect(res.body.persetujuan.dir).not.toBeNull();
    expect(res.body.catatanTolak).toBeNull();

    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2027] } });
    expect(d.approvedDirBy).toBe(dir.id);
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: tahun[2027] } });
    expect(t.status).toBe('berlaku');
    expect((await minta(l, amf.kuki).get('annual/2027')).body.hak.isi).toBe(true);

    const baris = await l.prisma.persetujuan.findMany({
      where: { docId: dok[2027] },
      orderBy: { decidedAt: 'asc' },
    });
    expect(baris.map((b) => [b.roleCode, b.decision])).toEqual([
      ['gaf', 'setuju'],
      ['dir', 'setuju'],
    ]);

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.setujui', entityId: dok[2027], actorUserId: dir.id },
    });
    expect(log.summary).toBe('Menyetujui Anggaran Tahunan 2027 versi 1 (tahap 2) → Berlaku');

    expect(await notifikasi(dok[2027]!, 'disetujui', amf.id)).toHaveLength(2);
    expect(await notifikasi(dok[2027]!, 'disetujui', gaf.id)).toHaveLength(1);
    expect(await notifikasi(dok[2027]!, 'disetujui', dir.id)).toHaveLength(0);
  });

  it('dokumen berlaku tidak dapat diputuskan lagi (409)', async () => {
    const res = await minta(l, dir.kuki).post('annual/2027/approve');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('tahun yang tidak ada menghasilkan 404', async () => {
    const res = await minta(l, gaf.kuki).post('annual/2031/approve');
    expect(res.status).toBe(404);
  });
});

describe('US-29 penolakan (FR-26, BR-07)', () => {
  it('GAF Manajer menolak di tahap 1: kembali ke draf dengan alasan', async () => {
    expect((await minta(l, amf.kuki).post('annual/2028/submit')).status).toBe(200);
    const res = await minta(l, gaf.kuki).post('annual/2028/reject', {
      alasan: '  Biaya listrik terlalu tinggi.  ',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('draf');
    expect(res.body.statusTampil).toBe('draf');
    expect(res.body.catatanTolak).toBe('Biaya listrik terlalu tinggi.');
    expect(res.body.persetujuan).toEqual({ gaf: null, dir: null });

    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: tahun[2028] } });
    expect(t.status).toBe('penyusunan');

    const lihat = await minta(l, amf.kuki).get('annual/2028');
    expect(lihat.body.catatanTolak).toBe('Biaya listrik terlalu tinggi.');
    expect(lihat.body.hak.ajukan).toBe(true);
    expect(lihat.body.hak.isi).toBe(true);

    const baris = await l.prisma.persetujuan.findFirstOrThrow({ where: { docId: dok[2028] } });
    expect(baris).toMatchObject({
      roleCode: 'gaf',
      decision: 'tolak',
      reason: 'Biaya listrik terlalu tinggi.',
      decidedBy: gaf.id,
    });

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.tolak', entityId: dok[2028] },
    });
    expect(log.summary).toBe(
      'Menolak Anggaran Tahunan 2028 versi 1 (tahap 1): Biaya listrik terlalu tinggi.',
    );

    const ditolak = await notifikasi(dok[2028]!, 'ditolak', amf.id);
    expect(ditolak).toHaveLength(1);
    expect(ditolak[0]?.link).toContain('tahunan');
  });

  it('Direktur menolak di tahap 2: kembali ke draf, persetujuan GAF dihapus', async () => {
    const ajukan = await minta(l, amf.kuki).post('annual/2028/submit');
    expect(ajukan.status).toBe(200);
    expect(ajukan.body.catatanTolak).toBeNull();
    expect(ajukan.body.statusTampil).toBe('menunggu_gaf');

    expect((await minta(l, gaf.kuki).post('annual/2028/approve')).status).toBe(200);
    const kosong = await minta(l, dir.kuki).post('annual/2028/reject', { alasan: ' ' });
    expect(kosong.status).toBe(400);

    const res = await minta(l, dir.kuki).post('annual/2028/reject', {
      alasan: 'Pendapatan belum realistis.',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('draf');
    expect(res.body.catatanTolak).toBe('Pendapatan belum realistis.');

    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2028] } });
    expect(d.approvedGafAt).toBeNull();
    expect(d.approvedGafBy).toBeNull();
    expect(d.approvedDirAt).toBeNull();

    const baris = await l.prisma.persetujuan.findMany({
      where: { docId: dok[2028] },
      orderBy: { decidedAt: 'asc' },
    });
    expect(baris.map((b) => [b.roleCode, b.decision, b.reason])).toEqual([
      ['gaf', 'tolak', 'Biaya listrik terlalu tinggi.'],
      ['gaf', 'setuju', null],
      ['dir', 'tolak', 'Pendapatan belum realistis.'],
    ]);

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.tolak', entityId: dok[2028], actorUserId: dir.id },
    });
    expect(log.summary).toBe(
      'Menolak Anggaran Tahunan 2028 versi 1 (tahap 2): Pendapatan belum realistis.',
    );
    expect(await notifikasi(dok[2028]!, 'ditolak', amf.id)).toHaveLength(2);

    // Dokumen draf tidak dapat diputuskan lagi.
    const lagi = await minta(l, dir.kuki).post('annual/2028/reject', { alasan: 'Lagi.' });
    expect(lagi.status).toBe(409);
  });

  it('riwayat persetujuan tidak dapat diubah atau dihapus (ENT-23, FR-26)', async () => {
    await expect(l.prisma.$executeRaw`UPDATE "approval" SET "reason" = 'diubah'`).rejects.toThrow();
    await expect(l.prisma.$executeRaw`DELETE FROM "approval"`).rejects.toThrow();
    expect(await l.prisma.persetujuan.count()).toBe(5);
  });
});
