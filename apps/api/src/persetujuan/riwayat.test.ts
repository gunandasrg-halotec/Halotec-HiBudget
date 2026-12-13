/** Uji satuan penyusun riwayat persetujuan (US-34, FR-26, ENT-23, ENT-24). */
import { describe, expect, it } from 'vitest';
import {
  aksiRiwayat,
  susunRiwayat,
  type BarisAuditRiwayat,
  type BarisKeputusanRiwayat,
} from './riwayat.js';

const t = (menit: number) => new Date(Date.UTC(2027, 0, 5, 2, menit));
const nama = new Map([
  ['u-amf', 'Rina'],
  ['u-gaf', 'Budi'],
  ['u-dir', 'Sari'],
]);

const audit = (
  action: string,
  menit: number,
  actorUserId: string | null,
  actorRole: string | null,
  after: unknown = null,
): BarisAuditRiwayat => ({ action, at: t(menit), actorUserId, actorRole, after });

const putusan = (
  roleCode: string,
  decision: 'setuju' | 'tolak',
  menit: number,
  decidedBy: string,
  reason: string | null = null,
): BarisKeputusanRiwayat => ({ roleCode, decision, decidedAt: t(menit), decidedBy, reason });

describe('susunRiwayat', () => {
  it('menggabungkan audit dan keputusan tahunan, urut dari yang terlama, dengan tahap', () => {
    const hasil = susunRiwayat(
      'annual',
      [
        audit('anggaran_tahunan.tutup', 50, 'u-gaf', 'gaf', {
          status: 'ditutup',
          catatan: 'Tutup buku',
        }),
        audit('anggaran_tahunan.ajukan', 0, 'u-amf', 'amf'),
        audit('anggaran_tahunan.ajukan', 20, 'u-amf', 'amf'),
        // Keputusan di audit diabaikan: sumbernya tabel approval.
        audit('anggaran_tahunan.tolak', 10, 'u-gaf', 'gaf', { alasan: 'x' }),
        audit('anggaran_tahunan.setujui', 30, 'u-gaf', 'gaf'),
        audit('anggaran_tahunan.buka_kembali', 60, 'u-dir', 'dir', { alasan: 'Koreksi' }),
      ],
      [
        putusan('dir', 'setuju', 40, 'u-dir'),
        putusan('gaf', 'tolak', 10, 'u-gaf', 'Biaya terlalu tinggi'),
        putusan('gaf', 'setuju', 30, 'u-gaf'),
      ],
      nama,
    );

    expect(hasil.map((e) => [e.peristiwa, e.tahap, e.peran])).toEqual([
      ['diajukan', undefined, 'amf'],
      ['ditolak', 1, 'gaf'],
      ['diajukan', undefined, 'amf'],
      ['disetujui', 1, 'gaf'],
      ['disetujui', 2, 'dir'],
      ['ditutup', undefined, 'gaf'],
      ['dibuka', undefined, 'dir'],
    ]);
    expect(hasil[1]).toEqual({
      waktu: t(10).toISOString(),
      peristiwa: 'ditolak',
      tahap: 1,
      peran: 'gaf',
      namaPeran: 'GAF Manajer',
      pelaku: { id: 'u-gaf', nama: 'Budi' },
      alasan: 'Biaya terlalu tinggi',
    });
    expect(hasil[0]).not.toHaveProperty('tahap');
    expect(hasil[0]?.alasan).toBeNull();
    expect(hasil[3]?.alasan).toBeNull();
    expect(hasil[5]?.alasan).toBe('Tutup buku');
    expect(hasil[6]?.alasan).toBe('Koreksi');
    expect(hasil[6]?.namaPeran).toBe('Direktur');
  });

  it('anggaran kas tanpa tahap; aksi jenis lain diabaikan', () => {
    const hasil = susunRiwayat(
      'monthly_cash',
      [
        audit('anggaran_kas.ajukan', 0, 'u-amf', 'amf'),
        audit('anggaran_tahunan.ajukan', 1, 'u-amf', 'amf'),
        audit('anggaran_kas.tutup', 9, 'u-dir', 'dir', { status: 'ditutup', catatan: null }),
      ],
      [putusan('dir', 'setuju', 5, 'u-dir'), putusan('gaf', 'setuju', 3, 'u-gaf')],
      nama,
    );
    expect(hasil.map((e) => e.peristiwa)).toEqual([
      'diajukan',
      'disetujui',
      'disetujui',
      'ditutup',
    ]);
    expect(hasil.every((e) => e.tahap === undefined)).toBe(true);
    expect(hasil[1]?.namaPeran).toBe('GAF Manajer');
    expect(hasil[3]?.alasan).toBeNull();
  });

  it('waktu sama: pengajuan sebelum keputusan; pelaku yang sudah tidak ada bernama null', () => {
    const hasil = susunRiwayat(
      'annual',
      [audit('anggaran_tahunan.ajukan', 0, 'u-hilang', null)],
      [putusan('gaf', 'setuju', 0, 'u-gaf')],
      nama,
    );
    expect(hasil.map((e) => e.peristiwa)).toEqual(['diajukan', 'disetujui']);
    expect(hasil[0]?.pelaku).toEqual({ id: 'u-hilang', nama: null });
    expect(hasil[0]?.peran).toBeNull();
    expect(hasil[0]?.namaPeran).toBeNull();
  });

  it('pembukaan kembali tanpa alasan di after bernilai null', () => {
    const [e] = susunRiwayat(
      'monthly_cash',
      [audit('anggaran_kas.buka_kembali', 0, 'u-dir', 'dir', 'bukan objek')],
      [],
      nama,
    );
    expect(e?.peristiwa).toBe('dibuka');
    expect(e?.alasan).toBeNull();
  });
});

describe('aksiRiwayat', () => {
  it('menyebut aksi pengajuan, penutupan, dan pembukaan kembali per jenis', () => {
    expect(aksiRiwayat('annual')).toEqual([
      'anggaran_tahunan.ajukan',
      'anggaran_tahunan.tutup',
      'anggaran_tahunan.buka_kembali',
    ]);
    expect(aksiRiwayat('monthly_cash')).toContain('anggaran_kas.buka_kembali');
  });
});
