/** US-16 — nilai anggaran proyek ikut berpindah saat kategori diubah (FR-04a, BR-10, BR-11, K-26). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let autogate: string;
let idProyek: string;

const dua_belas = (jan: string, jul: string) =>
  Array.from({ length: 12 }, (_, i) => (i === 0 ? jan : i === 6 ? jul : '0'));

async function nilai(kategori: string, bulan: number): Promise<string> {
  const b = await l.prisma.barisAnggaranTahunan.findFirst({
    where: { accountId: autogate, category: kategori as never, month: bulan },
  });
  return (b?.amount ?? 0).toString();
}

async function totalPendapatan(): Promise<string> {
  const s = await l.prisma.barisAnggaranTahunan.aggregate({
    where: { accountId: autogate },
    _sum: { amount: true },
  });
  return s._sum.amount?.toFixed(2) ?? '0.00';
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  autogate = (
    await l.prisma.akun.create({
      data: { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
    })
  ).id;
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
  });

  const amf = await masukSebagai(l, 'amf');
  const api = minta(l, amf.kuki);
  await api.post('annual/2027/lines/add-account', { accountId: autogate });
  await api.patch('annual/2027/lines', {
    perubahan: [
      { accountId: autogate, category: 'leads', month: 1, amount: '300000000' },
      { accountId: autogate, category: 'leads', month: 7, amount: '500000000' },
      { accountId: autogate, category: 'contracted', month: 1, amount: '1000000000' },
    ],
  });
  const p = await api.post('projects', {
    year: 2027,
    name: 'Autogate Terminal K (tender)',
    category: 'leads',
    revenueAccountId: autogate,
  });
  idProyek = p.body.id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-16 nilai anggaran proyek', () => {
  it('proyek baru bernilai nol; ringkasan kategori dari tab Pendapatan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('projects?year=2027');
    expect(res.body.proyek[0]).toMatchObject({ nilai: '0.00' });
    const leads = res.body.ringkasan.find((r: { category: string }) => r.category === 'leads');
    expect(leads).toMatchObject({
      jumlahProyek: 1,
      nilaiProyek: '0.00',
      belumDirinci: '800000000.00',
      anggaranKategori: '800000000.00',
    });
  });

  it('AMF mengisi nilai proyek per bulan; diaudit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: dua_belas('200000000', '400000000'),
    });
    expect(res.status).toBe(200);
    expect(res.body.nilai).toBe('600000000.00');
    expect(res.body.bulan[6]).toBe('400000000.00');
    const daftar = await minta(l, amf.kuki).get('projects?year=2027');
    const leads = daftar.body.ringkasan.find((r: { category: string }) => r.category === 'leads');
    expect(leads).toMatchObject({ nilaiProyek: '600000000.00', belumDirinci: '200000000.00' });
    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idProyek, action: 'proyek.nilai_diubah' },
    });
    expect(audit.summary).toContain('0.00 → 600000000.00');
  });

  it('nilai proyek divalidasi: dua belas bulan, tidak negatif', async () => {
    const amf = await masukSebagai(l, 'amf');
    const pendek = await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: ['1'],
    });
    expect(pendek.status).toBe(400);
    const negatif = await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: dua_belas('-1', '0'),
    });
    expect(negatif.status).toBe(400);
  });

  it('peran tanpa hak master tidak dapat mengisi nilai proyek', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: dua_belas('1', '1'),
    });
    expect(res.status).toBe(403);
  });

  it('Leads → Berkontrak memindahkan nilai bulan per bulan; total tidak berubah', async () => {
    const sebelum = await totalPendapatan();
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'contracted',
    });
    expect(res.status).toBe(200);
    expect(await nilai('leads', 1)).toBe('100000000');
    expect(await nilai('leads', 7)).toBe('100000000');
    expect(await nilai('contracted', 1)).toBe('1200000000');
    expect(await nilai('contracted', 7)).toBe('400000000');
    expect(await totalPendapatan()).toBe(sebelum);

    const audit = await l.prisma.logAudit.findFirstOrThrow({
      where: { entityId: idProyek, action: 'proyek.kategori_diubah' },
    });
    expect(audit.after).toMatchObject({
      category: 'contracted',
      nilaiDipindah: '600000000.00',
      akun: '4-10000',
    });
    expect(audit.summary).toContain('ikut dipindahkan pada akun 4-10000');

    const daftar = await minta(l, amf.kuki).get('projects?year=2027');
    const kontrak = daftar.body.ringkasan.find(
      (r: { category: string }) => r.category === 'contracted',
    );
    expect(kontrak).toMatchObject({
      jumlahProyek: 1,
      nilaiProyek: '600000000.00',
      anggaranKategori: '1600000000.00',
      belumDirinci: '1000000000.00',
    });
  });

  it('memindahkan kembali mengembalikan nilai semula', async () => {
    const amf = await masukSebagai(l, 'amf');
    await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'leads',
    });
    expect(await nilai('leads', 1)).toBe('300000000');
    expect(await nilai('contracted', 1)).toBe('1000000000');
  });

  it('kategori yang belum punya baris dibuatkan barisnya (Committed Work)', async () => {
    const amf = await masukSebagai(l, 'amf');
    await l.prisma.barisAnggaranTahunan.deleteMany({
      where: { accountId: autogate, category: 'committed' },
    });
    await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'committed',
    });
    expect(await nilai('committed', 7)).toBe('400000000');
    expect(await nilai('leads', 7)).toBe('100000000');
  });

  it('dokumen yang diajukan mengunci nilai proyek (ERR-03)', async () => {
    await l.prisma.anggaranTahunan.updateMany({ data: { status: 'diajukan' } });
    await l.prisma.tahunAnggaran.updateMany({ data: { status: 'diajukan' } });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch(`projects/${idProyek}/budget`, {
      year: 2027,
      bulan: dua_belas('1', '1'),
    });
    expect(res.status).toBe(409);
    const kat = await minta(l, amf.kuki).patch(`projects/${idProyek}/category`, {
      year: 2027,
      category: 'leads',
    });
    expect(kat.status).toBe(409);
  });
});
