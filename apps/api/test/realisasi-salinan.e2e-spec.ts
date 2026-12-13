/**
 * US-49 — salinan realisasi `real_*` dari JurnalGateway (SRS-I04, SRS-I05, RUL-25, RUL-27).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JURNAL_GATEWAY } from '../src/jurnal/gateway/antarmuka.js';
import type { JurnalGatewayTiruan } from '../src/jurnal/gateway/tiruan.js';
import { SalinanRealisasiService } from '../src/realisasi/salinan.service.js';
import { siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';

let l: Lingkungan;
let salinan: SalinanRealisasiService;
let gateway: JurnalGatewayTiruan;
const HARI_INI = new Date(Date.UTC(2027, 2, 20, 5)); // 20 Mar 2027

async function jalan() {
  return l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
}

beforeAll(async () => {
  l = await siapkanLingkungan();
  salinan = l.app.get(SalinanRealisasiService);
  gateway = l.app.get<JurnalGatewayTiruan>(JURNAL_GATEWAY);
  await l.prisma.akun.createMany({
    data: [
      { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
      { code: '4-20000', name: 'BPA Sales', type: 'revenue' },
      { code: '4-30000', name: 'Maintenance Sales', type: 'revenue' },
      { code: '5-10000', name: 'Purchasing', type: 'cogs' },
      { code: '6-56000', name: 'Office Rent Expense (MDN)', type: 'opex' },
      { code: '6-66000', name: 'Office Rent Expense (JKT)', type: 'opex' },
      { code: '1-11200', name: 'Bank Mandiri - Rupiah Account', type: 'asset' },
      { code: '1-11400', name: 'Bank BNI - Rupiah Account', type: 'asset' },
    ],
  });
  const akun = await l.prisma.akun.findUniqueOrThrow({ where: { code: '4-10000' } });
  await l.prisma.proyek.create({
    data: {
      code: 'PGGT',
      name: 'Autogate PGGT',
      startYear: 2026,
      revenueAccountId: akun.id,
      jurnalProductId: 'P-AUTOGATE',
    },
  });
  const t27 = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
  await l.prisma.tahunAnggaran.create({ data: { year: 2028, status: 'penyusunan' } });
  await l.prisma.anggaranKasBulanan.createMany({
    data: [
      { fiscalYearId: t27.id, month: 1, status: 'ditutup' },
      { fiscalYearId: t27.id, month: 2, status: 'diajukan' },
      { fiscalYearId: t27.id, month: 3, status: 'disetujui' },
    ],
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-49 salinan realisasi', () => {
  it('menarik akrual, invoice, CAPEX, penerimaan dan saldo bank sesuai gerbang', async () => {
    const run = await jalan();
    const hasil = await salinan.tarik(run.id, gateway, HARI_INI);

    expect(hasil.tahunDiproses).toEqual([2027]);
    expect(hasil.tahunDilewati.map((x) => x.tahun)).toEqual([2028]);
    expect(hasil.tahunDilewati[0]!.sebab).toContain('setelah Berlaku');
    expect(hasil.counts.labaRugi).toBe(18);
    expect(hasil.counts.invoice).toBe(5);
    expect(hasil.counts.capex).toBe(2);
    // Februari diajukan → penerimaan dan saldo Februari tidak ditarik (BR-22)
    expect(hasil.counts.penerimaan).toBe(2); // 28 Jan dan 12 Mar
    const saldo = await l.prisma.realisasiSaldoBank.findMany();
    expect(saldo.map((s) => s.asOfDate.getUTCMonth() + 1).sort()).toEqual([1, 1, 3, 3]);
    const pay = await l.prisma.realisasiPenerimaan.findMany({ orderBy: { paidDate: 'asc' } });
    expect(pay.map((p) => p.invoiceNumber)).toEqual([
      'HI.001/GA/INV/I/2027',
      'HI.004/GA/INV/II/2027',
    ]);
    expect(pay.every((p) => p.source === 'mcp' && p.syncRunId === run.id)).toBe(true);
  });

  it('penerimaan menyimpan nomor invoice dan invoice terpetakan ke proyek (RUL-27, SRS-I06)', async () => {
    const inv = await l.prisma.realisasiInvoice.findMany({ include: { proyek: true } });
    const terpetakan = inv
      .filter((i) => i.projectId)
      .map((i) => i.number)
      .sort();
    expect(terpetakan).toEqual(['HI.001/GA/INV/I/2027', 'HI.003/GA/INV/II/2027']);
    const bpa = inv.find((i) => i.number === 'HI.002/GA/INV/I/2027')!;
    expect(bpa.projectId).toBeNull(); // tetap tersimpan walau belum terpetakan
    expect(bpa.jurnalProductId).toBe('P-BPA');
    expect(bpa.paidAmount.toFixed(0)).toBe('200000000');
    expect(bpa.customer).toBe('PT Semen Grobogan');
  });

  it('umur piutang/hutang menjadi potret per invoice dan per tagihan', async () => {
    const ar = await l.prisma.piutangTerbuka.findMany({ where: { source: 'mcp' } });
    expect(ar).toHaveLength(2);
    expect(ar.every((x) => x.granularity === 'invoice' && x.invoiceNumber)).toBe(true);
    const ap = await l.prisma.hutangTerbuka.findMany({ where: { source: 'mcp' } });
    expect(ap.map((x) => x.billNumber)).toEqual(['BILL-0091']);
  });

  it('idempoten: sinkron ulang mengganti, tidak menggandakan (SRS-I04)', async () => {
    const run = await jalan();
    await salinan.tarik(run.id, gateway, HARI_INI);
    expect(await l.prisma.realisasiAkunBulan.count()).toBe(18);
    expect(await l.prisma.realisasiInvoice.count()).toBe(5);
    expect(await l.prisma.realisasiPenerimaan.count()).toBe(2);
    expect(await l.prisma.realisasiSaldoBank.count()).toBe(4);
    expect(await l.prisma.realisasiCapex.count()).toBe(2);
    expect(await l.prisma.piutangTerbuka.count({ where: { source: 'mcp' } })).toBe(2);
    expect(await l.prisma.realisasiInvoice.count({ where: { syncRunId: run.id } })).toBe(5);
  });

  it('kegagalan di tengah penarikan tidak merusak data lama (SRS-I05)', async () => {
    const sebelum = await l.prisma.realisasiAkunBulan.count();
    gateway.gagalPada = 'saldoBank';
    const run = await jalan();
    await expect(salinan.tarik(run.id, gateway, HARI_INI)).rejects.toThrow();
    gateway.gagalPada = null;
    expect(await l.prisma.realisasiAkunBulan.count()).toBe(sebelum);
    expect(await l.prisma.realisasiInvoice.count({ where: { syncRunId: run.id } })).toBe(0);
  });

  it('menimpa data sumber lain pada periode yang sama (BR-28) dan menjaga bulan di luar periode', async () => {
    // Februari dibuka: penerimaan Februari ikut tertarik pada sinkron berikutnya
    const t27 = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year: 2027 } });
    await l.prisma.anggaranKasBulanan.update({
      where: { fiscalYearId_month: { fiscalYearId: t27.id, month: 2 } },
      data: { status: 'disetujui' },
    });
    const run = await jalan();
    const hasil = await salinan.tarik(run.id, gateway, HARI_INI);
    expect(hasil.counts.penerimaan).toBe(4);
    expect(await l.prisma.realisasiPenerimaan.count()).toBe(4);
  });

  it('MCP mati: tidak menulis apa pun dan melempar JurnalTidakTersedia', async () => {
    gateway.setTersedia(false);
    const run = await jalan();
    await expect(salinan.tarik(run.id, gateway, HARI_INI)).rejects.toThrow(/tidak tersedia/i);
    gateway.setTersedia(true);
    expect(await l.prisma.realisasiInvoice.count({ where: { syncRunId: run.id } })).toBe(0);
  });
});
