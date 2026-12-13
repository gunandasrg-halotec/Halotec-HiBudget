/**
 * US-31 — menutup dokumen anggaran tahunan dan anggaran kas (API-17 `close`, API-25 `close`,
 * FR-14j, FR-23a, FR-23c, FR-28, BR-21, BR-24, K-20, K-21, K-24, ENT-14, ENT-20).
 *
 * GAF Manajer **atau** Direktur menutup (salah satu cukup); catatan penutupan opsional
 * tercatat di log audit. Setelah ditutup seluruh penyuntingan dan transisi lain ditolak
 * (409 ERR-03). Dokumen tahunan digerakkan dari draf sampai berlaku lewat titik akhir.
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
let autogate: string;
let listrik: string;
let sewa: string;
let idProyek: string;
let idItem: string;
const dok: Record<number, string> = {};
const tahun: Record<number, string> = {};
let kasJan: string;
let kasFeb: string;

type Pengguna = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Pengguna;
let gaf: Pengguna;
let dir: Pengguna;

const dua_belas = (v: string) => Array.from({ length: 12 }, () => v);

async function buatTahun(year: number): Promise<void> {
  const t = await l.prisma.tahunAnggaran.create({ data: { year, status: 'penyusunan' } });
  tahun[year] = t.id;
  dok[year] = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  const api = minta(l, amf.kuki);
  expect((await api.post(`annual/${year}/lines/add-account`, { accountId: listrik })).status).toBe(
    201,
  );
}

/** Draf → diajukan → disetujui GAF Manajer → disetujui Direktur → berlaku, lewat titik akhir. */
async function jadikanBerlaku(year: number): Promise<void> {
  expect((await minta(l, amf.kuki).post(`annual/${year}/submit`)).status).toBe(200);
  expect((await minta(l, gaf.kuki).post(`annual/${year}/approve`)).status).toBe(200);
  const akhir = await minta(l, dir.kuki).post(`annual/${year}/approve`);
  expect(akhir.status).toBe(200);
  expect(akhir.body.status).toBe('berlaku');
}

