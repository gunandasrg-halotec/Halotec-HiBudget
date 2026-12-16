/**
 * US-77 — sinkronisasi realisasi lewat JurnalGatewayMcp ke server MCP palsu lokal.
 * Uji ini tidak pernah memanggil server MCP produksi (alamat dan token hanya milik server palsu).
 */
import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { JURNAL_GATEWAY } from '../src/jurnal/gateway/antarmuka.js';
import { JurnalGatewayMcp } from '../src/jurnal/gateway/mcp.js';
import { SalinanRealisasiService } from '../src/realisasi/salinan.service.js';
import { SinkronisasiService } from '../src/sinkronisasi/sinkronisasi.service.js';
import {
  asetMekari,
  bukuBesarNov2026,
  invoiceNov2026,
  pembayaranNov2026,
  produkMekari,
  tagihanMekari,
} from './support/fixture-mekari.js';
import { ServerMcpPalsu } from './support/server-mcp-palsu.js';
import { siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';

const TOKEN = 'token-e2e-sinkron-mcp-5551212';
const HARI_INI = new Date(Date.UTC(2026, 11, 16, 5)); // 16 Des 2026

let l: Lingkungan;
let server: ServerMcpPalsu;
let salinan: SalinanRealisasiService;
let sinkron: SinkronisasiService;

const bulanKosong = { general_ledger: { report: { accounts: [] } } };

beforeAll(async () => {
  server = new ServerMcpPalsu(TOKEN);
  process.env.MCP_JURNAL_URL = await server.mulai();
  process.env.MCP_JURNAL_TOKEN = TOKEN;
  process.env.JURNAL_SUMBER = 'mcp';
  server.jawaban = {
    companies_active: { company: { name: 'PT Contoh' } },
    accounts_list: {
      accounts: [
        { number: '1-11000', name: 'Cash & Bank', is_parent: true },
        { number: '1-11200', name: 'Bank Contoh A', is_parent: false },
        { number: '1-11400', name: 'Bank Contoh B', is_parent: false },
        { number: '4-10000', name: 'Autogate System Sales', is_parent: false },
        { number: '6-56000', name: 'Biaya Contoh', is_parent: false },
      ],
      total_count: 5,
    },
    products_list: { products: produkMekari, total_pages: 1 },
    general_ledger_get_api_v1_general_ledger: (a) =>
      a.start_date === '01/11/2026' ? bukuBesarNov2026 : bulanKosong,
    sales_invoices_list: { sales_invoices: invoiceNov2026, total_pages: 1 },
    receive_payments_list: { receive_payments: pembayaranNov2026, total_pages: 1 },
    asset_asset_managements: { assets: asetMekari, total_pages: 1, total_count: 2 },
    purchase_invoices_list: { purchase_invoices: tagihanMekari, total_pages: 1 },
  };

  l = await siapkanLingkungan();
  salinan = l.app.get(SalinanRealisasiService);
  sinkron = l.app.get(SinkronisasiService);
  await l.prisma.akun.createMany({
    data: [
      { code: '1-11200', name: 'Bank Contoh A', type: 'asset' },
      { code: '1-11400', name: 'Bank Contoh B', type: 'asset' },
      { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
      { code: '6-56000', name: 'Biaya Contoh', type: 'opex' },
    ],
  });
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'berlaku' } });
  await l.prisma.anggaranKasBulanan.create({
    data: { fiscalYearId: t.id, month: 11, status: 'disetujui' },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
  await server?.henti();
  delete process.env.MCP_JURNAL_URL;
  delete process.env.MCP_JURNAL_TOKEN;
  delete process.env.JURNAL_SUMBER;
});

describe('US-77 sinkron lewat MCP palsu', () => {
  it('memakai JurnalGatewayMcp dan hanya memanggil tool baca dengan token', async () => {
    expect(l.app.get(JURNAL_GATEWAY)).toBeInstanceOf(JurnalGatewayMcp);
  });

  it('menarik realisasi November 2026 ke tabel real_*', async () => {
    const run = await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
    const hasil = await salinan.tarik(run.id, l.app.get(JURNAL_GATEWAY), HARI_INI);
    expect(hasil.tahunDiproses).toEqual([2026]);

    const lr = await l.prisma.realisasiAkunBulan.findMany({ include: { akun: true } });
    const per = Object.fromEntries(
      lr.map((x) => [`${x.akun.code}|${x.month}`, x.amount.toString()]),
    );
    expect(per).toEqual({ '4-10000|11': '90000000', '6-56000|11': '1701234.5' });

    const inv = await l.prisma.realisasiInvoice.findMany({ orderBy: { number: 'asc' } });
    expect(inv.map((i) => [i.number, i.amount.toString(), i.paidAmount.toString()])).toEqual([
      ['INV.001/XI/2026', '111000000', '111000000'],
      ['INV.002/XI/2026', '333333333.33', '233333333.33'],
      ['INV.003/XI/2026', '5000000', '0'],
      ['INV.005/X/2026', '1000', '0'],
    ]);
    expect(
      (await l.prisma.realisasiPenerimaan.findMany()).map((p) => p.amount.toString()).sort(),
    ).toEqual(['111000000', '233333333.33']);
    expect(await l.prisma.realisasiSaldoBank.count()).toBe(2);
    expect(
      (await l.prisma.realisasiPengeluaranKas.findMany()).map((p) => p.amount.toString()).sort(),
    ).toEqual(['1700000', '7082228.8']);
    expect(await l.prisma.realisasiCapex.count()).toBe(2);
    expect(hasil.counts.piutang).toBe(3);
    expect(hasil.counts.hutang).toBe(1);
  });

  it('semua panggilan membawa token, berupa tool baca, dan berurutan', () => {
    const tool = new Set(server.panggilan.map((p) => p.tool));
    expect([...tool].sort()).toEqual(
      [
        'accounts_list',
        'asset_asset_managements',
        'companies_active',
        'general_ledger_get_api_v1_general_ledger',
        'products_list',
        'purchase_invoices_list',
        'receive_payments_list',
        'sales_invoices_list',
      ].sort(),
    );
    expect(server.panggilan.every((p) => p.authorization === `Bearer ${TOKEN}`)).toBe(true);
  });

  it('kegagalan satu jenis data menggagalkan run tanpa menghapus data lama (SRS-I05)', async () => {
    const sebelum = await l.prisma.realisasiInvoice.count();
    server.gangguan = (tool) => (tool === 'receive_payments_list' ? { http: 500 } : undefined);
    const run = await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
    await sinkron.jalankan(run.id, HARI_INI);
    server.gangguan = () => undefined;

    const r = await l.prisma.sinkronisasiRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(r.status).toBe('gagal');
    expect(r.error).toBeTruthy();
    expect(r.error).not.toContain(TOKEN);
    expect(r.error).not.toMatch(/https?:|MCP_JURNAL/);
    expect(await l.prisma.realisasiInvoice.count()).toBe(sebelum);
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: run.id } });
    expect(JSON.stringify(audit)).not.toContain(TOKEN);
  });
});

describe('US-78 ketersediaan dan pesan', () => {
  it('layar mendapat pesan pengguna, log server membedakan token salah dari galat sumber', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const tersedia = await sinkron.status();
    expect(tersedia.tersedia).toBe(true);

    const asli = server.token;
    server.token = 'token-lain-000000000';
    const salah = await sinkron.status();
    server.token = asli;
    expect(salah.tersedia).toBe(false);
    expect(salah.pesanTakTersedia).toMatch(/Akses ke Mekari Jurnal ditolak/);
    expect(salah.pesanTakTersedia).not.toMatch(/MCP_JURNAL|https?:|token|404/i);

    server.gangguan = () => ({ http: 503 });
    const mati = await sinkron.status();
    server.gangguan = () => undefined;
    expect(mati.pesanTakTersedia).toMatch(/galat/i);

    const log = warn.mock.calls.map((c) => String(c[0])).join('\n');
    expect(log).toContain('[token_salah]');
    expect(log).toContain('[galat_sumber]');
    expect(log).not.toContain(TOKEN);
    warn.mockRestore();

    // pulih: status kembali tersedia
    expect((await sinkron.status()).tersedia).toBe(true);
  });
});
