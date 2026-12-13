import { describe, expect, it } from 'vitest';
import { hitungGerbang, pintuKasBulan, pintuTahun } from './realisasi.js';

describe('gerbang realisasi (RUL-25)', () => {
  it('tahun terbuka hanya saat berlaku atau ditutup', () => {
    expect(pintuTahun(2027, 'berlaku').terbuka).toBe(true);
    expect(pintuTahun(2027, 'ditutup').terbuka).toBe(true);
    for (const s of ['penyusunan', 'diajukan']) {
      const p = pintuTahun(2027, s);
      expect(p.terbuka).toBe(false);
      expect(p.sebab).toContain('setelah Berlaku');
    }
    expect(pintuTahun(2030, null).sebab).toContain('belum dibuat');
  });

  it('kas bulanan butuh tahun terbuka dan dokumen disetujui/ditutup', () => {
    const t = pintuTahun(2027, 'berlaku');
    expect(pintuKasBulan(2027, 1, 'disetujui', t).terbuka).toBe(true);
    expect(pintuKasBulan(2027, 1, 'ditutup', t).terbuka).toBe(true);
    expect(pintuKasBulan(2027, 2, 'diajukan', t).sebab).toContain('Februari 2027 masih Diajukan');
    expect(pintuKasBulan(2027, 3, 'draf', t).terbuka).toBe(false);
    expect(pintuKasBulan(2027, 4, null, t).sebab).toContain('belum dibuat');
    // tahun tertutup gerbangnya mengalahkan dokumen kas yang disetujui
    const p = pintuTahun(2027, 'penyusunan');
    expect(pintuKasBulan(2027, 1, 'disetujui', p)).toEqual(p);
  });

  it('alasan gerbang tidak memuat kode acuan dokumen (US-72)', () => {
    const t = pintuTahun(2027, 'penyusunan');
    const alasan = [
      t.sebab,
      pintuKasBulan(2027, 1, 'draf', pintuTahun(2027, 'berlaku')).sebab,
      pintuKasBulan(2027, 1, null, pintuTahun(2027, 'berlaku')).sebab,
    ];
    for (const a of alasan)
      expect(a).not.toMatch(/\b(?:FR|NFR|BR|K|RUL|SRS|US|PB|API|ENT|CALC|Q)-\d+/);
  });

  it('hitungGerbang memberi 12 bulan', () => {
    const g = hitungGerbang(2027, 'berlaku', { 1: 'ditutup', 2: 'disetujui', 3: 'draf' });
    expect(g.bulan).toHaveLength(12);
    expect(g.bulan.filter((b) => b.kas.terbuka).map((b) => b.bulan)).toEqual([1, 2]);
    expect(g.bulan.every((b) => b.akrual.terbuka)).toBe(true);
  });
});
