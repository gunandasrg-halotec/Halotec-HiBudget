import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { hitungPencapaian } from './pencapaian.js';

const d = (v: string) => new Prisma.Decimal(v);

describe('US-88 A — pencapaian bertingkat', () => {
  const nilai = {
    carry_over: d('100'),
    contracted: d('300'),
    committed: d('200'),
    leads: d('400'),
  };

  it('tiga tingkat: jumlah, persen, dan sisa terhadap target', () => {
    const p = hitungPencapaian(d('1000'), nilai);
    expect(p.target).toBe('1000.00');
    const [a, b, c] = p.tingkat;
    expect(a).toMatchObject({ kode: 'a', jumlah: '400.00', persen: 0.4, sisa: '600.00' });
    expect(b).toMatchObject({
      kode: 'b',
      jumlah: '600.00',
      persen: 0.6,
      sisa: '400.00',
      utama: true,
    });
    expect(c).toMatchObject({
      kode: 'c',
      jumlah: '1000.00',
      persen: 1,
      sisa: '0.00',
      potensi: true,
    });
  });

  it('Leads tidak memengaruhi tingkat (a) dan (b)', () => {
    const tanpa = hitungPencapaian(d('1000'), { ...nilai, leads: d('0') });
    const dengan = hitungPencapaian(d('1000'), nilai);
    expect(dengan.tingkat[0]).toEqual(tanpa.tingkat[0]);
    expect(dengan.tingkat[1]).toEqual(tanpa.tingkat[1]);
    expect(dengan.tingkat[2]!.jumlah).not.toBe(tanpa.tingkat[2]!.jumlah);
  });

  it('melebihi target: sisa negatif', () => {
    const p = hitungPencapaian(d('500'), nilai);
    expect(p.tingkat[1]).toMatchObject({ persen: 1.2, sisa: '-100.00' });
  });

  it('target kosong atau nol: persen dan sisa "—" (null), jumlah tetap', () => {
    for (const t of [null, d('0')]) {
      const p = hitungPencapaian(t, nilai);
      for (const x of p.tingkat) {
        expect(x.persen).toBeNull();
        expect(x.sisa).toBeNull();
      }
      expect(p.tingkat[1]!.jumlah).toBe('600.00');
    }
    expect(hitungPencapaian(null, nilai).target).toBeNull();
  });

  it('kategori tanpa nilai dihitung nol', () => {
    const p = hitungPencapaian(d('10'), {});
    expect(p.tingkat.map((x) => x.jumlah)).toEqual(['0.00', '0.00', '0.00']);
  });
});