const notifikasi = (docId: string, penggunaId: string) =>
  l.prisma.notifikasi.findMany({
    where: { docId, event: 'ditutup' as never, channel: 'email', penggunaId },
  });

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string) =>
    l.prisma.akun.create({ data: { code, name, type: type as never } }).then((a) => a.id);
  autogate = await buat('4-10000', 'Autogate System Sales', 'revenue');
  listrik = await buat('6-60101', 'Listrik Kantor', 'opex');
  sewa = await buat('6-60200', 'Sewa Kantor', 'opex');
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');

  await buatTahun(2027);
  await buatTahun(2028);
  const api = minta(l, amf.kuki);
  await api.post('annual/2027/lines/add-account', { accountId: autogate });
  idProyek = (
    await api.post('projects', {
      year: 2027,
      name: 'Autogate Terminal K',
      category: 'leads',
      revenueAccountId: autogate,
    })
  ).body.id;
  idItem = (
    await api.post('capex-items', {
      year: 2027,
      name: 'Server',
      category: 'Hardware',
      month: 3,
      amount: '150000000',
    })
  ).body.id;

  const t2029 = await l.prisma.tahunAnggaran.create({ data: { year: 2029, status: 'penyusunan' } });
  kasJan = (
    await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t2029.id, month: 1 } })
  ).id;
  kasFeb = (
    await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t2029.id, month: 2 } })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-31 tutup anggaran tahunan (API-17)', () => {
  it('dokumen yang belum berlaku tidak dapat ditutup (409 ERR-03)', async () => {
    const draf = await minta(l, gaf.kuki).post('annual/2027/close', {});
    expect(draf.status).toBe(409);
    expect(draf.body.kode).toBe('ERR-03');

    expect((await minta(l, amf.kuki).post('annual/2027/submit')).status).toBe(200);
    const diajukan = await minta(l, dir.kuki).post('annual/2027/close', {});
    expect(diajukan.status).toBe(409);
    expect((await minta(l, gaf.kuki).get('annual/2027')).body.hak.tutup).toBe(false);

    expect((await minta(l, gaf.kuki).post('annual/2027/approve')).status).toBe(200);
    const akhir = await minta(l, dir.kuki).post('annual/2027/approve');
    expect(akhir.body.status).toBe('berlaku');
  });

  it('peran tanpa kemampuan tutup_dokumen ditolak 403', async () => {
    for (const peran of ['amf', 'ama', 'staff_mdn', 'admin']) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('annual/2027/close', { catatan: 'x' });
      expect(res.status, peran).toBe(403);
      expect(res.body.kode, peran).toBe('ERR-02');
      expect((await minta(l, u.kuki).get('annual/2027')).body.hak.tutup, peran).toBe(false);
    }
    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2027] } });
    expect(d.status).toBe('berlaku');
  });

  it('catatan penutupan dibatasi panjangnya (400)', async () => {
    const res = await minta(l, gaf.kuki).post('annual/2027/close', { catatan: 'x'.repeat(501) });
    expect(res.status).toBe(400);
  });

  it('GAF Manajer menutup dengan catatan: ditutup, tahun ditutup, audit, notifikasi', async () => {
    expect((await minta(l, gaf.kuki).get('annual/2027')).body.hak.tutup).toBe(true);
    expect((await minta(l, dir.kuki).get('annual/2027')).body.hak.tutup).toBe(true);

    const res = await minta(l, gaf.kuki).post('annual/2027/close', {
      catatan: '  Tutup buku Desember selesai  ',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ditutup');
    expect(res.body.statusTampil).toBe('ditutup');
    expect(res.body.ditutup).not.toBeNull();
    expect(res.body.hak).toEqual({
      isi: false,
      ajukan: false,
      setujui: false,
      tutup: false,
      bukaKembali: false,
    });
    const lihatDir = await minta(l, dir.kuki).get('annual/2027');
    expect(lihatDir.body.hak.bukaKembali).toBe(true);

    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2027] } });
    expect(d.status).toBe('ditutup');
    expect(d.closedBy).toBe(gaf.id);
    expect(d.closedAt).not.toBeNull();
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: tahun[2027] } });
    expect(t.status).toBe('ditutup');

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.tutup', entityId: dok[2027] },
    });
    expect(log.actorUserId).toBe(gaf.id);
    expect(log.actorRole).toBe('gaf');
    expect(log.summary).toBe('Menutup Anggaran Tahunan 2027 versi 1: Tutup buku Desember selesai');
    expect(log.before).toEqual({ status: 'berlaku' });
    expect(log.after).toEqual({ status: 'ditutup', catatan: 'Tutup buku Desember selesai' });

    // FR-28: penyusun dan penyetuju lain diberi tahu; pelaku tidak.
    for (const u of [amf, dir]) {
      const n = await notifikasi(dok[2027]!, u.id);
      expect(n).toHaveLength(1);
      expect(n[0]?.docType).toBe('annual');
      expect(n[0]?.link).toContain('tahunan');
    }
    expect(await notifikasi(dok[2027]!, gaf.id)).toHaveLength(0);
  });

  it('penutupan kedua ditolak 409', async () => {
    for (const u of [gaf, dir]) {
      const res = await minta(l, u.kuki).post('annual/2027/close', {});
      expect(res.status).toBe(409);
      expect(res.body.kode).toBe('ERR-03');
    }
    const n = await l.prisma.logAudit.count({
      where: { action: 'anggaran_tahunan.tutup', entityId: dok[2027] },
    });
    expect(n).toBe(1);
  });

  it('setelah ditutup seluruh penyuntingan dan transisi lain ditolak (409 ERR-03, BR-24)', async () => {
    const api = minta(l, amf.kuki);
    const jawaban = [
      await api.patch('annual/2027/lines', {
        perubahan: [{ accountId: listrik, category: null, month: 5, amount: '1' }],
      }),
      await api.post('annual/2027/lines/add-account', { accountId: sewa }),
      await api.post('annual/2027/copy-from', { sumber: 'anggaran', timpa: true }),
      await api.patch('annual/2027/capex', {
        perubahan: [{ capexItemId: idItem, month: 5, amount: '1' }],
      }),
      await api.patch(`projects/${idProyek}/budget`, { year: 2027, bulan: dua_belas('2') }),
      await api.post('annual/2027/submit'),
      await minta(l, gaf.kuki).post('annual/2027/approve'),
      await minta(l, gaf.kuki).post('annual/2027/reject', { alasan: 'Tidak.' }),
      await minta(l, dir.kuki).post('annual/2027/approve'),
    ];
    for (const [i, r] of jawaban.entries()) {
      expect(r.status, `#${i}`).toBe(409);
      expect(r.body.kode, `#${i}`).toBe('ERR-03');
    }
    // Super User pun tidak melewati keadaan dokumen (SRS-S08).
    const su = await minta(l, dir.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrik, category: null, month: 5, amount: '1' }],
    });
    expect(su.status).toBe(409);
  });

  it('Direktur saja sudah cukup untuk menutup; tanpa catatan (K-21)', async () => {
    await jadikanBerlaku(2028);
    const res = await minta(l, dir.kuki).post('annual/2028/close');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ditutup');

    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: dok[2028] } });
    expect(d.closedBy).toBe(dir.id);
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: tahun[2028] } });
    expect(t.status).toBe('ditutup');

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.tutup', entityId: dok[2028] },
    });
    expect(log.actorRole).toBe('dir');
    expect(log.summary).toBe('Menutup Anggaran Tahunan 2028 versi 1');
    expect(log.after).toEqual({ status: 'ditutup', catatan: null });

    for (const u of [amf, gaf]) {
      expect(await notifikasi(dok[2028]!, u.id), u.id).toHaveLength(1);
    }
    expect(await notifikasi(dok[2028]!, dir.id)).toHaveLength(0);
  });
});

