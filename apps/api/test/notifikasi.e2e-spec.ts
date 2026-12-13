/**
 * Uji notifikasi surel di atas PostgreSQL sungguhan (US-61, FR-28, ENT-34, SRS-T02):
 * untuk setiap peristiwa (diajukan, disetujui, ditolak, ditutup, dibuka kembali) satu
 * baris `notification` bersaluran `email` ditulis per penerima aktif — pelaku dan pengguna
 * nonaktif dikecualikan — lalu surelnya dikirim lewat `SALURAN_NOTIFIKASI`.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';
import {
  PEMBERITAHU_STATUS,
  type PemberitahuStatus,
  type PeristiwaDokumen,
} from '../src/notifikasi/pemberitahu.js';
import {
  SALURAN_NOTIFIKASI,
  type PesanNotifikasi,
  type SaluranNotifikasi,
} from '../src/notifikasi/saluran.js';

let l: Lingkungan;
let pemberitahu: PemberitahuStatus;
let saluran: SaluranNotifikasi;
let pelaku: string;
let penyetuju: string;
let penyusun: string;
let nonaktif: string;

async function buatPengguna(kode: string, status: 'aktif' | 'nonaktif'): Promise<string> {
  const p = await l.prisma.pengguna.create({
    data: { email: `${kode}@notif.uji`, name: `Uji ${kode}`, scope: 'all', status },
  });
  return p.id;
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  pemberitahu = l.app.get<PemberitahuStatus>(PEMBERITAHU_STATUS);
  saluran = l.app.get<SaluranNotifikasi>(SALURAN_NOTIFIKASI);
  pelaku = await buatPengguna('pelaku', 'aktif');
  penyetuju = await buatPengguna('penyetuju', 'aktif');
  penyusun = await buatPengguna('penyusun', 'aktif');
  nonaktif = await buatPengguna('nonaktif', 'nonaktif');
}, 180_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PemberitahuStatus lewat surel (US-61)', () => {
  it.each([
    ['diajukan', 'diajukan — menunggu persetujuan Anda'],
    ['disetujui', 'disetujui'],
    ['ditolak', 'ditolak'],
    ['ditutup', 'ditutup'],
    ['dibuka', 'dibuka kembali'],
  ] as const)('peristiwa %s menulis notifikasi dan mengirim surel', async (peristiwa, akhiran) => {
    const kirim = vi.spyOn(saluran, 'kirim');
    const docId = randomUUID();

    await pemberitahu.beritahu({
      peristiwa: peristiwa as PeristiwaDokumen,
      docType: 'annual',
      docId,
      sebutan: 'Anggaran Tahunan 2027 versi 1',
      tautan: 'tahunan',
      kepada: [pelaku, penyetuju, penyusun, nonaktif, penyetuju],
      oleh: pelaku,
      keterangan: peristiwa === 'ditolak' ? 'Biaya gaji terlalu tinggi' : null,
    });

    const baris = await l.prisma.notifikasi.findMany({
      where: { docId, channel: 'email' },
      orderBy: { pengguna: { email: 'asc' } },
    });
    expect(baris.map((b) => b.penggunaId)).toEqual([penyetuju, penyusun]);
    for (const b of baris) {
      expect(b).toMatchObject({
        channel: 'email',
        event: peristiwa,
        docType: 'annual',
        status: 'terkirim',
        subject: `Anggaran Tahunan 2027 versi 1 ${akhiran}`,
        link: 'tahunan',
        readAt: null,
        createdBy: pelaku,
      });
      expect(b.sentAt).toBeInstanceOf(Date);
    }

    expect(kirim).toHaveBeenCalledTimes(2);
    const pesan = kirim.mock.calls.map(([p]) => p as PesanNotifikasi);
    expect(pesan.map((p) => p.kepada).sort()).toEqual([
      'penyetuju@notif.uji',
      'penyusun@notif.uji',
    ]);
    expect(pesan[0]?.perihal).toBe(`Anggaran Tahunan 2027 versi 1 ${akhiran}`);
    expect(pesan[0]?.isi).toContain('Uji pelaku');
    expect(pesan[0]?.isi).toContain('http://localhost:5173/#/tahunan');
    if (peristiwa === 'ditolak')
      expect(pesan[0]?.isi).toContain('Alasan: Biaya gaji terlalu tinggi');
  });

  it('kegagalan saluran menandai baris gagal tanpa melempar ke pemanggil', async () => {
    vi.spyOn(saluran, 'kirim').mockRejectedValue(new Error('SMTP tidak terjangkau'));
    const docId = randomUUID();

    await expect(
      pemberitahu.beritahu({
        peristiwa: 'diajukan',
        docType: 'annual',
        docId,
        sebutan: 'Anggaran Tahunan 2027 versi 2',
        tautan: 'setuju',
        kepada: [penyetuju],
        oleh: pelaku,
      }),
    ).resolves.toBeUndefined();

    const [b] = await l.prisma.notifikasi.findMany({ where: { docId, channel: 'email' } });
    expect(b).toMatchObject({ status: 'gagal', error: 'SMTP tidak terjangkau', sentAt: null });
  });
});
