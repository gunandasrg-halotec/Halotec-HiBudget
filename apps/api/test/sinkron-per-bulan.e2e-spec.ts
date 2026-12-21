/**
 * PB-02 (K-39, SRS-I12, SRS-I04) — sinkron MCP dan impor CSV hanya mengganti bulan yang datanya
 * benar-benar diterima; bulan lain tetap utuh beserta `source` dan `sync_run_id`-nya.
 */
import { Prisma, SumberData } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JurnalGateway } from '../src/jurnal/gateway/antarmuka.js';
import type { RealisasiBulanan } from '../src/jurnal/tipe.js';
import { SalinanRealisasiService } from '../src/realisasi/salinan.service.js';
import { siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';

let l: Lingkungan;
let salinan: SalinanRealisasiService;
const D = (v: number) => new Prisma.Decimal(v);
const tgl = (s: string) => new Date(`${s}T00:00:00Z`);
/** Pertengahan 2027: tahun 2026 penuh dan Januari–Juni 2027 boleh ditarik. */
const HARI_INI = new Date('2027-06-15T05:00:00Z');

interface Isi {
  labaRugi?: (RealisasiBulanan & { tahun: number })[];
  invoice?: { nomor: string; tanggal: string; jumlah: number }[];
  aset?: { nama: string; tanggal: string; jumlah: number }[];
}

/** Sumber tiruan yang hanya mengembalikan `isi` (bulan lain tidak dikembalikan). */
function sumber(isi: Isi): JurnalGateway {
  return {
    nama: 'tiruan',
    periksaKetersediaan: async () => undefined,
    daftarAkun: async () => [],
    labaRugiBulanan: async (tahun, dari, sampai) =>
      (isi.labaRugi ?? [])
        .filter((x) => x.tahun === tahun && x.bulan >= dari && x.bulan <= sampai)
        .map(({ kodeAkun, bulan, jumlah }) => ({ kodeAkun, bulan, jumlah })),
    invoicePenjualan: async (dari, sampai) =>
      (isi.invoice ?? [])
        .filter((i) => tgl(i.tanggal) >= dari && tgl(i.tanggal) <= sampai)
        .map((i) => ({
          nomor: i.nomor,
          tanggalTerbit: tgl(i.tanggal),
          jumlah: D(i.jumlah),
          terbayar: D(0),
          pelanggan: null,
          kodeAkun: null,
          produkId: null,
          produkNama: null,
        })),
    penerimaanPembayaran: async () => [],
    saldoBank: async () => [],
    perolehanAset: async (dari, sampai) =>
      (isi.aset ?? [])
        .filter((a) => tgl(a.tanggal) >= dari && tgl(a.tanggal) <= sampai)
        .map((a) => ({
          nama: a.nama,
          tanggalPerolehan: tgl(a.tanggal),
          jumlah: D(a.jumlah),
          kodeAkun: null,
        })),
    transaksiBertag: async () => [],
    umurPiutang: async () => [],
    umurHutang: async () => [],
    daftarProduk: async () => [],
  } as unknown as JurnalGateway;
}

const lr = (tahun: number, bulan: number, jumlah: number) => ({
  kodeAkun: '6-56000',
  tahun,
  bulan,
  jumlah: D(jumlah),
});

async function jalankan(
  s: SumberData,
  isi: Isi,
  opsi: { dariBulan?: number; sampaiBulan?: number; tahun?: number } = {},
) {
  const run = await l.prisma.sinkronisasiRun.create({ data: { source: s } });
  await salinan.tarik(run.id, sumber(isi), HARI_INI, {
    sumber: s,
    tanpaUmur: true,
    ...opsi,
  });
  return run.id;
}

const akunBulan = (tahun: number) =>
  l.prisma.realisasiAkunBulan.findMany({
    where: { tahun: { year: tahun } },
    orderBy: { month: 'asc' },
  });

beforeAll(async () => {
  l = await siapkanLingkungan();
  salinan = l.app.get(SalinanRealisasiService);
  await l.prisma.akun.create({ data: { code: '6-56000', name: 'Sewa', type: 'opex' } });
  await l.prisma.tahunAnggaran.createMany({
    data: [
      { year: 2026, status: 'berlaku' },
      { year: 2027, status: 'berlaku' },
    ],
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('PB-02 sinkron hanya mengganti bulan yang diterima', () => {
  it('sinkron yang hanya memuat 2027 tidak menyentuh realisasi 2026 hasil impor CSV', async () => {
    const runCsv = await jalankan(
      SumberData.csv,
      {
        labaRugi: [lr(2026, 1, 100), lr(2026, 2, 200), lr(2026, 3, 300)],
        invoice: [{ nomor: 'INV-2026-1', tanggal: '2026-02-10', jumlah: 1000 }],
        aset: [{ nama: 'Laptop', tanggal: '2026-03-05', jumlah: 5000 }],
      },
      { tahun: 2026 },
    );
    const runMcp = await jalankan(SumberData.mcp, {
      labaRugi: [lr(2027, 1, 111), lr(2027, 2, 222)],
    });

    const r26 = await akunBulan(2026);
    expect(r26.map((x) => [x.month, Number(x.amount)])).toEqual([
      [1, 100],
      [2, 200],
      [3, 300],
    ]);
    expect(r26.every((x) => x.source === SumberData.csv && x.syncRunId === runCsv)).toBe(true);
    const inv = await l.prisma.realisasiInvoice.findMany();
    expect(inv).toHaveLength(1);
    expect(inv[0]).toMatchObject({ source: SumberData.csv, syncRunId: runCsv });
    const capex = await l.prisma.realisasiCapex.findMany();
    expect(capex).toHaveLength(1);
    expect(capex[0]).toMatchObject({ source: SumberData.csv, syncRunId: runCsv });

    const r27 = await akunBulan(2027);
    expect(r27.map((x) => x.month)).toEqual([1, 2]);
    expect(r27.every((x) => x.source === SumberData.mcp && x.syncRunId === runMcp)).toBe(true);
  });

  it('impor Januari–Maret tidak menyentuh April, dan bulan tanpa data dalam rentang tetap utuh', async () => {
    const runMcp = await jalankan(
      SumberData.mcp,
      {
        labaRugi: [lr(2026, 2, 250), lr(2026, 4, 400)],
        invoice: [{ nomor: 'INV-2026-4', tanggal: '2026-04-02', jumlah: 4000 }],
      },
      { tahun: 2026 },
    );
    // Februari dan April kini milik mcp (sumber terakhir menjadi pemilik, tanpa prioritas).
    const runCsv = await jalankan(
      SumberData.csv,
      { labaRugi: [lr(2026, 1, 101), lr(2026, 3, 301)] },
      { tahun: 2026, dariBulan: 1, sampaiBulan: 3 },
    );

    const r = await akunBulan(2026);
    const peta = new Map(r.map((x) => [x.month, x]));
    expect(Number(peta.get(1)!.amount)).toBe(101);
    expect(peta.get(1)).toMatchObject({ source: SumberData.csv, syncRunId: runCsv });
    expect(Number(peta.get(3)!.amount)).toBe(301);
    expect(peta.get(3)).toMatchObject({ source: SumberData.csv, syncRunId: runCsv });
    // Februari tidak dikirim CSV: tetap utuh milik mcp.
    expect(Number(peta.get(2)!.amount)).toBe(250);
    expect(peta.get(2)).toMatchObject({ source: SumberData.mcp, syncRunId: runMcp });
    // April di luar rentang impor.
    expect(Number(peta.get(4)!.amount)).toBe(400);
    expect(peta.get(4)).toMatchObject({ source: SumberData.mcp, syncRunId: runMcp });
    const inv = await l.prisma.realisasiInvoice.findMany({ where: { number: 'INV-2026-4' } });
    expect(inv).toHaveLength(1);
    expect(inv[0]).toMatchObject({ source: SumberData.mcp, syncRunId: runMcp });
  });

  it('mengirim ulang bulan yang sama mengganti, bukan menggandakan (SRS-I04)', async () => {
    await jalankan(SumberData.mcp, { labaRugi: [lr(2027, 1, 999)] });
    const r27 = await akunBulan(2027);
    expect(r27.map((x) => [x.month, Number(x.amount)])).toEqual([
      [1, 999],
      [2, 222],
    ]);
  });
});
