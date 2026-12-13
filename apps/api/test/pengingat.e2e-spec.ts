/**
 * US-63 — pengingat dokumen menunggu > 2 hari kerja (FR-28, K-32): hanya penyetuju yang
 * masih menunggu yang diingatkan, ambang hari kerja, dan tidak ada pengingat ganda.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { masukSebagai, siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';
import { PengingatPersetujuanService } from '../src/pengingat/pengingat.service.js';

let l: Lingkungan;
let layanan: PengingatPersetujuanService;
let gaf: string;
let dir: string;
let tahunId: string;

// 2027-01-04 Senin.
const wib = (s: string) => new Date(`${s}+07:00`);

/** Menjalankan putaran pada waktu simulasi `t`; baris baru dicap `t` agar masa tunggu masuk akal. */
async function jalan(t: Date) {
  const lama = (await l.prisma.notifikasi.findMany({ select: { id: true } })).map((n) => n.id);
  const h = await layanan.jalankan(t);
  await l.prisma.notifikasi.updateMany({
    where: { event: 'pengingat', id: { notIn: lama } },
    data: { createdAt: t },
  });
  return h;
}

const pengingat = (docId: string, penggunaId?: string) =>
  l.prisma.notifikasi.findMany({
    where: { event: 'pengingat', docId, ...(penggunaId ? { penggunaId } : {}) },
  });

beforeAll(async () => {
  l = await siapkanLingkungan();
  layanan = l.app.get(PengingatPersetujuanService);
  gaf = (await masukSebagai(l, 'gaf')).id;
  dir = (await masukSebagai(l, 'dir')).id;
  tahunId = (await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'diajukan' } })).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-63 pengingat persetujuan', () => {
  it('anggaran tahunan tahap 1: GAF diingatkan setelah > 2 hari kerja, sekali saja', async () => {
    const dok = await l.prisma.anggaranTahunan.create({
      data: {
        fiscalYearId: tahunId,
        version: 1,
        status: 'diajukan',
        submittedAt: wib('2027-01-04T09:00:00'),
      },
    });

    // Rabu 06 Jan: baru 2 hari kerja → belum.
    expect(await jalan(wib('2027-01-06T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });
    expect(await pengingat(dok.id)).toHaveLength(0);

    // Kamis 07 Jan: 3 hari kerja → GAF saja (Direktur belum di tahapnya).
    const h = await jalan(wib('2027-01-07T07:00:00'));
    expect(h).toEqual({ dokumenDiingatkan: 1, penerima: 1 });
    const baris = await pengingat(dok.id);
    expect(baris.every((b) => b.penggunaId === gaf)).toBe(true);
    expect(baris.map((b) => b.channel).sort()).toEqual(['email', 'inapp']);
    expect(baris[0]!.subject).toContain('Pengingat: Anggaran Tahunan 2027 versi 1');

    // Putaran berikutnya tidak mengirim ganda.
    expect(await jalan(wib('2027-01-08T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });
    expect(await jalan(wib('2027-01-07T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });
    expect(await pengingat(dok.id)).toHaveLength(2);

    // Tahap 2: masa tunggu baru bagi Direktur, dihitung sejak GAF menyetujui.
    await l.prisma.anggaranTahunan.update({
      where: { id: dok.id },
      data: { approvedGafAt: wib('2027-01-08T10:00:00') },
    });
    expect(await jalan(wib('2027-01-12T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });
    expect(await jalan(wib('2027-01-13T07:00:00'))).toEqual({ dokumenDiingatkan: 1, penerima: 1 });
    expect((await pengingat(dok.id, dir)).length).toBe(2);
    expect(await jalan(wib('2027-01-14T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });

    await l.prisma.anggaranTahunan.update({ where: { id: dok.id }, data: { status: 'berlaku' } });
  });

  it('anggaran kas: hanya penyetuju yang belum memutuskan; dokumen bukan diajukan diabaikan', async () => {
    const kas = await l.prisma.anggaranKasBulanan.create({
      data: {
        fiscalYearId: tahunId,
        month: 1,
        status: 'diajukan',
        submittedAt: wib('2027-01-04T09:00:00'),
        approvedGafAt: wib('2027-01-05T09:00:00'),
        approvedGafBy: gaf,
      },
    });
    const draf = await l.prisma.anggaranKasBulanan.create({
      data: {
        fiscalYearId: tahunId,
        month: 2,
        status: 'draf',
        submittedAt: wib('2027-01-04T09:00:00'),
      },
    });

    const h = await jalan(wib('2027-02-01T07:00:00'));
    expect(h).toEqual({ dokumenDiingatkan: 1, penerima: 1 });
    expect((await pengingat(kas.id, dir)).length).toBe(2);
    expect(await pengingat(kas.id, gaf)).toHaveLength(0);
    expect(await pengingat(draf.id)).toHaveLength(0);

    expect(await jalan(wib('2027-02-02T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });
  });

  it('pengajuan ulang memulai masa tunggu baru (pengingat boleh muncul lagi)', async () => {
    const kas = await l.prisma.anggaranKasBulanan.create({
      data: {
        fiscalYearId: tahunId,
        month: 3,
        status: 'diajukan',
        submittedAt: wib('2027-03-01T09:00:00'),
      },
    });
    expect(await jalan(wib('2027-03-04T07:00:00'))).toMatchObject({
      dokumenDiingatkan: 1,
      penerima: 2,
    });
    await l.prisma.anggaranKasBulanan.update({
      where: { id: kas.id },
      data: { submittedAt: wib('2027-03-10T09:00:00') },
    });
    expect(await jalan(wib('2027-03-11T07:00:00'))).toEqual({ dokumenDiingatkan: 0, penerima: 0 });
    expect(await jalan(wib('2027-03-15T07:00:00'))).toMatchObject({
      dokumenDiingatkan: 1,
      penerima: 2,
    });
    expect(await pengingat(kas.id)).toHaveLength(8);
  });
});
