/**
 * US-33 — Kotak Persetujuan `GET /approvals/inbox` (FR-24, FR-25, FR-26, BR-07, SRS-S08,
 * mockup `docs()`): dokumen yang tampil per peran, `menungguSaya` per tahap dan kursi, dan
 * jumlah yang dipakai dasbor serta lencana menu.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';
import type { ButirKotakPersetujuan, KotakPersetujuan } from '@hibudget/shared';

let l: Lingkungan;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Sesi;
let ama: Sesi;
let gaf: Sesi;
let dir: Sesi;
let dokTahunan: string;

async function kotak(s: Sesi): Promise<KotakPersetujuan> {
  const res = await minta(l, s.kuki).get('approvals/inbox');
  expect(res.status).toBe(200);
  return res.body as KotakPersetujuan;
}

const cari = (k: KotakPersetujuan, judul: string): ButirKotakPersetujuan | undefined =>
  k.dokumen.find((d) => d.judul === judul);

const TAHUNAN = 'Anggaran Tahunan 2027 — v1';
const JAN = 'Anggaran Kas Januari 2027 — v1';
const FEB = 'Anggaran Kas Februari 2027 — v1';

beforeAll(async () => {
  l = await siapkanLingkungan();
  const listrik = await l.prisma.akun.create({
    data: { code: '6-60101', name: 'Listrik Kantor', type: 'opex' as never },
  });
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dokTahunan = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t.id, month: 1 } });
  await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t.id, month: 2 } });
  // Tahun yang sudah ditutup tidak tampil sama sekali.
  const lama = await l.prisma.tahunAnggaran.create({ data: { year: 2025, status: 'ditutup' } });
  await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: lama.id, version: 1, status: 'ditutup' },
  });
  amf = await masukSebagai(l, 'amf');
  ama = await masukSebagai(l, 'ama');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');
  await minta(l, amf.kuki).post('annual/2027/lines/add-account', { accountId: listrik.id });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-33 Kotak Persetujuan', () => {
  it('Staff Finance dan Admin ditolak 403 (PRD §4: Dir, MK, AMF, AMA)', async () => {
    for (const peran of ['staff_mdn', 'staff_jkt', 'admin']) {
      const u = await masukSebagai(l, peran, peran === 'staff_jkt' ? 'jakarta' : 'all');
      const res = await minta(l, u.kuki).get('approvals/inbox');
      expect(res.status, peran).toBe(403);
      expect(res.body.kode, peran).toBe('ERR-02');
    }
  });

  it('semua draf: penyetuju tidak melihat apa pun; AMF melihat tahunan dan kas draf; AMA tahunan', async () => {
    expect(await kotak(gaf)).toEqual({ jumlahMenungguSaya: 0, dokumen: [] });
    expect(await kotak(dir)).toEqual({ jumlahMenungguSaya: 0, dokumen: [] });

    const kAmf = await kotak(amf);
    expect(kAmf.dokumen.map((d) => d.judul)).toEqual([TAHUNAN, JAN, FEB]);
    expect(kAmf.jumlahMenungguSaya).toBe(0);
    expect(cari(kAmf, TAHUNAN)).toMatchObject({
      jenis: 'annual',
      year: 2027,
      month: null,
      id: dokTahunan,
      alur: 'Alur berurutan',
      status: 'draf',
      statusTampil: 'draf',
      menungguSaya: false,
      persetujuan: { gaf: null, dir: null },
      catatanTolak: null,
    });
    expect(cari(kAmf, JAN)).toMatchObject({
      jenis: 'monthly_cash',
      month: 1,
      alur: 'Alur paralel',
    });

    const kAma = await kotak(ama);
    expect(kAma.dokumen.map((d) => d.judul)).toEqual([TAHUNAN]);
  });

  it('tahunan menunggu GAF Manajer: GAF menunggu, Direktur (Super User) tidak — SRS-S08', async () => {
    expect((await minta(l, amf.kuki).post('annual/2027/submit')).status).toBe(200);

    const kGaf = await kotak(gaf);
    expect(kGaf.jumlahMenungguSaya).toBe(1);
    expect(cari(kGaf, TAHUNAN)).toMatchObject({
      status: 'diajukan',
      statusTampil: 'menunggu_gaf',
      menungguSaya: true,
    });
    expect(cari(kGaf, TAHUNAN)?.diajukan).not.toBeNull();

    const kDir = await kotak(dir);
    expect(kDir.jumlahMenungguSaya).toBe(0);
    expect(cari(kDir, TAHUNAN)?.menungguSaya).toBe(false);
    expect((await kotak(amf)).jumlahMenungguSaya).toBe(0);
  });

  it('setelah GAF Manajer menyetujui, giliran Direktur', async () => {
    expect((await minta(l, gaf.kuki).post('annual/2027/approve')).status).toBe(200);
    const kDir = await kotak(dir);
    expect(cari(kDir, TAHUNAN)).toMatchObject({ statusTampil: 'menunggu_dir', menungguSaya: true });
    expect(cari(kDir, TAHUNAN)?.persetujuan.gaf).not.toBeNull();
    expect(kDir.jumlahMenungguSaya).toBe(1);
    expect((await kotak(gaf)).jumlahMenungguSaya).toBe(0);
  });

  it('kas paralel: kedua kursi menunggu; menunggu saya diurutkan lebih dulu', async () => {
    expect((await minta(l, amf.kuki).post('cash/2027/2/submit')).status).toBe(200);

    const kGaf = await kotak(gaf);
    // Januari masih draf: tidak tampil bagi penyetuju.
    expect(kGaf.dokumen.map((d) => d.judul)).toEqual([FEB, TAHUNAN]);
    expect(cari(kGaf, FEB)).toMatchObject({ status: 'diajukan', menungguSaya: true });
    expect(kGaf.jumlahMenungguSaya).toBe(1);

    const kDir = await kotak(dir);
    expect(kDir.dokumen.map((d) => d.judul)).toEqual([TAHUNAN, FEB]);
    expect(kDir.jumlahMenungguSaya).toBe(2);

    // GAF Manajer mengisi kursinya; Direktur masih menunggu.
    expect((await minta(l, gaf.kuki).post('cash/2027/2/approve')).status).toBe(200);
    expect(cari(await kotak(gaf), FEB)?.menungguSaya).toBe(false);
    const lagi = await kotak(dir);
    expect(cari(lagi, FEB)?.menungguSaya).toBe(true);
    expect(cari(lagi, FEB)?.persetujuan.gaf).not.toBeNull();

    // AMF tetap melihat Januari draf.
    expect(cari(await kotak(amf), JAN)?.status).toBe('draf');
  });

  it('penolakan: dokumen kembali draf dengan catatan, hanya terlihat oleh penyusun (BR-07)', async () => {
    const res = await minta(l, dir.kuki).post('annual/2027/reject', {
      alasan: 'Biaya marketing terlalu tinggi.',
    });
    expect(res.status).toBe(200);

    expect(cari(await kotak(dir), TAHUNAN)).toBeUndefined();
    const kAmf = await kotak(amf);
    expect(cari(kAmf, TAHUNAN)).toMatchObject({
      status: 'draf',
      catatanTolak: 'Biaya marketing terlalu tinggi.',
      persetujuan: { gaf: null, dir: null },
    });
    expect((await kotak(dir)).jumlahMenungguSaya).toBe(1);
  });
});
