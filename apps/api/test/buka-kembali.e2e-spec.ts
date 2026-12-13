/**
 * US-32 — membuka kembali dokumen yang ditutup (API-17 `reopen`, API-25 `reopen`, FR-14j,
 * FR-23a, FR-23c, FR-28, BR-24, K-20, K-24, K-31, ENT-14/ENT-20 `reopened_reason`).
 *
 * Hanya Direktur (kemampuan `buka_kembali_dokumen`); peran lain 403 ERR-02. Alasan wajib
 * (400), tersimpan di `reopened_reason` dan tampil di ringkasan Log Audit. Tahunan kembali
 * berlaku (dapat disesuaikan lagi, US-27) dan kas kembali disetujui; keduanya dapat ditutup
 * lagi. Dokumen digerakkan sampai ditutup lewat titik akhir.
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
let idDok: string;
let idTahun: string;
let kasJan: string;

type Pengguna = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Pengguna;
let gaf: Pengguna;
let dir: Pengguna;

const PERAN_LAIN = ['gaf', 'amf', 'staff_mdn', 'admin', 'ama'] as const;

const notifikasi = (docId: string, penggunaId: string) =>
  l.prisma.notifikasi.findMany({
    where: { docId, event: 'dibuka' as never, channel: 'email', penggunaId },
  });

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

  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  idTahun = t.id;
  idDok = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  expect(
    (await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: listrik })).status,
  ).toBe(201);

  const t2029 = await l.prisma.tahunAnggaran.create({ data: { year: 2029, status: 'penyusunan' } });
  kasJan = (
    await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t2029.id, month: 1 } })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-32 buka kembali anggaran tahunan (API-17)', () => {
  it('dokumen yang belum ditutup tidak dapat dibuka kembali (409 ERR-03)', async () => {
    const draf = await minta(l, dir.kuki).post('annual/2027/reopen', { alasan: 'Koreksi' });
    expect(draf.status).toBe(409);
    expect(draf.body.kode).toBe('ERR-03');

    expect((await minta(l, amf.kuki).post('annual/2027/submit')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('annual/2027/approve')).status).toBe(200);
    expect((await minta(l, dir.kuki).post('annual/2027/approve')).body.status).toBe('berlaku');

    const berlaku = await minta(l, dir.kuki).post('annual/2027/reopen', { alasan: 'Koreksi' });
    expect(berlaku.status).toBe(409);
    expect(berlaku.body.kode).toBe('ERR-03');
    expect((await minta(l, dir.kuki).get('annual/2027')).body.hak.bukaKembali).toBe(false);

    const tutup = await minta(l, gaf.kuki).post('annual/2027/close', { catatan: 'Tutup buku' });
    expect(tutup.body.status).toBe('ditutup');
  });

  it('peran selain Direktur ditolak 403 ERR-02; dokumen tetap ditutup', async () => {
    for (const peran of PERAN_LAIN) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('annual/2027/reopen', { alasan: 'Koreksi' });
      expect(res.status, peran).toBe(403);
      expect(res.body.kode, peran).toBe('ERR-02');
      expect((await minta(l, u.kuki).get('annual/2027')).body.hak.bukaKembali, peran).toBe(false);
    }
    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: idDok } });
    expect(d.status).toBe('ditutup');
    expect(d.reopenedReason).toBeNull();
  });

  it('alasan wajib dan dibatasi panjangnya (400)', async () => {
    for (const badan of [{}, { alasan: '' }, { alasan: '   ' }, { alasan: 'x'.repeat(1001) }]) {
      const res = await minta(l, dir.kuki).post('annual/2027/reopen', badan);
      expect(res.status, JSON.stringify(badan).slice(0, 30)).toBe(400);
    }
    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: idDok } });
    expect(d.status).toBe('ditutup');
  });

  it('Direktur membuka kembali: berlaku, alasan tersimpan, audit, notifikasi', async () => {
    expect((await minta(l, dir.kuki).get('annual/2027')).body.hak.bukaKembali).toBe(true);

    const res = await minta(l, dir.kuki).post('annual/2027/reopen', {
      alasan: '  Koreksi biaya marketing Q4  ',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('berlaku');
    expect(res.body.statusTampil).toBe('berlaku');
    expect(res.body.ditutup).toBeNull();
    expect(res.body.catatanBukaKembali).toBe('Koreksi biaya marketing Q4');
    expect(res.body.hak.bukaKembali).toBe(false);
    expect(res.body.hak.tutup).toBe(true);

    const d = await l.prisma.anggaranTahunan.findUniqueOrThrow({ where: { id: idDok } });
    expect(d.status).toBe('berlaku');
    expect(d.reopenedReason).toBe('Koreksi biaya marketing Q4');
    expect(d.closedAt).toBeNull();
    expect(d.closedBy).toBeNull();
    expect(d.updatedBy).toBe(dir.id);
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: idTahun } });
    expect(t.status).toBe('berlaku');

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.buka_kembali', entityId: idDok },
    });
    expect(log.actorUserId).toBe(dir.id);
    expect(log.actorRole).toBe('dir');
    expect(log.summary).toBe(
      'Membuka kembali Anggaran Tahunan 2027 versi 1: Koreksi biaya marketing Q4',
    );
    expect(log.before).toMatchObject({ status: 'ditutup', closedBy: gaf.id });
    expect(log.after).toEqual({ status: 'berlaku', alasan: 'Koreksi biaya marketing Q4' });
    // Riwayat penutupan tetap ada di log audit.
    expect(
      await l.prisma.logAudit.count({
        where: { action: 'anggaran_tahunan.tutup', entityId: idDok },
      }),
    ).toBe(1);

    // FR-28: penyusun dan GAF Manajer diberi tahu; pelaku tidak.
    for (const u of [amf, gaf]) {
      const n = await notifikasi(idDok, u.id);
      expect(n, u.id).toHaveLength(1);
      expect(n[0]?.docType).toBe('annual');
      expect(n[0]?.link).toContain('tahunan');
    }
    expect(await notifikasi(idDok, dir.id)).toHaveLength(0);

    // Alasan juga tampil di layar Log Audit (API-36).
    const audit = await minta(l, gaf.kuki).get(`audit?entityId=${idDok}`);
    expect(audit.status).toBe(200);
    expect(JSON.stringify(audit.body)).toContain(
      'Membuka kembali Anggaran Tahunan 2027 versi 1: Koreksi biaya marketing Q4',
    );
  });

  it('pembukaan kedua ditolak 409', async () => {
    const res = await minta(l, dir.kuki).post('annual/2027/reopen', { alasan: 'Lagi' });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('setelah dibuka kembali nilai dapat disesuaikan lagi (US-27, K-24)', async () => {
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrik, category: null, month: 3, amount: '2500000' }],
    });
    expect(res.status).toBe(200);
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.nilai_diubah' },
      orderBy: { at: 'desc' },
    });
    expect(audit.summary).toContain('penyesuaian setelah Berlaku');
  });

  it('dapat ditutup lagi dan dibuka kembali dengan alasan baru', async () => {
    const tutup = await minta(l, dir.kuki).post('annual/2027/close', {});
    expect(tutup.status).toBe(200);
    expect(tutup.body.status).toBe('ditutup');
    const t = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { id: idTahun } });
    expect(t.status).toBe('ditutup');

    const buka = await minta(l, dir.kuki).post('annual/2027/reopen', { alasan: 'Revisi kedua' });
    expect(buka.status).toBe(200);
    expect(buka.body.catatanBukaKembali).toBe('Revisi kedua');
    expect(
      await l.prisma.logAudit.count({
        where: { action: 'anggaran_tahunan.buka_kembali', entityId: idDok },
      }),
    ).toBe(2);
  });
});

describe('US-32 buka kembali anggaran kas (API-25)', () => {
  it('dokumen yang belum ditutup tidak dapat dibuka kembali (409)', async () => {
    const draf = await minta(l, dir.kuki).post('cash/2029/1/reopen', { alasan: 'Koreksi' });
    expect(draf.status).toBe(409);
    expect(draf.body.kode).toBe('ERR-03');

    expect((await minta(l, amf.kuki).post('cash/2029/1/submit')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('cash/2029/1/approve')).status).toBe(200);
    const akhir = await minta(l, dir.kuki).post('cash/2029/1/approve');
    expect(akhir.body.status).toBe('disetujui');
    expect(akhir.body.hak.bukaKembali).toBe(false);
    const disetujui = await minta(l, dir.kuki).post('cash/2029/1/reopen', { alasan: 'Koreksi' });
    expect(disetujui.status).toBe(409);

    const tutup = await minta(l, gaf.kuki).post('cash/2029/1/close', {});
    expect(tutup.body.status).toBe('ditutup');
    expect(tutup.body.hak.bukaKembali).toBe(false);
  });

  it('peran selain Direktur ditolak 403; alasan wajib (400); bulan tidak ada 404', async () => {
    for (const peran of PERAN_LAIN) {
      const u = await masukSebagai(l, peran);
      const res = await minta(l, u.kuki).post('cash/2029/1/reopen', { alasan: 'Koreksi' });
      expect(res.status, peran).toBe(403);
      expect(res.body.kode, peran).toBe('ERR-02');
      expect((await minta(l, u.kuki).get('cash/2029/1')).body.hak.bukaKembali, peran).toBe(false);
    }
    for (const badan of [{}, { alasan: '  ' }, { alasan: 'x'.repeat(1001) }]) {
      expect((await minta(l, dir.kuki).post('cash/2029/1/reopen', badan)).status).toBe(400);
    }
    expect((await minta(l, dir.kuki).post('cash/2029/5/reopen', { alasan: 'x' })).status).toBe(404);
    const d = await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: kasJan } });
    expect(d.status).toBe('ditutup');
  });

  it('Direktur membuka kembali: disetujui, alasan tersimpan, audit, notifikasi', async () => {
    expect((await minta(l, dir.kuki).get('cash/2029/1')).body.hak.bukaKembali).toBe(true);
    const res = await minta(l, dir.kuki).post('cash/2029/1/reopen', {
      alasan: 'Realisasi Jurnal terlambat',
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('disetujui');
    expect(res.body.statusTampil).toBe('Disetujui');
    expect(res.body.catatanBukaKembali).toBe('Realisasi Jurnal terlambat');
    expect(res.body.hak.bukaKembali).toBe(false);
    expect(res.body.hak.tutup).toBe(true);

    const d = await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: kasJan } });
    expect(d.status).toBe('disetujui');
    expect(d.reopenedReason).toBe('Realisasi Jurnal terlambat');
    expect(d.closedAt).toBeNull();
    expect(d.closedBy).toBeNull();
    // Persetujuan kedua kursi tetap utuh.
    expect(d.approvedGafAt).not.toBeNull();
    expect(d.approvedDirAt).not.toBeNull();

    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.buka_kembali', entityId: kasJan },
    });
    expect(log.actorRole).toBe('dir');
    expect(log.summary).toBe(
      'Membuka kembali Anggaran Kas Januari 2029: Realisasi Jurnal terlambat',
    );
    expect(log.after).toEqual({ status: 'disetujui', alasan: 'Realisasi Jurnal terlambat' });

    for (const u of [amf, gaf]) {
      const n = await notifikasi(kasJan, u.id);
      expect(n, u.id).toHaveLength(1);
      expect(n[0]?.docType).toBe('monthly_cash');
    }
    expect(await notifikasi(kasJan, dir.id)).toHaveLength(0);
  });

  it('pembukaan kedua ditolak 409; dapat ditutup lagi', async () => {
    const lagi = await minta(l, dir.kuki).post('cash/2029/1/reopen', { alasan: 'Lagi' });
    expect(lagi.status).toBe(409);
    expect(lagi.body.kode).toBe('ERR-03');

    const tutup = await minta(l, gaf.kuki).post('cash/2029/1/close', {});
    expect(tutup.status).toBe(200);
    expect(tutup.body.status).toBe('ditutup');
  });
});
