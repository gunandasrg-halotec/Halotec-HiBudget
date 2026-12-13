// Uji urutan persetujuan dan batas Super User (US-11, SRS-S08, K-04, K-12, K-31).
import { describe, expect, it } from 'vitest';
import {
  bolehMemutuskanKas,
  bolehMemutuskanTahapTahunan,
  NOMOR_TAHAP_TAHUNAN,
  PERAN_TAHAP_TAHUNAN,
  statusKasSetelahPersetujuan,
  statusTahunanSetelahPersetujuan,
  tahapTahunan,
} from './persetujuan.js';

const BELUM = { gaf: false, dir: false };

describe('tahap anggaran tahunan (berjenjang, K-04)', () => {
  it('dokumen draf belum menunggu keputusan siapa pun', () => {
    expect(tahapTahunan('draf', BELUM)).toBeNull();
  });

  it('dokumen yang baru diajukan menunggu GAF Manajer', () => {
    expect(tahapTahunan('diajukan', BELUM)).toBe('menunggu_gaf');
  });

  it('setelah GAF Manajer menyetujui, giliran Direktur', () => {
    expect(tahapTahunan('diajukan', { gaf: true, dir: false })).toBe('menunggu_dir');
  });

  it('dokumen berlaku dan ditutup tidak menunggu keputusan', () => {
    expect(tahapTahunan('berlaku', { gaf: true, dir: true })).toBeNull();
    expect(tahapTahunan('ditutup', { gaf: true, dir: true })).toBeNull();
  });
});

describe('siapa yang boleh memutuskan tahap tahunan (SRS-S08)', () => {
  it('GAF Manajer memutuskan tahap pertama', () => {
    expect(bolehMemutuskanTahapTahunan(['gaf'], false, 'menunggu_gaf')).toBe(true);
  });

  it('Direktur TIDAK dapat memutuskan tahap GAF Manajer, walau Super User', () => {
    expect(bolehMemutuskanTahapTahunan(['dir'], true, 'menunggu_gaf')).toBe(false);
  });

  it('Direktur memutuskan tahap kedua', () => {
    expect(bolehMemutuskanTahapTahunan(['dir'], true, 'menunggu_dir')).toBe(true);
  });

  it('GAF Manajer tidak memutuskan tahap Direktur', () => {
    expect(bolehMemutuskanTahapTahunan(['gaf'], false, 'menunggu_dir')).toBe(false);
  });

  it('peran penyusun dan Admin tidak memutuskan tahap apa pun', () => {
    for (const tahap of ['menunggu_gaf', 'menunggu_dir'] as const) {
      expect(bolehMemutuskanTahapTahunan(['amf'], false, tahap), tahap).toBe(false);
      expect(bolehMemutuskanTahapTahunan(['admin'], false, tahap), tahap).toBe(false);
      expect(bolehMemutuskanTahapTahunan(['ama'], false, tahap), tahap).toBe(false);
      expect(bolehMemutuskanTahapTahunan(['staff_mdn'], false, tahap), tahap).toBe(false);
    }
  });

  it('tidak ada yang dapat memutuskan dokumen yang tidak menunggu keputusan', () => {
    expect(bolehMemutuskanTahapTahunan(['gaf'], false, null)).toBe(false);
    expect(bolehMemutuskanTahapTahunan(['dir'], true, null)).toBe(false);
  });

  it('pengguna yang memegang peran GAF dan Direktur sekaligus tetap melalui dua tahap', () => {
    // Ia boleh memutuskan tahap pertama sebagai GAF Manajer…
    expect(bolehMemutuskanTahapTahunan(['dir', 'gaf'], true, 'menunggu_gaf')).toBe(true);
    // …lalu tahap kedua sebagai Direktur. Dokumen tetap melewati dua keputusan
    // terpisah, bukan satu keputusan yang melompati tahap.
    expect(bolehMemutuskanTahapTahunan(['dir', 'gaf'], true, 'menunggu_dir')).toBe(true);
  });
});

describe('anggaran kas disetujui paralel (K-12)', () => {
  it('GAF Manajer dan Direktur sama-sama dapat memutuskan lebih dulu', () => {
    expect(bolehMemutuskanKas(['gaf'], false, 'diajukan', BELUM)).toBe(true);
    expect(bolehMemutuskanKas(['dir'], true, 'diajukan', BELUM)).toBe(true);
  });

  it('kursi yang sudah diisi tidak dapat diisi dua kali', () => {
    expect(bolehMemutuskanKas(['gaf'], false, 'diajukan', { gaf: true, dir: false })).toBe(false);
    expect(bolehMemutuskanKas(['dir'], true, 'diajukan', { gaf: false, dir: true })).toBe(false);
  });

  it('Direktur tidak dapat mengisi kursi GAF Manajer walau Super User', () => {
    // Kursi GAF masih kosong, kursi Direktur sudah terisi: tidak ada lagi yang
    // dapat ia putuskan, sekalipun seluruh tindakan terbuka baginya (K-31).
    expect(bolehMemutuskanKas(['dir'], true, 'diajukan', { gaf: false, dir: true })).toBe(false);
  });

  it('peran lain tidak dapat menyetujui kas', () => {
    expect(bolehMemutuskanKas(['amf'], false, 'diajukan', BELUM)).toBe(false);
    expect(bolehMemutuskanKas(['admin'], false, 'diajukan', BELUM)).toBe(false);
  });

  it('dokumen yang belum diajukan atau sudah disetujui tidak menerima keputusan', () => {
    expect(bolehMemutuskanKas(['gaf'], false, 'draf', BELUM)).toBe(false);
    expect(bolehMemutuskanKas(['gaf'], false, 'disetujui', { gaf: true, dir: true })).toBe(false);
    expect(bolehMemutuskanKas(['gaf'], false, 'ditutup', { gaf: true, dir: true })).toBe(false);
  });

  it('dokumen disetujui hanya bila kedua penyetuju setuju', () => {
    expect(statusKasSetelahPersetujuan(BELUM)).toBe('diajukan');
    expect(statusKasSetelahPersetujuan({ gaf: true, dir: false })).toBe('diajukan');
    expect(statusKasSetelahPersetujuan({ gaf: false, dir: true })).toBe('diajukan');
    expect(statusKasSetelahPersetujuan({ gaf: true, dir: true })).toBe('disetujui');
  });
});

describe('keputusan tahap anggaran tahunan (US-29, FR-24)', () => {
  it('tahap 1 disetujui: dokumen tetap diajukan dan diteruskan ke Direktur', () => {
    expect(statusTahunanSetelahPersetujuan('menunggu_gaf')).toBe('diajukan');
    expect(
      tahapTahunan(statusTahunanSetelahPersetujuan('menunggu_gaf'), { gaf: true, dir: false }),
    ).toBe('menunggu_dir');
  });

  it('tahap 2 disetujui: dokumen berlaku', () => {
    expect(statusTahunanSetelahPersetujuan('menunggu_dir')).toBe('berlaku');
  });

  it('peran dan nomor tahap yang dicatat', () => {
    expect(PERAN_TAHAP_TAHUNAN).toEqual({ menunggu_gaf: 'gaf', menunggu_dir: 'dir' });
    expect(NOMOR_TAHAP_TAHUNAN).toEqual({ menunggu_gaf: 1, menunggu_dir: 2 });
  });
});
