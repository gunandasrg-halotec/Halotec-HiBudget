import { describe, expect, it } from 'vitest';
import type { PemberitahuanStatus, PeristiwaDokumen } from './pemberitahu.js';
import { rapikanJalur, saringPenerima, susunSurel } from './susun-pesan.js';

const PENERIMA = { id: 'u-2', email: 'gaf@halotec.co.id', name: 'Gita' };

function pemberitahuan(peristiwa: PeristiwaDokumen, ubah: Partial<PemberitahuanStatus> = {}) {
  return {
    peristiwa,
    docType: 'annual',
    docId: 'd-1',
    sebutan: 'Anggaran Tahunan 2027 versi 1',
    tautan: 'setuju',
    kepada: ['u-2'],
    oleh: 'u-1',
    ...ubah,
  } satisfies PemberitahuanStatus;
}

describe('saringPenerima', () => {
  it('mengeluarkan pelaku, duplikat, dan id kosong', () => {
    expect(saringPenerima(['u-1', 'u-2', 'u-2', '', 'u-3'], 'u-1')).toEqual(['u-2', 'u-3']);
  });

  it('tidak mengeluarkan siapa pun bila pelaku tidak ada', () => {
    expect(saringPenerima(['u-1', 'u-2'], null)).toEqual(['u-1', 'u-2']);
  });

  it('kosong bila satu-satunya penerima adalah pelaku', () => {
    expect(saringPenerima(['u-1'], 'u-1')).toEqual([]);
  });
});

describe('susunSurel', () => {
  const ALAMAT = 'https://hibudget.halotec.co.id/';

  it.each([
    ['diajukan', 'Anggaran Tahunan 2027 versi 1 diajukan — menunggu persetujuan Anda'],
    ['disetujui', 'Anggaran Tahunan 2027 versi 1 disetujui'],
    ['ditolak', 'Anggaran Tahunan 2027 versi 1 ditolak'],
    ['ditutup', 'Anggaran Tahunan 2027 versi 1 ditutup'],
    ['dibuka', 'Anggaran Tahunan 2027 versi 1 dibuka kembali'],
    ['pengingat', 'Pengingat: Anggaran Tahunan 2027 versi 1 masih menunggu persetujuan Anda'],
  ] as const)('perihal untuk peristiwa %s', (peristiwa, perihal) => {
    expect(susunSurel(pemberitahuan(peristiwa), PENERIMA, ALAMAT, 'Budi').perihal).toBe(perihal);
  });

  it('menyapa penerima, menyebut pelaku, dan memuat tautan layar', () => {
    const { isi, jalur } = susunSurel(pemberitahuan('diajukan'), PENERIMA, ALAMAT, 'Budi');
    expect(isi).toContain('Halo Gita,');
    expect(isi).toContain('diajukan oleh Budi dan menunggu persetujuan Anda.');
    expect(isi).toContain('https://hibudget.halotec.co.id/#/setuju');
    expect(jalur).toBe('setuju');
    expect(isi).not.toContain('Keterangan');
  });

  it('menulis keterangan sebagai alasan pada penolakan', () => {
    const p = pemberitahuan('ditolak', { keterangan: 'Biaya gaji terlalu tinggi' });
    const { isi } = susunSurel(p, PENERIMA, ALAMAT, 'Dewi');
    expect(isi).toContain('ditolak oleh Dewi.');
    expect(isi).toContain('Alasan: Biaya gaji terlalu tinggi');
  });

  it('menulis keterangan biasa pada peristiwa lain', () => {
    const p = pemberitahuan('disetujui', { keterangan: 'tahap 1 disetujui GAF Manajer' });
    expect(susunSurel(p, PENERIMA, ALAMAT, null).isi).toContain(
      'Keterangan: tahap 1 disetujui GAF Manajer',
    );
  });

  it('tanpa pelaku tidak menulis "oleh"', () => {
    const { isi } = susunSurel(pemberitahuan('ditutup', { oleh: null }), PENERIMA, ALAMAT, null);
    expect(isi).toContain('Anggaran Tahunan 2027 versi 1 ditutup dan tidak dapat diubah lagi.');
    expect(isi).not.toContain('ditutup oleh');
  });

  it('merapikan awalan #/ pada tautan', () => {
    expect(rapikanJalur('#/tahunan')).toBe('tahunan');
    expect(rapikanJalur('/tahunan')).toBe('tahunan');
    expect(rapikanJalur('tahunan')).toBe('tahunan');
  });
});
