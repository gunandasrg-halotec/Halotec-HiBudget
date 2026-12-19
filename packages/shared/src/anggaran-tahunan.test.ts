import { describe, expect, it } from 'vitest';
import {
  bolehSuntingBaris,
  hakAnggaranTahunan,
  penyusunUtama,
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
      isiTarget: false,
      ajukan: true,
      setujui: false,
      tutup: false,
      bukaKembali: false,
    });
    expect(hakAnggaranTahunan(['amf'], false, 'diajukan', false).isi).toBe(false);
    expect(hakAnggaranTahunan(['staff_mdn'], false, 'berlaku', false).isi).toBe(true);
  });

  it('Target Penjualan hanya diisi Direktur, saat draf atau berlaku (US-85)', () => {
    expect(hakAnggaranTahunan(['dir'], true, 'draf', false).isiTarget).toBe(true);
    expect(hakAnggaranTahunan(['dir'], true, 'berlaku', false).isiTarget).toBe(true);
    expect(hakAnggaranTahunan(['dir'], true, 'diajukan', false).isiTarget).toBe(false);
    expect(hakAnggaranTahunan(['dir'], true, 'ditutup', false).isiTarget).toBe(false);
    for (const p of ['amf', 'gaf', 'ama', 'staff_mdn', 'admin'] as const) {
      expect(hakAnggaranTahunan([p], false, 'draf', false).isiTarget).toBe(false);
    }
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

describe('hak menyunting baris anggaran (SRS-S05, US-20)', () => {
  const pendapatan = { type: 'revenue', location: 'bersama' } as const;
  const listrikMedan = { type: 'opex', location: 'medan' } as const;
  const bersama = { type: 'opex', location: 'bersama' } as const;

  it('pendapatan hanya penyusun utama', () => {
    expect(bolehSuntingBaris({ peran: ['amf'], super: false, cakupan: 'all' }, pendapatan)).toBe(
      true,
    );
    expect(bolehSuntingBaris({ peran: ['dir'], super: true, cakupan: 'all' }, pendapatan)).toBe(
      true,
    );
    expect(
      bolehSuntingBaris({ peran: ['staff_mdn'], super: false, cakupan: 'medan' }, pendapatan),
    ).toBe(false);
    expect(bolehSuntingBaris({ peran: ['gaf'], super: false, cakupan: 'all' }, pendapatan)).toBe(
      false,
    );
  });

  it('akun biaya mengikuti cakupan lokasi', () => {
    const staf = { peran: ['staff_mdn'] as const, super: false, cakupan: 'medan' as const };
    expect(bolehSuntingBaris(staf, listrikMedan)).toBe(true);
    expect(bolehSuntingBaris(staf, bersama)).toBe(false);
    expect(bolehSuntingBaris({ peran: ['amf'], super: false, cakupan: 'all' }, bersama)).toBe(true);
  });

  it('penyusun utama: AMF atau Direktur sebagai Super User', () => {
    expect(penyusunUtama(['amf'], false)).toBe(true);
    expect(penyusunUtama(['dir'], true)).toBe(true);
    expect(penyusunUtama(['dir'], false)).toBe(false);
    expect(penyusunUtama(['staff_jkt'], false)).toBe(false);
  });
});
