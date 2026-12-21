import { describe, expect, it } from 'vitest';
import { akunHppProyek, hitungMargin } from './proyek.js';

describe('akunHppProyek (US-92)', () => {
  it('menerima akun HPP daun, menolak kelompok 5-40000 dan non-HPP', () => {
    expect(akunHppProyek({ code: '5-31100', type: 'cogs' })).toBe(true);
    expect(akunHppProyek({ code: '5-40000', type: 'cogs' })).toBe(false);
    expect(akunHppProyek({ code: '5-41000', type: 'cogs' })).toBe(false);
    expect(akunHppProyek({ code: '6-61000', type: 'opex' })).toBe(false);
    expect(akunHppProyek({ code: '5-30000', type: 'cogs', isGroup: true })).toBe(false);
  });
});

describe('hitungMargin (US-95, RUL-36)', () => {
  it('menghitung margin rupiah dan persen', () => {
    expect(hitungMargin('1000000.00', '700000.00')).toEqual({
      margin: '300000.00',
      persen: 0.3,
      hppBelumDiisi: false,
    });
  });
  it('pembagi nol memberi persen null', () => {
    expect(hitungMargin('0.00', '0.00')).toEqual({
      margin: '0.00',
      persen: null,
      hppBelumDiisi: true,
    });
  });
  it('HPP belum diisi bukan margin 100% palsu', () => {
    const m = hitungMargin('500.00', '0.00');
    expect(m.hppBelumDiisi).toBe(true);
    expect(m.persen).toBe(1);
  });
  it('margin negatif', () => {
    const m = hitungMargin('100.00', '150.50');
    expect(m.margin).toBe('-50.50');
    expect(m.persen).toBeCloseTo(-0.505, 3);
  });
});
