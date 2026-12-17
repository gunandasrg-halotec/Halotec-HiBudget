/** US-37 — rencana invoice B2 + rekonsiliasi kategori (API-20, API-18, ENT-19, RUL-12, FR-14e). */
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
let ptKontrak: string;
let ptLeads: string;
let ptLain: string;

const JALUR = 'annual/2027/cash/planned-invoices';

interface Kelompok {
  kunci: string;
  label: string;
  keterangan: string;
  total: string;
  bulan: string[];
  baris: { id: string; label: string; keterangan: string; refId: string; bulan: string[] }[];
  rekonsiliasi: { kategori: string; anggaran: string; rencana: string; selisih: string };
  pilihanProyek: { id: string; kode: string; nama: string }[];
}

async function b2(kuki: string[]) {
  const res = await minta(l, kuki).get('annual/2027/cash');
  expect(res.status).toBe(200);
  return {
    body: res.body,
    b2: res.body.bagian.find((b: { kode: string }) => b.kode === 'B2') as {
      baris: unknown[];
      kelompok: Kelompok[];
      total: string;
    },
  };
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  const akun = await l.prisma.akun.create({
    data: { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
  });
  const t27 = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: '0' },
  });
  const t28 = await l.prisma.tahunAnggaran.create({ data: { year: 2028, status: 'penyusunan' } });
  dokId = (
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
    })
  ).id;
  // Anggaran pendapatan: Berkontrak 300 jt (Jan 100 + Feb 200), Leads 50 jt.
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [
      {
        annualBudgetId: dokId,
        accountId: akun.id,
        category: 'contracted',
        month: 1,
        amount: '100000000',
      },
      {
        annualBudgetId: dokId,
        accountId: akun.id,
        category: 'contracted',
        month: 2,
        amount: '200000000',
      },
      {
        annualBudgetId: dokId,
        accountId: akun.id,
        category: 'leads',
        month: 3,
        amount: '50000000',
      },
    ],
  });
  // Aturan tagih Leads diubah ke bulan berjalan; Berkontrak memakai bawaan (nxt_w3).
  await l.prisma.aturanTagih.create({
    data: { fiscalYearId: t27.id, category: 'leads', timing: 'ini_w2' },
  });
  const proyek = (code: string, name: string) =>
    l.prisma.proyek.create({
      data: { code, name, startYear: 2027, revenueAccountId: akun.id },
    });
  const p1 = await proyek('P-27-01', 'Autogate Terminal K');
  const p2 = await proyek('P-27-02', 'Prospek Pelabuhan');
  ptKontrak = (
    await l.prisma.proyekTahun.create({
      data: { projectId: p1.id, fiscalYearId: t27.id, category: 'contracted' },
    })
  ).id;
  ptLeads = (
    await l.prisma.proyekTahun.create({
      data: { projectId: p2.id, fiscalYearId: t27.id, category: 'leads' },
    })
  ).id;
  ptLain = (
    await l.prisma.proyekTahun.create({
      data: { projectId: p2.id, fiscalYearId: t28.id, category: 'contracted' },
    })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-20 rencana invoice (US-37)', () => {
  let idInvoice: string;

  it('API-18 tanpa rencana: empat kelompok B2 berurutan dengan selisih RUL-12', async () => {
    const amf = await masukSebagai(l, 'amf');
    const { b2: b } = await b2(amf.kuki);
    expect(b.baris).toEqual([]);
    expect(b.kelompok.map((k) => [k.kunci, k.label])).toEqual([
      ['carry_over', 'Carry Over'],
      ['contracted', 'Berkontrak'],
      ['committed', 'Committed Work'],
      ['leads', 'Leads'],
    ]);
    const kontrak = b.kelompok[1]!;
    expect(kontrak.rekonsiliasi).toEqual({
      kategori: 'contracted',
      anggaran: '300000000.00',
      rencana: '0.00',
      selisih: '-300000000.00',
    });
    expect(kontrak.keterangan).toBe(
      'Target penjualan 300.000.000 · nilai invoice direncanakan 0 · selisih -300.000.000',
    );
    expect(kontrak.pilihanProyek).toEqual([
      { id: ptKontrak, kode: 'P-27-01', nama: 'Autogate Terminal K' },
    ]);
    expect(b.kelompok[0]!.keterangan).toContain('✓');
  });

  it('AMF menambah rencana invoice; jadwal awal = bulan terbit + aturan tagih bawaan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post(JALUR, {
      category: 'contracted',
      number: 'HI.100/GA/INV/III/2027',
      issueMonth: 3,
      amount: '300000000',
      projectYearId: ptKontrak,
    });
    expect(res.status).toBe(201);
    idInvoice = res.body.id;
    expect(res.body.bulan[3]).toBe('300000000.00');
    expect(res.body.bulan.filter((v: string) => v !== '0.00')).toHaveLength(1);

    const { b2: b, body } = await b2(amf.kuki);
    const kontrak = b.kelompok.find((k) => k.kunci === 'contracted')!;
    expect(kontrak.baris).toHaveLength(1);
    expect(kontrak.baris[0]).toMatchObject({
      refId: idInvoice,
      label: 'HI.100/GA/INV/III/2027 · Autogate Terminal K',
      keterangan: 'Rencana invoice · nilai 300.000.000 · terbit Mar 2027',
      dapatDiisi: true,
    });
    expect(kontrak.total).toBe('300000000.00');
    expect(kontrak.rekonsiliasi.selisih).toBe('0.00');
    expect(kontrak.keterangan).toBe(
      'Target penjualan 300.000.000 · nilai invoice direncanakan 300.000.000 ✓',
    );
    expect(b.total).toBe('300000000.00');
    expect(body.penerimaan.bulan[3]).toBe('300000000.00');

    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: idInvoice, action: 'kas_tahunan.rencana_invoice_ditambah' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.summary).toContain('HI.100/GA/INV/III/2027');
  });

  it('aturan tagih tersimpan dipakai; invoice Desember dengan nxt_ tidak terjadwal', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const leads = await m.post(JALUR, {
      category: 'leads',
      number: 'L-01',
      issueMonth: 5,
      amount: '20000000',
      projectYearId: ptLeads,
    });
    expect(leads.status).toBe(201);
    expect(leads.body.bulan[4]).toBe('20000000.00');

    const des = await m.post(JALUR, {
      category: 'contracted',
      number: 'K-DES',
      issueMonth: 12,
      amount: '10000000',
    });
    expect(des.status).toBe(201);
    expect(des.body.bulan.every((v: string) => v === '0.00')).toBe(true);

    const { b2: b } = await b2(amf.kuki);
    const kontrak = b.kelompok.find((k) => k.kunci === 'contracted')!;
    expect(kontrak.baris.map((x) => x.label)).toEqual([
      'HI.100/GA/INV/III/2027 · Autogate Terminal K',
      'K-DES',
    ]);
    expect(kontrak.rekonsiliasi.selisih).toBe('10000000.00');
    expect(kontrak.keterangan).toContain('· selisih 10.000.000');
    const l2 = b.kelompok.find((k) => k.kunci === 'leads')!;
    expect(l2.rekonsiliasi).toMatchObject({ rencana: '20000000.00', selisih: '-30000000.00' });
  });

  it('nomor kembar ditolak 409', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post(JALUR, {
      category: 'leads',
      number: 'hi.100/ga/inv/iii/2027',
      issueMonth: 1,
      amount: '1',
    });
    expect(res.status).toBe(409);
  });

  it('proyek lain kategori atau lain tahun ditolak 400; isian tak sah ditolak 400', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const dasar = { category: 'contracted', number: 'X-1', issueMonth: 1, amount: '1' };
    expect((await m.post(JALUR, { ...dasar, projectYearId: ptLeads })).status).toBe(400);
    expect((await m.post(JALUR, { ...dasar, projectYearId: ptLain })).status).toBe(400);
    expect((await m.post(JALUR, { ...dasar, amount: '0' })).status).toBe(400);
    expect((await m.post(JALUR, { ...dasar, amount: '-5' })).status).toBe(400);
    expect((await m.post(JALUR, { ...dasar, issueMonth: 13 })).status).toBe(400);
    expect((await m.post(JALUR, { ...dasar, number: '  ' })).status).toBe(400);
    expect(await l.prisma.rencanaInvoice.count({ where: { number: 'X-1' } })).toBe(0);
  });

  it('GAF dan staf ditolak 403', async () => {
    for (const [peran, cakupan] of [
      ['gaf', 'all'],
      ['staff_mdn', 'medan'],
    ] as const) {
      const u = await masukSebagai(l, peran, cakupan);
      const m = minta(l, u.kuki);
      expect(
        (await m.post(JALUR, { category: 'leads', number: 'G-1', issueMonth: 1, amount: '1' }))
          .status,
      ).toBe(403);
      expect((await m.delete(`${JALUR}/${idInvoice}`)).status).toBe(403);
    }
  });

  it('dokumen diajukan menolak tambah dan hapus (409)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'diajukan' } });
    expect(
      (await m.post(JALUR, { category: 'leads', number: 'D-1', issueMonth: 1, amount: '1' }))
        .status,
    ).toBe(409);
    expect((await m.delete(`${JALUR}/${idInvoice}`)).status).toBe(409);
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'draf' } });
  });

  it('hapus rencana invoice menghapus baris B2-nya dan tercatat di audit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const res = await m.delete(`${JALUR}/${idInvoice}`);
    expect(res.status).toBe(204);
    expect(
      await l.prisma.barisKasTahunan.count({
        where: { refType: 'planned_invoice', refId: idInvoice },
      }),
    ).toBe(0);
    const { b2: b } = await b2(amf.kuki);
    const kontrak = b.kelompok.find((k) => k.kunci === 'contracted')!;
    expect(kontrak.baris.map((x) => x.label)).toEqual(['K-DES']);
    expect(kontrak.rekonsiliasi.rencana).toBe('10000000.00');

    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: idInvoice, action: 'kas_tahunan.rencana_invoice_dihapus' },
    });
    expect(audit).toHaveLength(1);
    expect((await m.delete(`${JALUR}/${idInvoice}`)).status).toBe(404);
  });

  it('penyesuaian setelah Berlaku ditandai di audit', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'berlaku' } });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post(JALUR, {
      category: 'committed',
      number: 'C-1',
      issueMonth: 2,
      amount: '5000000',
    });
    expect(res.status).toBe(201);
    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: res.body.id, action: 'kas_tahunan.rencana_invoice_ditambah' },
    });
    expect(audit!.summary).toContain('setelah Berlaku');
  });
});
