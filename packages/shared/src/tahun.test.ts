import { describe, expect, it } from 'vitest';
import { tahunAktif } from './tahun.js';

describe('tahunAktif (US-13)', () => {
  it('kosong bila belum ada tahun anggaran', () => {
    expect(tahunAktif([])).toBeNull();
  });

  it('memilih tahun terbaru yang belum ditutup', () => {
    expect(
      tahunAktif([
        { year: 2026, status: 'berlaku' },
        { year: 2027, status: 'penyusunan' },
        { year: 2025, status: 'ditutup' },
      ]),
    ).toBe(2027);
  });

  it('melompati tahun terbaru yang sudah ditutup', () => {
    expect(
      tahunAktif([
        { year: 2027, status: 'ditutup' },
        { year: 2026, status: 'berlaku' },
      ]),
    ).toBe(2026);
  });

  it('memakai tahun terbaru bila semuanya sudah ditutup', () => {
    expect(
      tahunAktif([
        { year: 2025, status: 'ditutup' },
        { year: 2026, status: 'ditutup' },
      ]),
    ).toBe(2026);
  });
});
