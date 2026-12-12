/** US-15 — master proyek & kategori (API-07, ENT-07, ENT-08, FR-03, FR-04, K-16, K-26). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let akunPendapatan: string;
let akunBeban: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  akunPendapatan = (
    await l.prisma.akun.create({
      data: { code: '4-40100', name: 'Pendapatan Jasa', type: 'revenue' },
    })
  ).id;
  akunBeban = (
    await l.prisma.akun.create({ data: { code: '6-60100', name: 'Beban Kantor', type: 'opex' } })
  ).id;
  await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'ditutup' } });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-07 master proyek (US-15)', () => {
  let idProyek: string;

  it('AMF menambah proyek tanpa produk Jurnal (K-16); kode mengikuti mockup', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      name: 'Autogate Terminal K',
      category: 'leads',
      revenueAccountId: akunPendapatan,
      jurnalProductName: '',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      code: 'P-27-01',
      category: 'leads',
      jurnalProductName: null,
      akun: { code: '4-40100' },
    });
    idProyek = res.body.id;
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: idProyek } });
    expect(audit.map((a) => a.action)).toEqual(['proyek.ditambah']);
  });

  it('kode berikutnya berurutan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      name: 'OOG Patimban',
      category: 'carry_over',
      revenueAccountId: akunPendapatan,
      jurnalProductName: 'OOG Patimban',
    });
    expect(res.body.code).toBe('P-27-02');
    expect(res.body.jurnalProductName).toBe('OOG Patimban');
  });

  it('akun proyek wajib akun pendapatan (ERR-04)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      name: 'Salah akun',
      category: 'leads',
      revenueAccountId: akunBeban,
    });
    expect(res.status).toBe(422);
    expect(res.body.kode).toBe('ERR-04');
  });

  it('seluruh peran melihat daftar proyek tahun aktif', async () => {
    const staf = await masukSebagai(l, 'staff_jkt', 'jakarta');
    const res = await minta(l, staf.kuki).get('projects');
    expect(res.status).toBe(200);
    expect(res.body.tahun).toBe(2027);
    expect(res.body.proyek.map((p: { code: string }) => p.code)).toEqual(['P-27-01', 'P-27-02']);
  });

  it('menautkan produk Jurnal setelah kontrak terbit (BR-10)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}`, {
      jurnalProductName: 'Autogate Terminal K',
    });
    expect(res.status).toBe(200);
    expect(res.body.jurnalProductName).toBe('Autogate Terminal K');
  });

  it('memindahkan kategori per tahun anggaran dan mencatatnya (FR-04, K-26)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'contracted',
    });
    expect(res.status).toBe(200);
    expect(res.body.category).toBe('contracted');
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idProyek, action: 'proyek.kategori_diubah' },
    });
    expect(audit.before).toEqual({ year: 2027, category: 'leads' });
  });

  it('peran tanpa hak master ditolak (ERR-02); Direktur lewat Super User boleh', async () => {
    for (const peran of ['gaf', 'ama', 'admin']) {
      const p = await masukSebagai(l, peran);
      const res = await minta(l, p.kuki).patch(`projects/${idProyek}/category`, {
        year: 2027,
        category: 'leads',
      });
      expect(res.status, peran).toBe(403);
    }
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    expect(
      (
        await minta(l, staf.kuki).post('projects', {
          year: 2027,
          name: 'X',
          category: 'leads',
          revenueAccountId: akunPendapatan,
        })
      ).status,
    ).toBe(403);

    const dir = await masukSebagai(l, 'dir');
    const res = await minta(l, dir.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'committed',
    });
    expect(res.status).toBe(200);
  });

  it('tahun yang sudah ditutup menolak tambah proyek (ERR-03)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2026,
      name: 'Terlambat',
      category: 'leads',
      revenueAccountId: akunPendapatan,
    });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
  });

  it('kategori yang tidak dikenal ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'prospek',
    });
    expect(res.status).toBe(400);
  });
});
