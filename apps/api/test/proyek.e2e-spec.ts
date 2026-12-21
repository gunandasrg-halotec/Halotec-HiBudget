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

  it('AMF menambah proyek tanpa produk Jurnal (K-16); kode #Client_Jenis_Nama_Tahun (K-59)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'PT. Semen Padang',
      projectType: 'Autogate',
      name: 'Autogate Terminal K',
      category: 'leads',
      revenueAccountId: akunPendapatan,
      jurnalProductName: '',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      code: '#PTSemenPadang_Autogate_TerminalK_2027',
      client: 'PT. Semen Padang',
      projectType: 'Autogate',
      category: 'leads',
      jurnalProductName: null,
      akun: { code: '4-40100' },
    });
    idProyek = res.body.id;
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: idProyek } });
    expect(audit.map((a) => a.action)).toEqual(['proyek.ditambah']);
  });

  it('kode ganda ditolak tanpa membedakan huruf besar-kecil dan menyebut kode yang bentrok', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'pt semen padang',
      projectType: 'Autogate',
      name: 'TERMINAL K',
      category: 'leads',
      revenueAccountId: akunPendapatan,
    });
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
    expect(res.body.pesan).toContain('#PTSemenPadang_Autogate_TerminalK_2027');
  });

  it('client atau nama tanpa huruf/angka ditolak; tahun pada kode dapat berbeda dari tahun anggaran', async () => {
    const amf = await masukSebagai(l, 'amf');
    const kosong = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: '...',
      projectType: 'Lainnya',
      name: 'Valid',
      category: 'leads',
      revenueAccountId: akunPendapatan,
    });
    expect(kosong.status).toBe(400);
    const tahun = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      tahun: 2025,
      client: 'JICT',
      projectType: 'Maintenance',
      name: 'JAGS',
      category: 'carry_over',
      revenueAccountId: akunPendapatan,
    });
    expect(tahun.status).toBe(201);
    expect(tahun.body.code).toBe('#JICT_Maintenance_JAGS_2025');
    expect(tahun.body.startYear).toBe(2025);
  });

  it('jenis proyek menentukan akun penjualan lewat pemetaan (konfigurasi); tanpa pemetaan ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const peta0 = await minta(l, amf.kuki).get('projects/types');
    expect(peta0.status).toBe(200);
    expect(peta0.body.jenis.map((j: { jenis: string }) => j.jenis)).toEqual([
      'Autogate',
      'BPA',
      'Maintenance',
      'M2M',
      'Lainnya',
    ]);
    const tanpa = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'JICT',
      projectType: 'BPA',
      name: 'Gudang B',
      category: 'leads',
    });
    expect(tanpa.status).toBe(422);
    expect(tanpa.body.pesan).toContain('belum diatur');
    const set = await minta(l, amf.kuki).put('projects/types/BPA', {
      revenueAccountId: akunPendapatan,
    });
    expect(set.status).toBe(200);
    expect(set.body.jenis.find((j: { jenis: string }) => j.jenis === 'BPA').akun.code).toBe(
      '4-40100',
    );
    const ok = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'JICT',
      projectType: 'BPA',
      name: 'Gudang B',
      category: 'leads',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.akun.code).toBe('4-40100');
    expect(ok.body.code).toBe('#JICT_BPA_GudangB_2027');
    const beban = await minta(l, amf.kuki).put('projects/types/BPA', {
      revenueAccountId: akunBeban,
    });
    expect(beban.status).toBe(422);
    expect(
      (
        await minta(l, (await masukSebagai(l, 'gaf')).kuki).put('projects/types/BPA', {
          revenueAccountId: akunPendapatan,
        })
      ).status,
    ).toBe(403);
    await minta(l, amf.kuki).put('projects/types/BPA', { revenueAccountId: null });
  });

  it('kode disusun ulang saat bagian kode diubah dan tercatat di Log Audit; bentrok ditolak', async () => {
    const amf = await masukSebagai(l, 'amf');
    const baru = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'Awal',
      projectType: 'M2M',
      name: 'Pilot',
      category: 'leads',
      revenueAccountId: akunPendapatan,
    });
    const idBaru = baru.body.id as string;
    const ubah = await minta(l, amf.kuki).patch(`projects/${idBaru}`, { client: 'Akhir' });
    expect(ubah.status).toBe(200);
    expect(ubah.body.code).toBe('#Akhir_M2M_Pilot_2027');
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idBaru, action: 'proyek.diubah' },
    });
    expect(audit.before).toMatchObject({ code: '#Awal_M2M_Pilot_2027' });
    expect(audit.after).toMatchObject({ code: '#Akhir_M2M_Pilot_2027' });
    const bentrok = await minta(l, amf.kuki).patch(`projects/${idBaru}`, {
      client: 'pt semen padang',
      projectType: 'Autogate',
      name: 'Terminal K',
    });
    expect(bentrok.status).toBe(409);
  });

  it('nomor urut lama tidak dipakai lagi; kode berikutnya mengikuti nama', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
      name: 'OOG Patimban',
      category: 'carry_over',
      revenueAccountId: akunPendapatan,
      jurnalProductName: 'OOG Patimban',
    });
    expect(res.body.code).toBe('#UJI_Lainnya_OOGPatimban_2027');
    expect(res.body.jurnalProductName).toBe('OOG Patimban');
  });

  it('akun proyek wajib akun pendapatan (ERR-04)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('projects', {
      year: 2027,
      client: 'UJI',
      projectType: 'Lainnya',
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
    const kode = res.body.proyek.map((p: { code: string }) => p.code);
    expect(kode).toContain('#PTSemenPadang_Autogate_TerminalK_2027');
    expect(kode).toContain('#UJI_Lainnya_OOGPatimban_2027');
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
          client: 'UJI',
          projectType: 'Lainnya',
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
      client: 'UJI',
      projectType: 'Lainnya',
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
