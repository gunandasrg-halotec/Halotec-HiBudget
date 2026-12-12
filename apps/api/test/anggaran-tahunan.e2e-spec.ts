/** US-19 — dokumen anggaran tahunan (API-11, ENT-14, FR-11, FR-14j, BR-01, SRS-D02, K-24). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let idTahun: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-11 dokumen anggaran tahunan (US-19)', () => {
  it('membuat tahun anggaran sekaligus dokumen versi 1 berstatus draf', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).post('fiscal-years', { year: 2027 });
    expect(res.status).toBe(201);
    idTahun = res.body.id;
    const dok = await l.prisma.anggaranTahunan.findMany({ where: { fiscalYearId: idTahun } });
    expect(dok).toHaveLength(1);
    expect(dok[0]).toMatchObject({ version: 1, status: 'draf' });
  });

  it('AMF melihat dokumen draf beserta haknya: mengisi dan mengajukan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('annual/2027');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      year: 2027,
      version: 1,
      status: 'draf',
      statusTampil: 'draf',
      cakupan: 'all',
      hak: { isi: true, ajukan: true, setujui: false, tutup: false, bukaKembali: false },
    });
  });

  it('Staff Finance Medan mengisi dengan cakupannya; tidak mengajukan', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).get('annual/2027');
    expect(res.body.hak).toMatchObject({ isi: true, ajukan: false });
    expect(res.body.cakupan).toBe('medan');
  });

  it('tahap persetujuan diturunkan dari persetujuan tercatat; Direktur menunggu GAF (SRS-S08)', async () => {
    await l.prisma.anggaranTahunan.updateMany({
      where: { fiscalYearId: idTahun },
      data: { status: 'diajukan', submittedAt: new Date() },
    });
    const dir = await masukSebagai(l, 'dir');
    let res = await minta(l, dir.kuki).get('annual/2027');
    expect(res.body.statusTampil).toBe('menunggu_gaf');
    expect(res.body.hak).toMatchObject({ isi: false, setujui: false });

    const gaf = await masukSebagai(l, 'gaf');
    expect((await minta(l, gaf.kuki).get('annual/2027')).body.hak.setujui).toBe(true);

    await l.prisma.anggaranTahunan.updateMany({
      where: { fiscalYearId: idTahun },
      data: { approvedGafAt: new Date() },
    });
    res = await minta(l, dir.kuki).get('annual/2027');
    expect(res.body.statusTampil).toBe('menunggu_dir');
    expect(res.body.hak.setujui).toBe(true);
  });

  it('hanya satu versi berlaku per tahun — ditolak basis data (BR-01, SRS-D02)', async () => {
    await l.prisma.anggaranTahunan.updateMany({
      where: { fiscalYearId: idTahun },
      data: { status: 'berlaku' },
    });
    await expect(
      l.prisma.anggaranTahunan.create({
        data: { fiscalYearId: idTahun, version: 2, status: 'berlaku' },
      }),
    ).rejects.toThrow();
    // Versi kedua berstatus draf tetap boleh (revisi berikutnya).
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: idTahun, version: 2, status: 'draf' },
    });
  });

  it('dokumen yang dipakai adalah versi berlaku; daftar tahun menyebut versinya', async () => {
    const ama = await masukSebagai(l, 'ama');
    const res = await minta(l, ama.kuki).get('annual/2027');
    expect(res.body).toMatchObject({ version: 1, status: 'berlaku' });
    const tahun = await minta(l, ama.kuki).get('fiscal-years');
    expect(tahun.body.daftar[0]).toMatchObject({ year: 2027, versiBerlaku: 1 });
  });

  it('tahun yang tidak ada dijawab 404', async () => {
    const ama = await masukSebagai(l, 'ama');
    expect((await minta(l, ama.kuki).get('annual/2031')).status).toBe(404);
  });
});
