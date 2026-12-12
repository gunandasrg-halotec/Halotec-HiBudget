import { describe, expect, it } from 'vitest';
import {
  hakAnggaranTahunan,
  statusTahunDariDokumen,
  statusTampilTahunan,
} from './anggaran-tahunan.js';

describe('dokumen anggaran tahunan (US-19, FR-14j, K-24)', () => {
  it('status tahun mengikuti dokumen', () => {
    expect(statusTahunDariDokumen('draf')).toBe('penyusunan');
    expect(statusTahunDariDokumen('berlaku')).toBe('berlaku');
  });

  it('tahap diturunkan dari persetujuan yang tercatat', () => {
    expect(statusTampilTahunan('diajukan', false)).toBe('menunggu_gaf');
    expect(statusTampilTahunan('diajukan', true)).toBe('menunggu_dir');
    expect(statusTampilTahunan('draf', false)).toBe('draf');
  });

  it('AMF mengisi dan mengajukan saat draf; terkunci saat diajukan (BR-02)', () => {
    expect(hakAnggaranTahunan(['amf'], false, 'draf', false)).toEqual({
      isi: true,
      ajukan: true,
      setujui: false,
      tutup: false,
      bukaKembali: false,
    });
    expect(hakAnggaranTahunan(['amf'], false, 'diajukan', false).isi).toBe(false);
    expect(hakAnggaranTahunan(['staff_mdn'], false, 'berlaku', false).isi).toBe(true);
  });

  it('Direktur tidak memutuskan tahap GAF Manajer (SRS-S08)', () => {
    expect(hakAnggaranTahunan(['dir'], true, 'diajukan', false).setujui).toBe(false);
    expect(hakAnggaranTahunan(['dir'], true, 'diajukan', true).setujui).toBe(true);
    expect(hakAnggaranTahunan(['gaf'], false, 'diajukan', false).setujui).toBe(true);
  });

  it('menutup saat berlaku; membuka kembali hanya Direktur', () => {
    expect(hakAnggaranTahunan(['gaf'], false, 'berlaku', true).tutup).toBe(true);
    expect(hakAnggaranTahunan(['gaf'], false, 'ditutup', true).bukaKembali).toBe(false);
    expect(hakAnggaranTahunan(['dir'], true, 'ditutup', true).bukaKembali).toBe(true);
  });
});
