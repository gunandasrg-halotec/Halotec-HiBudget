/** US-18 — aturan waktu kas (API-09, API-10, ENT-11…ENT-13, RUL-04, RUL-06, FR-17a, FR-18). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';
import { pasangAturanBawaan } from '../src/aturan-kas/aturan-bawaan.js';

let l: Lingkungan;
const id: Record<string, string> = {};

beforeAll(async () => {
  l = await siapkanLingkungan();
  const akun = [
    ['5-30100', 'Gaji Marketing', 'cogs'],
    ['6-48000', 'Penyusutan', 'opex'],
    ['6-99000', 'Beban Konsultan Khusus', 'opex'],
    ['9-10000', 'Beban Bunga', 'other_expense'],
    ['4-40100', 'Pendapatan Jasa', 'revenue'],
  ] as const;
  for (const [code, name, type] of akun) {
    id[code] = (await l.prisma.akun.create({ data: { code, name, type } })).id;
  }
  await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  expect(await pasangAturanBawaan(l.prisma)).toBe(16);
  // Dipasang sekali saja.
  expect(await pasangAturanBawaan(l.prisma)).toBe(0);
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-09 aturan waktu kas (US-18)', () => {
  let idBaru: string;

  it('aturan bawaan mencakup akun menurut awalan kode; akun tak tercakup ditampilkan (RUL-06)', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).get('cash-rules');
    expect(res.status).toBe(200);
    expect(res.body.aturan).toHaveLength(16);
    const gaji = res.body.aturan.find((a: { label: string }) => a.label.startsWith('Gaji'));
    expect(gaji.akun.map((a: { code: string }) => a.code)).toEqual(['5-30100']);
    expect(res.body.belumTercakup.map((a: { code: string }) => a.code)).toEqual(['6-99000']);
    const un = await minta(l, gaf.kuki).get('cash-rules/uncovered');
    expect(un.body.map((a: { code: string }) => a.code)).toEqual(['6-99000']);
  });

  it('AMF menambah aturan; akun yang dicakup dua aturan diperingatkan (FR-17a)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('cash-rules', {
      label: 'Konsultan khusus',
      timing: 'nxt_w3',
      accountIds: [id['6-99000'], id['9-10000']],
    });
    expect(res.status).toBe(201);
    idBaru = res.body.id;
    const daftar = await minta(l, amf.kuki).get('cash-rules');
    expect(daftar.body.belumTercakup).toEqual([]);
    expect(daftar.body.ganda.map((g: { code: string }) => g.code)).toEqual(['9-10000']);
    expect(
      await l.prisma.logAudit.count({ where: { entityId: idBaru, action: 'aturan_kas.ditambah' } }),
    ).toBe(1);
  });

  it('hanya akun biaya yang dapat dicakup (ERR-04)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('cash-rules', {
      label: 'Salah',
      timing: 'ini_w1',
      accountIds: [id['4-40100']],
    });
    expect(res.status).toBe(422);
  });

  it('mengubah waktu bayar; audit menyimpan sebelum dan sesudah', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`cash-rules/${idBaru}`, { timing: 'ini_w4' });
    expect(res.status).toBe(200);
    expect(res.body.timing).toBe('ini_w4');
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idBaru, action: 'aturan_kas.diubah' },
    });
    expect(audit.summary).toMatch(/minggu 3 → Bulan berjalan · minggu 4/);
  });

  it('menghapus aturan mengembalikan jumlah akun terdampak (K-25)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).delete(`cash-rules/${idBaru}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ akunTerdampak: 2 });
    const daftar = await minta(l, amf.kuki).get('cash-rules');
    expect(daftar.body.belumTercakup.map((a: { code: string }) => a.code)).toEqual(['6-99000']);
  });

  it('aturan CAPEX tidak dapat dihapus (ERR-03)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const capex = await l.prisma.aturanKas.findFirstOrThrow({ where: { isCapex: true } });
    expect((await minta(l, amf.kuki).delete(`cash-rules/${capex.id}`)).status).toBe(409);
  });

  it('peran lain hanya melihat (ERR-02); Direktur lewat Super User boleh', async () => {
    for (const peran of ['gaf', 'ama', 'admin']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).post('cash-rules', {
        label: 'X',
        timing: 'ini_w1',
        accountIds: [id['6-99000']],
      });
      expect(res.status, peran).toBe(403);
    }
    const dir = await masukSebagai(l, 'dir');
    const gaji = await l.prisma.aturanKas.findFirstOrThrow({
      where: { label: { startsWith: 'Gaji' } },
    });
    expect(
      (await minta(l, dir.kuki).patch(`cash-rules/${gaji.id}`, { timing: 'ini_w3' })).status,
    ).toBe(200);
  });
});

describe('API-10 aturan penagihan pendapatan (FR-18)', () => {
  it('memakai aturan bawaan mockup sampai diubah', async () => {
    const ama = await masukSebagai(l, 'ama');
    const res = await minta(l, ama.kuki).get('revenue-collection-rules');
    expect(res.body).toEqual({
      tahun: 2027,
      aturan: [
        { category: 'carry_over', timing: 'nxt_w2' },
        { category: 'contracted', timing: 'nxt_w3' },
        { category: 'committed', timing: 'nxt_w3' },
        { category: 'leads', timing: 'nxt_w4' },
      ],
    });
  });

  it('AMF mengubah aturan tagih satu kategori', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('revenue-collection-rules', {
      year: 2027,
      category: 'leads',
      timing: 'nxt_rata',
    });
    expect(res.status).toBe(200);
    expect(res.body.aturan[3]).toEqual({ category: 'leads', timing: 'nxt_rata' });
  });

  it('GAF Manajer tidak dapat mengubahnya', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).patch('revenue-collection-rules', {
      year: 2027,
      category: 'leads',
      timing: 'nxt_w1',
    });
    expect(res.status).toBe(403);
  });
});