describe('US-31 tutup anggaran kas (API-25)', () => {
  it('dokumen draf dan diajukan tidak dapat ditutup (409)', async () => {
    const draf = await minta(l, gaf.kuki).post('cash/2029/1/close');
    expect(draf.status).toBe(409);
    expect(draf.body.kode).toBe('ERR-03');

    expect((await minta(l, amf.kuki).post('cash/2029/1/submit')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('cash/2029/1/approve')).status).toBe(200);
    const sebagian = await minta(l, gaf.kuki).post('cash/2029/1/close');
    expect(sebagian.status).toBe(409);
    expect((await minta(l, dir.kuki).get('cash/2029/1')).body.hak.tutup).toBe(false);

    const akhir = await minta(l, dir.kuki).post('cash/2029/1/approve');
    expect(akhir.body.status).toBe('disetujui');
    expect(akhir.body.hak.tutup).toBe(true);
  });

  it('peran tanpa kemampuan tutup_dokumen ditolak 403; dokumen yang tidak ada 404', async () => {
    for (const peran of ['amf', 'ama', 'staff_mdn', 'admin']) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('cash/2029/1/close');
      expect(res.status, peran).toBe(403);
      expect((await minta(l, u.kuki).get('cash/2029/1')).body.hak.tutup, peran).toBe(false);
    }
    expect((await minta(l, gaf.kuki).post('cash/2029/5/close')).status).toBe(404);
    expect((await minta(l, gaf.kuki).post('cash/2029/13/close')).status).toBe(400);
  });

  it('GAF Manajer menutup dengan catatan: ditutup, audit, notifikasi', async () => {
    const res = await minta(l, gaf.kuki).post('cash/2029/1/close', {
      catatan: 'tutup buku Jurnal selesai',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ditutup');
    expect(res.body.statusTampil).toBe('Ditutup');
    expect(res.body.hak.tutup).toBe(false);

    const d = await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: kasJan } });
    expect(d.closedBy).toBe(gaf.id);
    expect(d.closedAt).not.toBeNull();

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.tutup', entityId: kasJan },
    });
    expect(log.actorRole).toBe('gaf');
    expect(log.summary).toBe('Menutup Anggaran Kas Januari 2029: tutup buku Jurnal selesai');
    expect(log.after).toEqual({ status: 'ditutup', catatan: 'tutup buku Jurnal selesai' });

    for (const u of [amf, dir]) {
      const n = await notifikasi(kasJan, u.id);
      expect(n).toHaveLength(1);
      expect(n[0]?.docType).toBe('monthly_cash');
    }
    expect(await notifikasi(kasJan, gaf.id)).toHaveLength(0);
  });

  it('setelah ditutup penutupan kedua dan transisi lain ditolak 409', async () => {
    const jawaban = [
      await minta(l, dir.kuki).post('cash/2029/1/close'),
      await minta(l, amf.kuki).post('cash/2029/1/submit'),
      await minta(l, gaf.kuki).post('cash/2029/1/approve'),
      await minta(l, dir.kuki).post('cash/2029/1/reject', { alasan: 'Tidak.' }),
    ];
    for (const [i, r] of jawaban.entries()) {
      expect(r.status, `#${i}`).toBe(409);
      expect(r.body.kode, `#${i}`).toBe('ERR-03');
    }
  });

  it('Direktur saja sudah cukup untuk menutup (K-21)', async () => {
    expect((await minta(l, amf.kuki).post('cash/2029/2/submit')).status).toBe(200);
    expect((await minta(l, dir.kuki).post('cash/2029/2/approve')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('cash/2029/2/approve')).status).toBe(200);

    const res = await minta(l, dir.kuki).post('cash/2029/2/close', { catatan: '   ' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ditutup');
    const d = await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: kasFeb } });
    expect(d.closedBy).toBe(dir.id);
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.tutup', entityId: kasFeb },
    });
    expect(log.summary).toBe('Menutup Anggaran Kas Februari 2029');
  });
});
