/** Uji aturan murni administrasi pengguna (US-09, FR-44b). */
import { describe, expect, it } from 'vitest';
import { KODE_PERAN } from '@hibudget/shared';
import { menguncidiriSendiri, peranTanpaPenggunaAktif, samaPersis } from './peringatan.js';

describe('peranTanpaPenggunaAktif', () => {
  it('menyebut seluruh peran bila belum ada pengguna sama sekali', () => {
    expect(peranTanpaPenggunaAktif([])).toEqual([...KODE_PERAN]);
  });

  it('tidak menghitung pengguna nonaktif maupun yang menunggu aktivasi', () => {
    const kosong = peranTanpaPenggunaAktif([
      { peran: ['admin'], status: 'aktif' },
      { peran: ['dir'], status: 'nonaktif' },
      { peran: ['gaf'], status: 'menunggu_aktivasi' },
    ]);

    expect(kosong).not.toContain('admin');
    expect(kosong).toContain('dir');
    expect(kosong).toContain('gaf');
  });

  it('satu pengguna dapat mengisi lebih dari satu peran (ENT-03)', () => {
    const kosong = peranTanpaPenggunaAktif([{ peran: ['admin', 'ama'], status: 'aktif' }]);
    expect(kosong).not.toContain('admin');
    expect(kosong).not.toContain('ama');
  });

  it('kosong bila seluruh peran dipegang pengguna aktif', () => {
    const semua = KODE_PERAN.map((peran) => ({ peran: [peran], status: 'aktif' as const }));
    expect(peranTanpaPenggunaAktif(semua)).toEqual([]);
  });
});

describe('samaPersis', () => {
  it('mengabaikan urutan', () => {
    expect(samaPersis(['admin', 'dir'], ['dir', 'admin'])).toBe(true);
  });

  it('membedakan panjang dan isi', () => {
    expect(samaPersis(['admin'], ['admin', 'dir'])).toBe(false);
    expect(samaPersis(['admin'], ['gaf'])).toBe(false);
  });
});

describe('menguncidiriSendiri', () => {
  it('menolak Admin yang mencabut peran Admin dari dirinya sendiri', () => {
    expect(menguncidiriSendiri('p-1', 'p-1', ['staff_mdn'])).toBe(true);
  });

  it('mengizinkan bila peran Admin atau Direktur tetap dipegang', () => {
    expect(menguncidiriSendiri('p-1', 'p-1', ['admin'])).toBe(false);
    expect(menguncidiriSendiri('p-1', 'p-1', ['dir'])).toBe(false);
    expect(menguncidiriSendiri('p-1', 'p-1', ['staff_mdn', 'admin'])).toBe(false);
  });

  it('tidak berlaku untuk pengguna lain', () => {
    expect(menguncidiriSendiri('p-2', 'p-1', ['staff_mdn'])).toBe(false);
  });
});
