/**
 * Impor Daftar Akun (COA) dari berkas ekspor Jurnal — ENT-05, ENT-06, FR-02, BR-04.
 *
 * Memakai berkas nyata `DOCS/data/jurnal_chart_of_accounts_2026-12-12.xlsx` (197 akun).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

const BERKAS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../DOCS/data/jurnal_chart_of_accounts_2026-12-12.xlsx',
);
const ISI = readFileSync(BERKAS).toString('base64');

let l: Lingkungan;

beforeAll(async () => {
  l = await siapkanLingkungan();
  // Satu akun lama dengan nama usang, lokasi sudah diatur Admin, dan satu akun di luar berkas.
  await l.prisma.akun.create({
    data: { code: '6-14000', name: 'Nama Lama', type: 'opex', location: 'jakarta' },
  });
  await l.prisma.akun.create({
    data: { code: '6-99999', name: 'Akun Lama Terhapus Di Jurnal', type: 'opex' },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

async function berkasLain(baris: (string | number)[][]): Promise<string> {
  const buku = new ExcelJS.Workbook();
  const lembar = buku.addWorksheet('COA');
  lembar.addRow(['*NamaAkun', 'NomorAkun', 'Deskripsi', '*NomorKategori', 'NamaKategori']);
  for (const b of baris) lembar.addRow(b);
  return Buffer.from(await buku.xlsx.writeBuffer()).toString('base64');
}

describe('POST /accounts/import', () => {
  it('hanya pemegang hak sinkronisasi (GAF, AMF, Admin) yang boleh mengimpor', async () => {
    const ama = await masukSebagai(l, 'ama');
    const res = await minta(l, ama.kuki).post('accounts/import', { isi: ISI });
    expect(res.status).toBe(403);
  });

  it('pratinjau tidak menulis apa pun', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('accounts/import', { isi: ISI });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ diterapkan: false, jumlahAkun: 197, galat: [] });
    expect(res.body.akunBaru).toHaveLength(196);
    expect(res.body.akunBerubah).toEqual([
      expect.objectContaining({ kode: '6-14000', namaLama: 'Nama Lama' }),
    ]);
    expect(res.body.tidakDiBerkas).toEqual([
      { kode: '6-99999', nama: 'Akun Lama Terhapus Di Jurnal' },
    ]);
    expect(await l.prisma.akun.count()).toBe(2);
    expect(await l.prisma.kelompokAkun.count()).toBe(0);
  });

  it('menerapkan COA dalam satu transaksi, menjaga lokasi akun lama, dan mencatat audit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('accounts/import', { isi: ISI, terapkan: true });
    expect(res.status).toBe(200);
    expect(res.body.diterapkan).toBe(true);

    expect(await l.prisma.akun.count()).toBe(198);
    const lama = await l.prisma.akun.findUniqueOrThrow({ where: { code: '6-14000' } });
    expect(lama.location).toBe('jakarta');
    expect(lama.name).not.toBe('Nama Lama');
    expect(lama.syncedAt).not.toBeNull();
    // Akun di luar berkas dibiarkan, tidak dihapus.
    expect(await l.prisma.akun.findUnique({ where: { code: '6-99999' } })).not.toBeNull();

    // Kelompok punya anak → baris kelompok; baris tunggal tanpa anak → akun rinci.
    const pajak = await l.prisma.akun.findUniqueOrThrow({ where: { code: '5-40000' } });
    expect(pajak.isGroup).toBe(false);
    const hpp = await l.prisma.akun.findUniqueOrThrow({ where: { code: '5-00000' } });
    expect(hpp.isGroup).toBe(true);
    const gaji = await l.prisma.akun.findUniqueOrThrow({ where: { code: '5-30000' } });
    expect(gaji.isGroup).toBe(true);

    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { action: 'akun.coa_diimpor' },
    });
    expect(audit.summary).toContain('196 baru');

    // Daftar Akun langsung terisi.
    const daftar = await minta(l, amf.kuki).get('accounts');
    expect(daftar.body.akun.some((a: { code: string }) => a.code === '5-40000')).toBe(true);
    expect(daftar.body.sinkronTerakhir).not.toBeNull();
  });

  it('impor ulang berkas yang sama tidak mengubah apa pun', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).post('accounts/import', { isi: ISI });
    expect(res.body.akunBaru).toHaveLength(0);
    expect(res.body.akunBerubah).toHaveLength(0);
    expect(res.body.akunTetap).toBe(197);
  });

  it('menolak berkas yang bukan Excel atau bukan ekspor Daftar Akun', async () => {
    const adm = await masukSebagai(l, 'admin');
    const rusak = await minta(l, adm.kuki).post('accounts/import', {
      isi: Buffer.from('bukan excel').toString('base64'),
    });
    expect(rusak.status).toBe(400);
    expect(rusak.body.kode).toBe('ERR-01');

    const buku = new ExcelJS.Workbook();
    buku.addWorksheet('x').addRow(['Kode Akun', 'Nama Akun']);
    const lain = await minta(l, adm.kuki).post('accounts/import', {
      isi: Buffer.from(await buku.xlsx.writeBuffer()).toString('base64'),
    });
    expect(lain.status).toBe(400);
    expect(lain.body.pesan).toMatch(/bukan ekspor Daftar Akun/);
  });

  it('kode ganda menjadi galat; pratinjau menampilkannya dan penerapan ditolak', async () => {
    const adm = await masukSebagai(l, 'admin');
    const isi = await berkasLain([
      ['Beban Baru', '6-70100', '', 16, 'Beban'],
      ['Beban Ganda', '6-70100', '', 16, 'Beban'],
    ]);
    const pratinjau = await minta(l, adm.kuki).post('accounts/import', { isi });
    expect(pratinjau.status).toBe(200);
    expect(pratinjau.body.galat).toEqual(['Kode akun 6-70100 muncul lebih dari sekali.']);
    const terap = await minta(l, adm.kuki).post('accounts/import', { isi, terapkan: true });
    expect(terap.status).toBe(400);
    expect(await l.prisma.akun.findUnique({ where: { code: '6-70100' } })).toBeNull();
  });
});
