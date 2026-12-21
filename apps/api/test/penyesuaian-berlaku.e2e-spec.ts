/**
 * US-27 — penyuntingan setelah status Berlaku dicatat di audit (K-24); dokumen `diajukan` dan
 * `ditutup` menolak setiap penyuntingan nilai (ERR-03, 409, BR-02).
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
let dokId: string;
let autogate: string;
let listrik: string;
let sewa: string;
let idProyek: string;
let idItem: string;

const dua_belas = (v: string) => Array.from({ length: 12 }, () => v);

async function setelStatus(status: 'draf' | 'berlaku' | 'diajukan' | 'ditutup') {
  await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status } });
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string) =>
    l.prisma.akun.create({ data: { code, name, type: type as never } }).then((a) => a.id);
  autogate = await buat('4-10000', 'Autogate System Sales', 'revenue');
  listrik = await buat('6-60101', 'Listrik Kantor', 'opex');
  sewa = await buat('6-60200', 'Sewa Kantor', 'opex');
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
  dokId = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    })
  ).id;
  const amf = await masukSebagai(l, 'amf');
  const api = minta(l, amf.kuki);
  await api.post('annual/2027/lines/add-account', { accountId: autogate });
  await api.post('annual/2027/lines/add-account', { accountId: listrik });
  const p = await api.post('projects', {
    year: 2027,
    client: 'UJI',
    projectType: 'Lainnya',
    name: 'Autogate Terminal K',
    category: 'leads',
    revenueAccountId: autogate,
  });
  idProyek = p.body.id;
  const c = await api.post('capex-items', {
    year: 2027,
    name: 'Server',
    category: 'Hardware',
    month: 3,
    amount: '150000000',
  });
  idItem = c.body.id;
  await setelStatus('berlaku');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-27 penyesuaian setelah Berlaku', () => {
  it('AMF mengubah nilai dokumen berlaku; audit menandai penyesuaian', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrik, category: null, month: 2, amount: '5000000' }],
    });
    expect(res.status).toBe(200);
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.nilai_diubah' },
      orderBy: { at: 'desc' },
    });
    expect(audit.summary).toContain('penyesuaian setelah Berlaku');
    expect(audit.before).toBeTruthy();
  });

  it('CAPEX, baris akun baru, dan nilai proyek juga dapat disesuaikan dan ditandai', async () => {
    const amf = await masukSebagai(l, 'amf');
    const api = minta(l, amf.kuki);
    expect(
      (
        await api.patch('annual/2027/capex', {
          perubahan: [{ capexItemId: idItem, month: 4, amount: '10000000' }],
        })
      ).status,
    ).toBe(200);
    expect((await api.post('annual/2027/lines/add-account', { accountId: sewa })).status).toBe(201);
    expect(
      (await api.patch(`projects/${idProyek}/budget`, { year: 2027, bulan: dua_belas('1000000') }))
        .status,
    ).toBe(200);
    for (const action of [
      'capex.nilai_diubah',
      'anggaran_tahunan.akun_ditambah',
      'proyek.nilai_diubah',
    ]) {
      const audit = await l.prisma.logAudit.findFirstOrThrow({
        where: { action },
        orderBy: { at: 'desc' },
      });
      expect(audit.summary, action).toContain('penyesuaian setelah Berlaku');
    }
  });

  it('perubahan pada draf tidak diberi tanda', async () => {
    await setelStatus('draf');
    const amf = await masukSebagai(l, 'amf');
    await minta(l, amf.kuki).patch('annual/2027/lines', {
      perubahan: [{ accountId: listrik, category: null, month: 3, amount: '6000000' }],
    });
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'anggaran_tahunan.nilai_diubah' },
      orderBy: { at: 'desc' },
    });
    expect(audit.summary).not.toContain('Berlaku');
    await setelStatus('berlaku');
  });

  for (const status of ['diajukan', 'ditutup'] as const) {
    it(`dokumen ${status} menolak seluruh penyuntingan nilai (409 ERR-03)`, async () => {
      await setelStatus(status);
      const amf = await masukSebagai(l, 'amf');
      const api = minta(l, amf.kuki);
      const jawaban = [
        await api.patch('annual/2027/lines', {
          perubahan: [{ accountId: listrik, category: null, month: 5, amount: '1' }],
        }),
        await api.post('annual/2027/lines/add-account', { accountId: sewa }),
        await api.patch('annual/2027/capex', {
          perubahan: [{ capexItemId: idItem, month: 5, amount: '1' }],
        }),
        await api.post('capex-items', {
          year: 2027,
          name: 'Genset',
          category: 'Hardware',
          month: 1,
          amount: '1000000',
        }),
        await api.delete(`capex-items/${idItem}?year=2027`),
        await api.patch(`projects/${idProyek}/budget`, { year: 2027, bulan: dua_belas('2') }),
        await api.patch(`projects/${idProyek}/category`, { year: 2027, category: 'contracted' }),
      ];
      for (const r of jawaban) {
        expect(r.status).toBe(409);
        expect(r.body.kode).toBe('ERR-03');
      }
      // Super User pun tidak melewati keadaan dokumen (SRS-S08).
      const dir = await masukSebagai(l, 'dir');
      const su = await minta(l, dir.kuki).patch('annual/2027/lines', {
        perubahan: [{ accountId: listrik, category: null, month: 5, amount: '1' }],
      });
      expect(su.status).toBe(409);
      await setelStatus('berlaku');
    });
  }
});
