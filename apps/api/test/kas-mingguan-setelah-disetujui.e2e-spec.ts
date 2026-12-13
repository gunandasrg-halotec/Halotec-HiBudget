/**
 * US-45 — penyuntingan anggaran kas setelah Disetujui tanpa persetujuan ulang, tercatat di audit;
 * diajukan dan ditutup menolak (API-24, API-25, FR-22, FR-23a, K-20, K-21, ERR-03).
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
let dir: Sesi;
let dokId: string;
let barisId: string;
const JT = 1_000_000;
const juta = (v: string) => Number(v) / JT;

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
  barisId = b.id;
  await l.prisma.nilaiKasBulanan.create({
    data: { barisId: b.id, week: 4, amount: String(100 * JT) },
  });
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

const ubah = (kuki: string[], amount: string, week = 1) =>
  minta(l, kuki).patch('cash/2027/1/lines', { perubahan: [{ lineId: barisId, week, amount }] });
const status = async () =>
  (await l.prisma.anggaranKasBulanan.findUniqueOrThrow({ where: { id: dokId } })).status;

describe('US-45 penyuntingan setelah Disetujui', () => {
  it('diajukan menolak penyuntingan 409 ERR-03', async () => {
    expect((await minta(l, amf.kuki).post('cash/2027/1/submit')).status).toBe(200);
    const res = await ubah(amf.kuki, String(5 * JT));
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('setelah kedua penyetuju menyetujui, AMF masih dapat menyunting dan status tetap Disetujui', async () => {
    await minta(l, gaf.kuki).post('cash/2027/1/approve');
    await minta(l, dir.kuki).post('cash/2027/1/approve');
    expect(await status()).toBe('disetujui');

    const res = await ubah(amf.kuki, String(5 * JT));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('disetujui');
    expect(res.body.bolehSunting).toBe(true);
    expect(juta(res.body.totalPengeluaran)).toBe(105);
    // K-21: tanpa persetujuan ulang — kedua persetujuan tetap tercatat.
    expect(res.body.persetujuan.gaf).not.toBeNull();
    expect(res.body.persetujuan.dir).not.toBeNull();
    expect(await status()).toBe('disetujui');
  });

  it('perubahan tercatat di audit dengan penanda penyesuaian setelah Disetujui', async () => {
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.nilai_diubah', entityId: dokId },
      orderBy: { at: 'desc' },
    });
    expect(log.actorRole).toBe('amf');
    expect(log.summary).toContain('Anggaran Kas Januari 2027');
    expect(log.summary).toContain('penyesuaian setelah Disetujui (K-21)');
    expect(log.before).toMatchObject({
      sel: [{ baris: 'Gaji karyawan', minggu: 'Mg 1', nilai: '0.00' }],
    });
    expect(log.after).toMatchObject({ sel: [{ nilai: '5000000.00' }] });
  });

  it('draf tidak diberi penanda penyesuaian', async () => {
    await l.prisma.anggaranKasBulanan.update({ where: { id: dokId }, data: { status: 'draf' } });
    await ubah(amf.kuki, String(6 * JT));
    const log = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_kas.nilai_diubah', entityId: dokId },
      orderBy: { at: 'desc' },
    });
    expect(log.summary).not.toContain('K-21');
    await l.prisma.anggaranKasBulanan.update({
      where: { id: dokId },
      data: { status: 'disetujui' },
    });
  });

  it('hanya AMF (dan Direktur sebagai Super User) yang menyunting; GAF Manajer ditolak 403', async () => {
    expect((await ubah(gaf.kuki, '1')).status).toBe(403);
    expect((await ubah(dir.kuki, String(6 * JT))).status).toBe(200);
  });

  it('ditutup mengunci; GAF Manajer atau Direktur menutup, hanya Direktur membuka kembali', async () => {
    expect((await minta(l, gaf.kuki).post('cash/2027/1/close', {})).status).toBe(200);
    const kunci = await ubah(amf.kuki, String(7 * JT));
    expect(kunci.status).toBe(409);
    expect(kunci.body.kode).toBe('ERR-03');
    expect((await minta(l, gaf.kuki).post('cash/2027/1/reopen', { alasan: 'revisi' })).status).toBe(
      403,
    );
    expect((await minta(l, dir.kuki).post('cash/2027/1/reopen', { alasan: 'revisi' })).status).toBe(
      200,
    );
    const lagi = await ubah(amf.kuki, String(7 * JT));
    expect(lagi.status).toBe(200);
    expect(lagi.body.status).toBe('disetujui');
  });
});
