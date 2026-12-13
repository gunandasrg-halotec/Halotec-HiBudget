// Uji hak dan sebutan anggaran kas bulanan (US-30, ENT-20, K-12).
import { describe, expect, it } from 'vitest';
import { bolehSuntingKas, hakAnggaranKas, sebutanAnggaranKas } from './anggaran-kas.js';
import { kursiKas } from './persetujuan.js';

const BELUM = { gaf: false, dir: false };

describe('sebutan anggaran kas', () => {
  it('memakai nama bulan Indonesia', () => {
    expect(sebutanAnggaranKas(2027, 1)).toBe('Anggaran Kas Januari 2027');
    expect(sebutanAnggaranKas(2027, 12)).toBe('Anggaran Kas Desember 2027');
  });
});

describe('kursi penyetuju anggaran kas (K-12)', () => {
  it('GAF Manajer mengisi kursi GAF, Direktur kursi Direktur', () => {
    expect(kursiKas(['gaf'], false, 'diajukan', BELUM)).toBe('gaf');
    expect(kursiKas(['dir'], true, 'diajukan', BELUM)).toBe('dir');
  });

  it('kursi yang sudah terisi tidak diisi lagi', () => {
    expect(kursiKas(['gaf'], false, 'diajukan', { gaf: true, dir: false })).toBeNull();
    expect(kursiKas(['dir'], true, 'diajukan', { gaf: false, dir: true })).toBeNull();
  });

  it('pemegang dua peran mengisi kursi GAF lebih dulu, lalu kursi Direktur', () => {
    expect(kursiKas(['dir', 'gaf'], true, 'diajukan', BELUM)).toBe('gaf');
    expect(kursiKas(['dir', 'gaf'], true, 'diajukan', { gaf: true, dir: false })).toBe('dir');
  });

  it('tanpa kursi bila dokumen tidak diajukan atau peran tidak berhak', () => {
    expect(kursiKas(['gaf'], false, 'draf', BELUM)).toBeNull();
    expect(kursiKas(['amf'], false, 'diajukan', BELUM)).toBeNull();
  });
});

describe('hak atas anggaran kas', () => {
  it('AMF mengajukan dokumen draf', () => {
    expect(hakAnggaranKas(['amf'], false, 'draf', BELUM)).toEqual({
      ajukan: true,
      setujui: false,
      tutup: false,
      bukaKembali: false,
    });
    expect(hakAnggaranKas(['amf'], false, 'diajukan', BELUM).ajukan).toBe(false);
  });

  it('penyetuju berhak memutuskan selama kursinya kosong', () => {
    expect(hakAnggaranKas(['gaf'], false, 'diajukan', BELUM).setujui).toBe(true);
    expect(hakAnggaranKas(['gaf'], false, 'diajukan', { gaf: true, dir: false }).setujui).toBe(
      false,
    );
    expect(hakAnggaranKas(['dir'], true, 'diajukan', { gaf: true, dir: false }).setujui).toBe(true);
    expect(hakAnggaranKas(['dir'], true, 'disetujui', { gaf: true, dir: true }).setujui).toBe(
      false,
    );
  });

  it('GAF Manajer atau Direktur menutup dokumen disetujui (FR-23c, K-21)', () => {
    const LENGKAP = { gaf: true, dir: true };
    expect(hakAnggaranKas(['gaf'], false, 'disetujui', LENGKAP).tutup).toBe(true);
    expect(hakAnggaranKas(['dir'], true, 'disetujui', LENGKAP).tutup).toBe(true);
    expect(hakAnggaranKas(['amf'], false, 'disetujui', LENGKAP).tutup).toBe(false);
    expect(hakAnggaranKas(['gaf'], false, 'diajukan', BELUM).tutup).toBe(false);
    expect(hakAnggaranKas(['gaf'], false, 'ditutup', LENGKAP).tutup).toBe(false);
  });

  it('hanya Direktur membuka kembali dokumen ditutup (K-20, US-32)', () => {
    const LENGKAP = { gaf: true, dir: true };
    expect(hakAnggaranKas(['dir'], true, 'ditutup', LENGKAP).bukaKembali).toBe(true);
    expect(hakAnggaranKas(['gaf'], false, 'ditutup', LENGKAP).bukaKembali).toBe(false);
    expect(hakAnggaranKas(['amf'], false, 'ditutup', LENGKAP).bukaKembali).toBe(false);
    expect(hakAnggaranKas(['dir'], true, 'disetujui', LENGKAP).bukaKembali).toBe(false);
  });

  it('peran lain tidak berhak apa pun', () => {
    for (const peran of ['staff_mdn', 'admin', 'ama'] as const) {
      expect(hakAnggaranKas([peran], false, 'draf', BELUM), peran).toEqual({
        ajukan: false,
        setujui: false,
        tutup: false,
        bukaKembali: false,
      });
    }
  });
});

describe('penyuntingan dokumen kas menurut keadaan (US-45, K-20, K-21)', () => {
  it('draf dan disetujui boleh disunting; diajukan dan ditutup terkunci', () => {
    expect(bolehSuntingKas('draf')).toBe(true);
    expect(bolehSuntingKas('disetujui')).toBe(true);
    expect(bolehSuntingKas('diajukan')).toBe(false);
    expect(bolehSuntingKas('ditutup')).toBe(false);
  });
});
