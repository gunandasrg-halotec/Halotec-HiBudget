import { describe, expect, it } from 'vitest';
import { hariKerjaMenunggu, perluDiingatkan } from './hari-kerja.js';

// 2027-01-04 adalah Senin.
const wib = (s: string) => new Date(`${s}+07:00`);

describe('hariKerjaMenunggu (FR-28)', () => {
  it('Senin → Kamis = 3 hari kerja', () => {
    expect(hariKerjaMenunggu(wib('2027-01-04T09:00:00'), wib('2027-01-07T08:00:00'))).toBe(3);
  });
  it('hari yang sama = 0', () => {
    expect(hariKerjaMenunggu(wib('2027-01-04T09:00:00'), wib('2027-01-04T17:00:00'))).toBe(0);
  });
  it('akhir pekan tidak dihitung: Jumat → Selasa = 2, Rabu = 3', () => {
    const jumat = wib('2027-01-08T15:00:00');
    expect(hariKerjaMenunggu(jumat, wib('2027-01-12T08:00:00'))).toBe(2);
    expect(hariKerjaMenunggu(jumat, wib('2027-01-13T08:00:00'))).toBe(3);
  });
  it('memakai kalender WIB, bukan UTC', () => {
    // 23:30 WIB Senin = 16:30 UTC Senin; 00:30 WIB Selasa = 17:30 UTC Senin.
    expect(hariKerjaMenunggu(wib('2027-01-04T23:30:00'), wib('2027-01-05T00:30:00'))).toBe(1);
  });
  it('mundur atau sama → 0', () => {
    expect(hariKerjaMenunggu(wib('2027-01-07T09:00:00'), wib('2027-01-04T09:00:00'))).toBe(0);
  });
});

describe('perluDiingatkan', () => {
  it('hanya bila lebih dari 2 hari kerja', () => {
    const sejak = wib('2027-01-04T09:00:00');
    expect(perluDiingatkan(sejak, wib('2027-01-06T20:00:00'))).toBe(false);
    expect(perluDiingatkan(sejak, wib('2027-01-07T06:00:00'))).toBe(true);
  });
});
