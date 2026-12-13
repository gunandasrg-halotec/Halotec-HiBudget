/**
 * US-50 — gerbang realisasi (RUL-25, BR-22, BR-25): GET /realization/:year/gate.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let ama: Sesi;
let tahunId: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  tahunId = (await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } }))
    .id;
  ama = await masukSebagai(l, 'ama');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-50 gerbang realisasi', () => {
  it('tahun penyusunan/diajukan: seluruh realisasi tertutup beserta sebabnya', async () => {
    const res = await minta(l, ama.kuki).get('realization/2027/gate');
    expect(res.status).toBe(200);
    expect(res.body.akrual.terbuka).toBe(false);
    expect(res.body.akrual.sebab).toContain('setelah Berlaku');
    expect(res.body.bulan).toHaveLength(12);
    expect(res.body.bulan.every((b: { kas: { terbuka: boolean } }) => !b.kas.terbuka)).toBe(true);
  });

  it('tahun belum dibuat: tertutup dengan sebab "belum dibuat"', async () => {
    const res = await minta(l, ama.kuki).get('realization/2031/gate');
    expect(res.status).toBe(200);
    expect(res.body.akrual.sebab).toContain('belum dibuat');
  });

  it('tahun berlaku: akrual terbuka; kas hanya bulan disetujui/ditutup', async () => {
    await l.prisma.tahunAnggaran.update({ where: { id: tahunId }, data: { status: 'berlaku' } });
    await l.prisma.anggaranKasBulanan.createMany({
      data: [
        { fiscalYearId: tahunId, month: 1, status: 'ditutup' },
        { fiscalYearId: tahunId, month: 2, status: 'disetujui' },
        { fiscalYearId: tahunId, month: 3, status: 'diajukan' },
        { fiscalYearId: tahunId, month: 4, status: 'draf' },
      ],
    });
    const res = await minta(l, ama.kuki).get('realization/2027/gate');
    expect(res.body.akrual.terbuka).toBe(true);
    const bulan = res.body.bulan as {
      bulan: number;
      akrual: { terbuka: boolean };
      kas: { terbuka: boolean; sebab: string | null };
    }[];
    expect(bulan.filter((b) => b.kas.terbuka).map((b) => b.bulan)).toEqual([1, 2]);
    expect(bulan[2]!.kas.sebab).toContain('Maret 2027 masih Diajukan');
    expect(bulan[4]!.kas.sebab).toContain('belum dibuat');
    expect(bulan.every((b) => b.akrual.terbuka)).toBe(true);
  });

  it('wajib masuk (401)', async () => {
    const res = await minta(l, []).get('realization/2027/gate');
    expect(res.status).toBe(401);
  });
});
