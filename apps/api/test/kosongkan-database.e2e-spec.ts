/**
 * Pengosongan database (go-live): data kerja dihapus, COA dan pengguna dipertahankan; periksa saja
 * tidak menulis; aman diulang; riwayat tak-dapat-diubah dipertahankan kecuali diminta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { masukSebagai, siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';
import {
  TABEL_DIHAPUS,
  TABEL_DIPERTAHANKAN,
  TABEL_RIWAYAT,
  cetakLaporan,
  kosongkanDatabase,
} from '../src/pemeliharaan/kosongkan-database.js';

let l: Lingkungan;

async function jumlah(tabel: string): Promise<number> {
  const r = await l.prisma.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) n FROM "${tabel}"`);
  return Number(r[0]!.n);
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  await masukSebagai(l, 'amf'); // memastikan pengguna, peran, dan sesi ada
  const akun = await l.prisma.akun.create({
    data: { code: '4-10000', name: 'Autogate Sales', type: 'revenue' },
  });
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  const d = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t.id, version: 1, status: 'draf', salesTarget: '100' },
  });
  await l.prisma.barisAnggaranTahunan.create({
    data: {
      annualBudgetId: d.id,
      accountId: akun.id,
      category: 'contracted',
      month: 1,
      amount: '5',
    },
  });
  const p = await l.prisma.proyek.create({
    data: { code: 'P-27-01', name: 'X', startYear: 2027, revenueAccountId: akun.id },
  });
  const pt = await l.prisma.proyekTahun.create({
    data: { projectId: p.id, fiscalYearId: t.id, category: 'contracted' },
  });
  await l.prisma.barisAnggaranProyek.create({
    data: { projectYearId: pt.id, month: 1, amount: '9' },
  });
  await l.prisma.logAudit.create({ data: { action: 'uji', entity: 'x', summary: 'uji' } });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('pengosongan database', () => {
  it('daftar tabel mencakup seluruh tabel publik (tidak ada yang terlewat)', async () => {
    const lap = await kosongkanDatabase(l.prisma, { tulis: false });
    expect(lap.takTerdaftar).toEqual([]);
    expect(lap.tabel.length).toBe(
      TABEL_DIHAPUS.length + TABEL_DIPERTAHANKAN.length + TABEL_RIWAYAT.length,
    );
  });

  it('periksa saja: melaporkan jumlah baris dan tidak menghapus apa pun', async () => {
    const lap = await kosongkanDatabase(l.prisma, { tulis: false });
    expect(lap.tabel.find((t) => t.tabel === 'annual_budget')).toMatchObject({
      sebelum: 1,
      nasib: 'dihapus',
    });
    expect(await jumlah('annual_budget')).toBe(1);
    expect(await jumlah('project')).toBe(1);
    expect(cetakLaporan(lap)).toContain('PERIKSA SAJA');
  });

  it('tulis: data kerja hilang; COA, pengguna, peran, sesi, dan audit utuh', async () => {
    const sebelum: Record<string, number> = {};
    for (const t of [...TABEL_DIPERTAHANKAN, ...TABEL_RIWAYAT]) sebelum[t] = await jumlah(t);
    expect(sebelum.user).toBeGreaterThan(0);
    expect(sebelum.account).toBeGreaterThan(0);

    await kosongkanDatabase(l.prisma, { tulis: true });
    for (const t of TABEL_DIHAPUS) expect(await jumlah(t), t).toBe(0);
    for (const t of [...TABEL_DIPERTAHANKAN, ...TABEL_RIWAYAT]) {
      expect(await jumlah(t), t).toBe(sebelum[t]);
    }
  });

  it('aman diulang pada database yang sudah kosong', async () => {
    const lap = await kosongkanDatabase(l.prisma, { tulis: true });
    expect(lap.tabel.filter((t) => t.nasib === 'dihapus').every((t) => t.sebelum === 0)).toBe(true);
  });

  it('termasuk riwayat: audit_log dan approval ikut dikosongkan', async () => {
    expect(await jumlah('audit_log')).toBeGreaterThan(0);
    await kosongkanDatabase(l.prisma, { tulis: true, termasukRiwayat: true });
    expect(await jumlah('audit_log')).toBe(0);
    expect(await jumlah('user')).toBeGreaterThan(0);
  });
});
