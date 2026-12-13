/**
 * US-34 — riwayat persetujuan pada dokumen (FR-26, FR-45, ENT-23, ENT-24).
 *
 * `GET /approvals/:jenis/:id/history` menggabungkan pengajuan/penutupan dari log audit dan
 * keputusan dari `approval`, urut dari yang terlama, dengan peran, nama pelaku, dan alasan.
 * Dokumen digerakkan lewat titik akhir transisi sungguhan (API-17, API-25).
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
let dokTahunan: string;
let dokKas: string;

type Pengguna = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Pengguna;
let gaf: Pengguna;
let dir: Pengguna;
let staf: Pengguna;

const nama = (peran: string) => `Uji ${peran} all`;

beforeAll(async () => {
  l = await siapkanLingkungan();
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');
  staf = await masukSebagai(l, 'staff_mdn', 'medan');

  const t2027 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  dokTahunan = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t2027.id, version: 1, status: 'draf' },
    })
  ).id;
  const t2029 = await l.prisma.tahunAnggaran.create({ data: { year: 2029, status: 'penyusunan' } });
  dokKas = (
    await l.prisma.anggaranKasBulanan.create({ data: { fiscalYearId: t2029.id, month: 3 } })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-34 riwayat persetujuan anggaran tahunan', () => {
  it('draf yang belum pernah diajukan: riwayat kosong', async () => {
    const res = await minta(l, gaf.kuki).get(`approvals/annual/${dokTahunan}/history`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('ajukan → tolak → ajukan ulang → setujui dua tahap → tutup: urut, peran, nama, alasan', async () => {
    expect((await minta(l, amf.kuki).post('annual/2027/submit')).status).toBe(200);
    expect(
      (await minta(l, gaf.kuki).post('annual/2027/reject', { alasan: 'Biaya terlalu tinggi.' }))
        .status,
    ).toBe(200);
    expect((await minta(l, amf.kuki).post('annual/2027/submit')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('annual/2027/approve')).status).toBe(200);
    expect((await minta(l, dir.kuki).post('annual/2027/approve')).status).toBe(200);
    expect(
      (await minta(l, gaf.kuki).post('annual/2027/close', { catatan: 'Tutup buku selesai' }))
        .status,
    ).toBe(200);

    const res = await minta(l, amf.kuki).get(`approvals/annual/${dokTahunan}/history`);
    expect(res.status).toBe(200);
    const entri = res.body as {
      waktu: string;
      peristiwa: string;
      tahap?: number;
      peran: string;
      namaPeran: string;
      pelaku: { id: string; nama: string };
      alasan: string | null;
    }[];
    expect(entri.map((e) => [e.peristiwa, e.tahap ?? null, e.peran, e.pelaku.nama])).toEqual([
      ['diajukan', null, 'amf', nama('amf')],
      ['ditolak', 1, 'gaf', nama('gaf')],
      ['diajukan', null, 'amf', nama('amf')],
      ['disetujui', 1, 'gaf', nama('gaf')],
      ['disetujui', 2, 'dir', nama('dir')],
      ['ditutup', null, 'gaf', nama('gaf')],
    ]);
    expect(entri.map((e) => e.alasan)).toEqual([
      null,
      'Biaya terlalu tinggi.',
      null,
      null,
      null,
      'Tutup buku selesai',
    ]);
    expect(entri[1]?.namaPeran).toBe('GAF Manajer');
    expect(entri[4]?.namaPeran).toBe('Direktur');
    expect(entri[0]?.pelaku.id).toBe(amf.id);
    const waktu = entri.map((e) => Date.parse(e.waktu));
    expect([...waktu].sort((a, b) => a - b)).toEqual(waktu);
  });

  it('Staff Finance (lihat_anggaran) dapat membaca riwayat', async () => {
    const res = await minta(l, staf.kuki).get(`approvals/annual/${dokTahunan}/history`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(6);
  });

  it('riwayat tidak dapat diubah: tanpa titik akhir tulis, pemicu menolak UPDATE (FR-26)', async () => {
    for (const r of [
      await minta(l, dir.kuki).patch(`approvals/annual/${dokTahunan}/history`, {}),
      await minta(l, dir.kuki).delete(`approvals/annual/${dokTahunan}/history`),
      await minta(l, dir.kuki).post(`approvals/annual/${dokTahunan}/history`, {}),
    ]) {
      expect(r.status).toBe(404);
    }
    await expect(
      l.prisma
        .$executeRaw`UPDATE "approval" SET "reason" = 'diubah' WHERE "doc_id" = ${dokTahunan}::uuid`,
    ).rejects.toThrow();
  });
});

describe('US-34 riwayat persetujuan anggaran kas', () => {
  it('ajukan → tolak Direktur → ajukan → setujui paralel → tutup', async () => {
    expect((await minta(l, amf.kuki).post('cash/2029/3/submit')).status).toBe(200);
    expect(
      (await minta(l, dir.kuki).post('cash/2029/3/reject', { alasan: 'Saldo minus.' })).status,
    ).toBe(200);
    expect((await minta(l, amf.kuki).post('cash/2029/3/submit')).status).toBe(200);
    expect((await minta(l, dir.kuki).post('cash/2029/3/approve')).status).toBe(200);
    expect((await minta(l, gaf.kuki).post('cash/2029/3/approve')).status).toBe(200);
    expect((await minta(l, dir.kuki).post('cash/2029/3/close')).status).toBe(200);

    const res = await minta(l, gaf.kuki).get(`approvals/monthly_cash/${dokKas}/history`);
    expect(res.status).toBe(200);
    expect(
      (
        res.body as { peristiwa: string; peran: string; alasan: string | null; tahap?: number }[]
      ).map((e) => [e.peristiwa, e.peran, e.alasan, e.tahap ?? null]),
    ).toEqual([
      ['diajukan', 'amf', null, null],
      ['ditolak', 'dir', 'Saldo minus.', null],
      ['diajukan', 'amf', null, null],
      ['disetujui', 'dir', null, null],
      ['disetujui', 'gaf', null, null],
      ['ditutup', 'dir', null, null],
    ]);
  });

  it('riwayat kas tidak bercampur dengan dokumen tahunan', async () => {
    const res = await minta(l, gaf.kuki).get(`approvals/annual/${dokKas}/history`);
    expect(res.status).toBe(404);
  });
});

describe('US-34 validasi', () => {
  it('id bukan uuid 400; jenis tak dikenal 400; dokumen tak ada 404 ERR-04', async () => {
    expect((await minta(l, gaf.kuki).get('approvals/annual/bukan-uuid/history')).status).toBe(400);
    const jenis = await minta(l, gaf.kuki).get(`approvals/proyek/${dokTahunan}/history`);
    expect(jenis.status).toBe(400);
    expect(jenis.body.kode).toBe('ERR-04');
    const hilang = await minta(l, gaf.kuki).get(
      'approvals/monthly_cash/00000000-0000-4000-8000-000000000000/history',
    );
    expect(hilang.status).toBe(404);
    expect(hilang.body.kode).toBe('ERR-04');
  });

  it('tanpa sesi 401', async () => {
    const res = await minta(l, []).get(`approvals/annual/${dokTahunan}/history`);
    expect(res.status).toBe(401);
  });
});
