/**
 * US-14 — daftar akun dan lokasi akun (API-06, FR-02, FR-05a, BR-04).
 *
 * Juga menutup uji negatif US-10 lewat HTTP (SRS-S05, K-29, K-30): pengguna bercakupan
 * Medan ditolak pada akun Jakarta dan akun bersama, walau perannya berhak.
 * Lihat DOCS/issues/2026-12-12_uji-negatif-cakupan-belum-lewat-http.md.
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
const id: Record<string, string> = {};

beforeAll(async () => {
  l = await siapkanLingkungan();
  await l.prisma.kelompokAkun.create({ data: { code: '6-60000', name: 'Beban Kantor', sort: 1 } });
  const akun = [
    { code: '4-40100', name: 'Pendapatan Jasa', type: 'revenue', location: 'bersama' },
    { code: '6-60101', name: 'Listrik Kantor Medan', type: 'opex', location: 'medan' },
    { code: '6-60102', name: 'Listrik Kantor Jakarta', type: 'opex', location: 'jakarta' },
    { code: '6-60200', name: 'Biaya Marketing', type: 'opex', location: 'bersama' },
    { code: '1-11120', name: 'Kas Kantor Medan', type: 'asset', location: 'medan' },
  ] as const;
  for (const a of akun) {
    const baris = await l.prisma.akun.create({
      data: { ...a, groupCode: a.type === 'opex' ? '6-60000' : null, syncedAt: new Date() },
    });
    id[a.code] = baris.id;
  }
  await l.prisma.akun.create({
    data: { code: '6-00000', name: 'Kelompok', type: 'opex', isGroup: true },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-06 GET /accounts', () => {
  it('menampilkan akun laba rugi saja, bukan akun neraca maupun baris kelompok', async () => {
    const ama = await masukSebagai(l, 'ama');
    const res = await minta(l, ama.kuki).get('accounts');
    expect(res.status).toBe(200);
    expect(res.body.akun.map((a: { code: string }) => a.code)).toEqual([
      '4-40100',
      '6-60101',
      '6-60102',
      '6-60200',
    ]);
    expect(res.body.akun[1]).toMatchObject({
      kelompok: { code: '6-60000', name: 'Beban Kantor' },
      location: 'medan',
      belumDianggarkan: false,
    });
    expect(res.body.sinkronTerakhir).not.toBeNull();
  });

  it('menyaring per bagian dan pencarian', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const pendapatan = await minta(l, gaf.kuki).get('accounts?section=pendapatan');
    expect(pendapatan.body.akun).toHaveLength(1);
    const cari = await minta(l, gaf.kuki).get('accounts?q=jakarta');
    expect(cari.body.akun.map((a: { code: string }) => a.code)).toEqual(['6-60102']);
  });

  it('tidak ada titik akhir yang membuat atau menghapus akun (BR-04)', async () => {
    const adm = await masukSebagai(l, 'admin');
    expect((await minta(l, adm.kuki).post('accounts', { code: 'x' })).status).toBe(404);
    expect((await minta(l, adm.kuki).delete(`accounts/${id['6-60101']}`)).status).toBe(404);
  });
});

describe('PATCH /accounts/:id/location (FR-05a)', () => {
  it('Admin mengubah lokasi; tercatat di audit sebelum dan sesudahnya', async () => {
    const adm = await masukSebagai(l, 'admin');
    const res = await minta(l, adm.kuki).patch(`accounts/${id['6-60200']}/location`, {
      location: 'jakarta',
    });
    expect(res.status).toBe(200);
    expect(res.body.location).toBe('jakarta');
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: id['6-60200'], action: 'akun.lokasi_diubah' },
    });
    expect(audit.before).toEqual({ location: 'bersama' });
    expect(audit.after).toEqual({ location: 'jakarta' });

    await minta(l, adm.kuki).patch(`accounts/${id['6-60200']}/location`, { location: 'bersama' });
  });

  it('Asisten Manajer Finance bercakupan Semua unit berhak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`accounts/${id['6-60101']}/location`, {
      location: 'medan',
    });
    expect(res.status).toBe(200);
  });

  it('peran tanpa hak ditolak (ERR-02)', async () => {
    for (const peran of ['gaf', 'ama']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).patch(`accounts/${id['6-60101']}/location`, {
        location: 'jakarta',
      });
      expect(res.status, peran).toBe(403);
    }
  });

  it('menolak lokasi yang tidak dikenal', async () => {
    const adm = await masukSebagai(l, 'admin');
    const res = await minta(l, adm.kuki).patch(`accounts/${id['6-60101']}/location`, {
      location: 'surabaya',
    });
    expect(res.status).toBe(400);
  });
});

describe('uji negatif cakupan lewat HTTP (US-10, SRS-S05, K-29, K-30)', () => {
  it('staf Medan menyunting akun Jakarta → 403', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).patch(`accounts/${id['6-60102']}/location`, {
      location: 'medan',
    });
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
  });

  it('cakupan melekat pada pengguna: AMF bercakupan Medan ditolak di akun Jakarta (K-30)', async () => {
    const amfMedan = await masukSebagai(l, 'amf', 'medan');
    const res = await minta(l, amfMedan.kuki).patch(`accounts/${id['6-60102']}/location`, {
      location: 'medan',
    });
    expect(res.status).toBe(403);
    expect(res.body.kode).toBe('ERR-02');
    expect(res.body.pesan).toMatch(/di luar cakupan Anda/);
  });

  it('akun bersama → 403 bagi pengguna bercakupan Medan', async () => {
    const amfMedan = await masukSebagai(l, 'amf', 'medan');
    const res = await minta(l, amfMedan.kuki).patch(`accounts/${id['6-60200']}/location`, {
      location: 'medan',
    });
    expect(res.status).toBe(403);
  });

  it('akun Medan tetap boleh bagi pengguna bercakupan Medan yang berhak', async () => {
    const amfMedan = await masukSebagai(l, 'amf', 'medan');
    const res = await minta(l, amfMedan.kuki).patch(`accounts/${id['6-60101']}/location`, {
      location: 'medan',
    });
    expect(res.status).toBe(200);
  });

  it('akun yang tidak ada dijawab 404, bukan 403', async () => {
    const adm = await masukSebagai(l, 'admin');
    const res = await minta(l, adm.kuki).patch(
      'accounts/00000000-0000-4000-8000-000000000000/location',
      { location: 'medan' },
    );
    expect(res.status).toBe(404);
  });
});
