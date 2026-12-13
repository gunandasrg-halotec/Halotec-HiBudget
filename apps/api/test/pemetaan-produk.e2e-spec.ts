/**
 * US-52 — pemetaan produk Jurnal → proyek dan laporan yang belum terpetakan (SRS-I06, K-16).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JURNAL_GATEWAY } from '../src/jurnal/gateway/antarmuka.js';
import type { JurnalGatewayTiruan } from '../src/jurnal/gateway/tiruan.js';
import { SalinanRealisasiService } from '../src/realisasi/salinan.service.js';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let amf: Sesi;
let gaf: Sesi;
let idPggt: string;
let idBpa: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  await l.prisma.akun.createMany({
    data: [
      { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
      { code: '4-20000', name: 'BPA Sales', type: 'revenue' },
      { code: '4-30000', name: 'Maintenance Sales', type: 'revenue' },
    ],
  });
  const akun = await l.prisma.akun.findUniqueOrThrow({ where: { code: '4-10000' } });
  // Proyek lama hanya punya nama produk (US-15): dipetakan lewat nama saat sinkron.
  idPggt = (
    await l.prisma.proyek.create({
      data: {
        code: 'PGGT',
        name: 'Autogate PGGT',
        startYear: 2026,
        revenueAccountId: akun.id,
        jurnalProductName: 'Autogate PGGT',
      },
    })
  ).id;
  idBpa = (
    await l.prisma.proyek.create({
      data: { code: 'BPA', name: 'BPA Grobogan', startYear: 2026, revenueAccountId: akun.id },
    })
  ).id;
  await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
  const jalan = await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
  await l.app
    .get(SalinanRealisasiService)
    .tarik(
      jalan.id,
      l.app.get<JurnalGatewayTiruan>(JURNAL_GATEWAY),
      new Date(Date.UTC(2027, 2, 20, 5)),
    );
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-52 pemetaan produk → proyek', () => {
  it('sinkron memetakan lewat nama produk bila id belum terisi; sisanya tetap tersimpan', async () => {
    const inv = await l.prisma.realisasiInvoice.findMany({ orderBy: { number: 'asc' } });
    expect(inv).toHaveLength(5);
    expect(inv.filter((i) => i.projectId === idPggt)).toHaveLength(2);
    expect(inv.filter((i) => i.projectId === null)).toHaveLength(3);
  });

  it('laporan daftar produk belum terpetakan beserta jumlah dan total invoice', async () => {
    const res = await minta(l, gaf.kuki).get('sync/unmapped-products');
    expect(res.status).toBe(200);
    expect(res.body.jumlahInvoiceTakTerpetakan).toBe(3);
    const ids = res.body.takTerpetakan.map((x: { produkId: string }) => x.produkId).sort();
    expect(ids).toEqual(['P-BARU', 'P-BPA', 'P-MAINT']);
    const bpa = res.body.takTerpetakan.find((x: { produkId: string }) => x.produkId === 'P-BPA');
    expect(bpa.jumlahInvoice).toBe(1);
    expect(Number(bpa.totalInvoice)).toBe(450_000_000);
    expect(res.body.proyek.map((p: { kode: string }) => p.kode)).toEqual(['BPA', 'PGGT']);
  });

  it('hanya pemegang kelola_master yang memetakan (GAF 403)', async () => {
    const res = await minta(l, gaf.kuki)
      .post('sync/product-mapping')
      .send({ produkId: 'P-BPA', projectId: idBpa });
    expect(res.status).toBe(403);
  });

  it('memetakan langsung berlaku pada invoice tersalin dan tercatat di audit', async () => {
    const res = await minta(l, amf.kuki)
      .post('sync/product-mapping')
      .send({ produkId: 'P-BPA', projectId: idBpa });
    expect(res.status).toBe(200);
    expect(res.body.invoiceDiperbarui).toBe(1);
    const proyek = await l.prisma.proyek.findUniqueOrThrow({ where: { id: idBpa } });
    expect(proyek.jurnalProductId).toBe('P-BPA');
    expect(proyek.jurnalProductName).toBe('BPA Semen Grobogan');
    const lap = await minta(l, amf.kuki).get('sync/unmapped-products');
    expect(lap.body.jumlahInvoiceTakTerpetakan).toBe(2);
    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: idBpa, action: 'proyek.produk_dipetakan' },
    });
    expect(audit).toHaveLength(1);
  });

  it('satu produk hanya ke satu proyek (422) dan proyek tak dikenal 404', async () => {
    const dobel = await minta(l, amf.kuki)
      .post('sync/product-mapping')
      .send({ produkId: 'P-BPA', projectId: idPggt });
    expect(dobel.status).toBe(422);
    expect(dobel.body.kode).toBe('ERR-04');
    const tak = await minta(l, amf.kuki)
      .post('sync/product-mapping')
      .send({ produkId: 'P-BARU', projectId: '00000000-0000-4000-8000-000000000000' });
    expect(tak.status).toBe(404);
  });

  it('pemetaan dipakai sinkron berikutnya; melepas mengembalikan ke belum terpetakan', async () => {
    const jalan = await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
    await l.app
      .get(SalinanRealisasiService)
      .tarik(
        jalan.id,
        l.app.get<JurnalGatewayTiruan>(JURNAL_GATEWAY),
        new Date(Date.UTC(2027, 2, 20, 5)),
      );
    expect(await l.prisma.realisasiInvoice.count({ where: { projectId: idBpa } })).toBe(1);

    const lepas = await minta(l, amf.kuki).delete(`sync/product-mapping/${idBpa}`);
    expect(lepas.status).toBe(200);
    expect(lepas.body.invoiceDiperbarui).toBe(1);
    const lap = await minta(l, amf.kuki).get('sync/unmapped-products');
    expect(lap.body.jumlahInvoiceTakTerpetakan).toBe(3);
    expect(lap.body.takTerpetakan.map((x: { produkId: string }) => x.produkId)).toContain('P-BPA');
  });
});
