import { describe, expect, it } from 'vitest';
import { KATEGORI_ASET, kodeAset, skemaKategoriAset, urutanAset } from './capex.js';

describe('item aset CAPEX', () => {
  it('memakai lima kategori aset mockup', () => {
    expect(KATEGORI_ASET).toHaveLength(5);
    expect(skemaKategoriAset.safeParse('Kendaraan').success).toBe(true);
    expect(skemaKategoriAset.safeParse('Tanah').success).toBe(false);
  });

  it('membuat dan membaca kode A-n', () => {
    expect(kodeAset(6)).toBe('A-6');
    expect(urutanAset('A-12')).toBe(12);
    expect(urutanAset('X-1')).toBe(0);
  });
});
