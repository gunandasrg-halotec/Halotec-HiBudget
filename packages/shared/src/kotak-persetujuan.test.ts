// Uji Kotak Persetujuan (US-33, FR-24, FR-25, SRS-S08, mockup `docs()`).
import { describe, expect, it } from 'vitest';
import { bolehKemampuan } from './hak.js';
import {
  judulAnggaranKas,
  judulAnggaranTahunan,
  kasMenungguSaya,
  kasTampilDiKotak,
  tahunanMenungguSaya,
  tahunanTampilDiKotak,
  urutkanKotak,
  type ButirKotakPersetujuan,
} from './kotak-persetujuan.js';

const BELUM = { gaf: false, dir: false };

describe('hak membuka Kotak Persetujuan (PRD §4, mockup NAV)', () => {
  it('Direktur, GAF Manajer, AMF, dan AMA saja', () => {
    for (const p of ['dir', 'gaf', 'amf', 'ama'] as const) {
      expect(bolehKemampuan([p], false, 'lihat_kotak_persetujuan'), p).toBe(true);
    }
    for (const p of ['staff_mdn', 'staff_jkt', 'admin'] as const) {
      expect(bolehKemampuan([p], false, 'lihat_kotak_persetujuan'), p).toBe(false);
    }
  });
});

describe('dokumen yang tampil', () => {
  it('anggaran tahunan draf hanya bagi penyusun', () => {
    expect(tahunanTampilDiKotak(['amf'], 'draf')).toBe(true);
    expect(tahunanTampilDiKotak(['ama'], 'draf')).toBe(true);
    expect(tahunanTampilDiKotak(['gaf'], 'draf')).toBe(false);
    expect(tahunanTampilDiKotak(['dir'], 'draf')).toBe(false);
    expect(tahunanTampilDiKotak(['gaf'], 'diajukan')).toBe(true);
  });

  it('anggaran kas draf hanya bagi AMF', () => {
    expect(kasTampilDiKotak(['amf'], 'draf')).toBe(true);
    expect(kasTampilDiKotak(['ama'], 'draf')).toBe(false);
    expect(kasTampilDiKotak(['dir'], 'disetujui')).toBe(true);
  });

  it('judul mengikuti mockup', () => {
    expect(judulAnggaranTahunan(2027, 1)).toBe('Anggaran Tahunan 2027 — v1');
    expect(judulAnggaranKas(2027, 1)).toBe('Anggaran Kas Januari 2027 — v1');
  });
});

describe('menunggu saya', () => {
  it('tahunan berjenjang: GAF di tahap 1, Direktur (Super User) baru di tahap 2', () => {
    expect(tahunanMenungguSaya(['gaf'], false, 'diajukan', BELUM)).toBe(true);
    expect(tahunanMenungguSaya(['dir'], true, 'diajukan', BELUM)).toBe(false);
    const gafSetuju = { gaf: true, dir: false };
    expect(tahunanMenungguSaya(['gaf'], false, 'diajukan', gafSetuju)).toBe(false);
    expect(tahunanMenungguSaya(['dir'], true, 'diajukan', gafSetuju)).toBe(true);
    expect(tahunanMenungguSaya(['amf'], false, 'diajukan', gafSetuju)).toBe(false);
    expect(tahunanMenungguSaya(['dir'], true, 'berlaku', { gaf: true, dir: true })).toBe(false);
  });

  it('kas paralel: masing-masing kursi', () => {
    expect(kasMenungguSaya(['gaf'], false, 'diajukan', BELUM)).toBe(true);
    expect(kasMenungguSaya(['dir'], true, 'diajukan', BELUM)).toBe(true);
    expect(kasMenungguSaya(['gaf'], false, 'diajukan', { gaf: true, dir: false })).toBe(false);
    expect(kasMenungguSaya(['dir'], true, 'diajukan', { gaf: true, dir: false })).toBe(true);
    expect(kasMenungguSaya(['gaf'], false, 'draf', BELUM)).toBe(false);
  });
});

describe('urutan', () => {
  const butir = (s: Partial<ButirKotakPersetujuan>): ButirKotakPersetujuan => ({
    jenis: 'monthly_cash',
    year: 2027,
    month: 1,
    id: 'x',
    judul: '',
    alur: '',
    status: 'diajukan',
    statusTampil: 'diajukan',
    menungguSaya: false,
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    catatanTolak: null,
    ...s,
  });

  it('menunggu saya dulu, lalu tahunan, lalu kas per bulan', () => {
    const hasil = urutkanKotak([
      butir({ id: 'mar', month: 3 }),
      butir({ id: 'tahunan', jenis: 'annual', month: null }),
      butir({ id: 'feb', month: 2, menungguSaya: true }),
      butir({ id: 'jan', month: 1 }),
    ]);
    expect(hasil.map((b) => b.id)).toEqual(['feb', 'tahunan', 'jan', 'mar']);
  });
});
