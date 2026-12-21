/**
 * US-98 — sinkron tag Jurnal ke realisasi per proyek (ENT-29, K-60, RUL-37).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { JURNAL_GATEWAY, type TransaksiBertag } from '../src/jurnal/gateway/antarmuka.js';
import { JurnalGatewayTiruan } from '../src/jurnal/gateway/tiruan.js';
import { SalinanRealisasiService } from '../src/realisasi/salinan.service.js';
import { AktualProyekService } from '../src/realisasi/aktual-proyek.service.js';
import { ProyekService } from '../src/proyek/proyek.service.js';
import { siapkanLingkungan, tutupLingkungan, type Lingkungan } from './bantu-e2e.js';

let l: Lingkungan;
let salinan: SalinanRealisasiService;
let laporan: AktualProyekService;
let gateway: JurnalGatewayTiruan;
let proyekService: ProyekService;
const HARI_INI = new Date(Date.UTC(2027, 2, 20, 5));
const D = (n: number) => new Prisma.Decimal(n);
const tgl = (b: number, h: number) => new Date(Date.UTC(2027, b - 1, h, 12));
const tx = (
  jenis: 'penjualan' | 'biaya',
  b: number,
  kodeAkun: string,
  jumlah: number,
  ...tags: string[]
): TransaksiBertag => ({
  jenis,
  tanggal: tgl(b, 5),
  kodeAkun,
  nomor: `N-${b}-${jumlah}`,
  jumlah: D(jumlah),
  tags,
});

const jalan = () => l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
const AKTOR = { id: '00000000-0000-4000-8000-000000000001', peran: 'sistem' } as never;

beforeAll(async () => {
  l = await siapkanLingkungan();
  salinan = l.app.get(SalinanRealisasiService);
  laporan = l.app.get(AktualProyekService);
  proyekService = l.app.get(ProyekService);
  gateway = l.app.get<JurnalGatewayTiruan>(JURNAL_GATEWAY);
  await l.prisma.akun.createMany({
    data: [
      { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
      { code: '5-10000', name: 'Purchasing', type: 'cogs' },
      { code: '6-56000', name: 'Office Rent Expense (MDN)', type: 'opex' },
    ],
  });
  const akun = await l.prisma.akun.findUniqueOrThrow({ where: { code: '4-10000' } });
  await l.prisma.proyek.createMany({
    data: [
      {
        code: '#Ancol_Autogate_Pintu_2027',
        name: 'Pintu',
        client: 'Ancol',
        projectType: 'Autogate',
        startYear: 2027,
        revenueAccountId: akun.id,
      },
      {
        code: '#Bsd_BPA_Gerbang_2027',
        name: 'Gerbang',
        client: 'Bsd',
        projectType: 'BPA',
        startYear: 2027,
        revenueAccountId: akun.id,
      },
    ],
  });
  await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

async function tarik() {
  const run = await jalan();
  return salinan.tarik(run.id, gateway, HARI_INI);
}

describe('US-98 realisasi per proyek dari tag Jurnal', () => {
  it('mencocokkan tag ke kode proyek tanpa membedakan huruf, mengabaikan tag lain', async () => {
    gateway.data.transaksiBertag = [
      tx('penjualan', 1, '4-10000', 1_000, '#ancol_autogate_pintu_2027'),
      tx('penjualan', 1, '4-10000', 500, '#Ancol_Autogate_Pintu_2027'),
      tx('biaya', 2, '5-10000', 300, '#Ancol_Autogate_Pintu_2027'),
      tx('biaya', 2, '6-56000', 50, '#Ancol_Autogate_Pintu_2027'),
      tx('biaya', 3, '5-10000', 70, '#Bsd_BPA_Gerbang_2027'),
      tx('biaya', 3, '6-56000', 20, '#Anton'), // tag non-proyek
      tx('biaya', 3, '6-56000', 10, '#Tak_Terdaftar_2027'),
    ];
    const hasil = await tarik();
    expect(hasil.counts.tagTakDikenal).toBe(2);

    const a = await l.prisma.aktualProyek.findMany({
      include: { proyek: true },
      orderBy: [{ month: 'asc' }, { kind: 'asc' }, { accountCode: 'asc' }],
    });
    const ancol = a.filter((x) => x.proyek.code === '#Ancol_Autogate_Pintu_2027');
    expect(ancol.map((x) => [x.month, x.kind, x.accountCode, Number(x.amount), x.txCount])).toEqual(
      [
        [1, 'penjualan', '4-10000', 1500, 2],
        [2, 'biaya', '5-10000', 300, 1],
        [2, 'biaya', '6-56000', 50, 1],
      ],
    );
    expect(a.filter((x) => x.proyek.code === '#Bsd_BPA_Gerbang_2027')).toHaveLength(1);

    const lap = await laporan.laporanTag(2027);
    expect(lap.belumTerdaftar).toBe(2);
    const anton = lap.baris.find((b) => b.tag === '#Anton')!;
    expect(anton.proyek).toBeNull();
    expect(anton.jumlahBiaya).toBe(1);
    const ancolBaris = lap.baris.find((b) => b.tag.toLowerCase().includes('ancol'))!;
    expect(ancolBaris.proyek?.code).toBe('#Ancol_Autogate_Pintu_2027');
    expect(ancolBaris.jumlahPenjualan).toBe(2);
    expect(ancolBaris.jumlahBiaya).toBe(2);
  });

  it('dua tag proyek pada satu transaksi: tag pertama menang dan dicatat sebagai temuan', async () => {
    gateway.data.transaksiBertag = [
      tx('penjualan', 1, '4-10000', 900, '#Bsd_BPA_Gerbang_2027', '#Ancol_Autogate_Pintu_2027'),
    ];
    const hasil = await tarik();
    expect(hasil.counts.tagGanda).toBe(1);
    const a = await l.prisma.aktualProyek.findMany({ include: { proyek: true } });
    expect(a).toHaveLength(1);
    expect(a[0]!.proyek.code).toBe('#Bsd_BPA_Gerbang_2027');
  });

  it('idempoten: sinkron ulang tidak menggandakan dan bulan yang hilang dikosongkan', async () => {
    gateway.data.transaksiBertag = [tx('penjualan', 2, '4-10000', 100, '#Bsd_BPA_Gerbang_2027')];
    await tarik();
    await tarik();
    const a = await l.prisma.aktualProyek.findMany();
    expect(a).toHaveLength(1);
    expect(Number(a[0]!.amount)).toBe(100);
    gateway.data.transaksiBertag = [];
    await tarik();
    expect(await l.prisma.aktualProyek.count()).toBe(0);
    expect(await l.prisma.tagJurnalTerlihat.count()).toBe(0);
  });

  it('kode proyek tidak dapat diubah setelah ada transaksi bertag', async () => {
    gateway.data.transaksiBertag = [tx('penjualan', 1, '4-10000', 100, '#Bsd_BPA_Gerbang_2027')];
    await tarik();
    const p = await l.prisma.proyek.findFirstOrThrow({ where: { client: 'Bsd' } });
    await expect(proyekService.ubah(p.id, { name: 'Gerbang Baru' }, AKTOR)).rejects.toMatchObject({
      status: 409,
    });
    // Mengubah hal yang tidak memengaruhi kode tetap boleh.
    const lain = await l.prisma.proyek.findFirstOrThrow({ where: { client: 'Ancol' } });
    // (proyek uji tanpa baris tahun, jadi pembacaan ulang di akhir bisa 404; yang dicek: bukan 409.)
    await proyekService.ubah(lain.id, { name: 'Pintu Baru' }, AKTOR).catch(() => undefined);
    const sesudah = await l.prisma.proyek.findUniqueOrThrow({ where: { id: lain.id } });
    expect(sesudah.code).toBe('#Ancol_Autogate_PintuBaru_2027');
  });

  it('sumber tidak tersedia: data lama tetap dan sinkron gagal utuh', async () => {
    gateway.gagalPada = 'transaksiBertag';
    gateway.data.transaksiBertag = [];
    const run = await jalan();
    await expect(salinan.tarik(run.id, gateway, HARI_INI)).rejects.toBeDefined();
    gateway.gagalPada = null;
    expect(await l.prisma.aktualProyek.count()).toBe(1);
  });

  it('US-99: daftar proyek memuat margin realisasi; proyek tanpa transaksi bertag tanpa margin', async () => {
    const thn = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year: 2027 } });
    const bsd = await l.prisma.proyek.findFirstOrThrow({ where: { client: 'Bsd' } });
    await l.prisma.proyekTahun.create({
      data: { projectId: bsd.id, fiscalYearId: thn.id, category: 'contracted' },
    });
    gateway.data.transaksiBertag = [
      tx('penjualan', 1, '4-10000', 1_000, '#Bsd_BPA_Gerbang_2027'),
      tx('biaya', 1, '5-10000', 300, '#Bsd_BPA_Gerbang_2027'),
      tx('biaya', 2, '6-56000', 100, '#Bsd_BPA_Gerbang_2027'),
    ];
    await tarik();
    const d = await proyekService.daftar(2027);
    const p = d.proyek.find((x) => x.id === bsd.id)!;
    expect(p.realisasi).toMatchObject({
      adaTransaksi: true,
      invoiceTanpaPpn: '1000.00',
      hppRealisasi: '300.00',
      biaya: '400.00',
      margin: '600.00',
      persen: 0.6,
    });
    const kat = d.ringkasan.find((k) => k.category === 'contracted')!;
    expect(kat.realisasi.margin).toBe('600.00');
    expect(d.ringkasan.find((k) => k.category === 'leads')!.realisasi.adaTransaksi).toBe(false);

    // Tanpa transaksi bertag: tidak ada margin (bukan 100% palsu).
    gateway.data.transaksiBertag = [];
    await tarik();
    const lagi = (await proyekService.daftar(2027)).proyek.find((x) => x.id === bsd.id)!;
    expect(lagi.realisasi.adaTransaksi).toBe(false);
    expect(lagi.realisasi.margin).toBeNull();
  });
});
