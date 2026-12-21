// US-47 — tiruan `JurnalGateway` untuk pengembangan dan pengujian (RSK-01).
// Data contoh 2027 dibangun dari akun yang ada pada COA Jurnal HALOTEC.
import { Prisma } from '@prisma/client';
import {
  JurnalTidakTersedia,
  type HutangTagihan,
  type InvoicePenjualan,
  type JurnalGateway,
  type PerolehanAset,
  type PiutangInvoice,
  type ProdukJurnal,
  type TransaksiBertag,
} from './antarmuka.js';
import type { PengeluaranKasHarian } from '../pengeluaran-kas.js';
import type { AkunJurnal, PenerimaanJurnal, RealisasiBulanan, SaldoBankBulanan } from '../tipe.js';

export interface DataTiruan {
  akun: AkunJurnal[];
  labaRugi: { tahun: number; data: RealisasiBulanan[] }[];
  invoice: InvoicePenjualan[];
  penerimaan: PenerimaanJurnal[];
  pengeluaranKas?: PengeluaranKasHarian[];
  transaksiBertag?: TransaksiBertag[];
  saldoBank: { tahun: number; data: SaldoBankBulanan[] }[];
  aset: PerolehanAset[];
  piutang: PiutangInvoice[];
  hutang: HutangTagihan[];
  produk: ProdukJurnal[];
}

const D = (n: number | string) => new Prisma.Decimal(n);
const tgl = (t: number, b: number, h: number) => new Date(Date.UTC(t, b - 1, h, 12));

/** Data contoh 2027: Januari–Maret, cukup untuk memperagakan sinkron, gerbang, dan pemetaan. */
export function dataContoh2027(): DataTiruan {
  const T = 2027;
  const labaRugi: RealisasiBulanan[] = [];
  const tarif: Record<string, number> = {
    '4-10000': 900_000_000,
    '4-20000': 450_000_000,
    '4-30000': 120_000_000,
    '5-10000': -380_000_000,
    '6-56000': -12_000_000,
    '6-66000': -15_000_000,
  };
  for (const [kode, dasar] of Object.entries(tarif)) {
    for (let b = 1; b <= 3; b++) {
      labaRugi.push({ kodeAkun: kode, bulan: b, jumlah: D(Math.abs(dasar) + b * 1_000_000) });
    }
  }
  const invoice: InvoicePenjualan[] = [
    inv(
      'HI.001/GA/INV/I/2027',
      tgl(T, 1, 8),
      'PT Pelindo',
      '4-10000',
      'P-AUTOGATE',
      'Autogate PGGT',
      600_000_000,
      600_000_000,
    ),
    inv(
      'HI.002/GA/INV/I/2027',
      tgl(T, 1, 20),
      'PT Semen Grobogan',
      '4-20000',
      'P-BPA',
      'BPA Semen Grobogan',
      450_000_000,
      200_000_000,
    ),
    inv(
      'HI.003/GA/INV/II/2027',
      tgl(T, 2, 10),
      'PT Pelindo',
      '4-10000',
      'P-AUTOGATE',
      'Autogate PGGT',
      300_000_000,
      0,
    ),
    inv(
      'HI.004/GA/INV/II/2027',
      tgl(T, 2, 25),
      'PT Kerry',
      '4-30000',
      'P-MAINT',
      'Pemeliharaan Tahunan',
      120_000_000,
      120_000_000,
    ),
    inv(
      'HI.005/GA/INV/III/2027',
      tgl(T, 3, 5),
      'PT Pelindo',
      '4-10000',
      'P-BARU',
      'Produk Baru Belum Dipetakan',
      80_000_000,
      0,
    ),
  ];
  const penerimaan: PenerimaanJurnal[] = [
    {
      tanggalBayar: tgl(T, 1, 28),
      nomorInvoice: 'HI.001/GA/INV/I/2027',
      jumlah: D(600_000_000),
      rekening: '1-11200',
    },
    {
      tanggalBayar: tgl(T, 2, 14),
      nomorInvoice: 'HI.002/GA/INV/I/2027',
      jumlah: D(200_000_000),
      rekening: '1-11200',
    },
    {
      tanggalBayar: tgl(T, 2, 20),
      nomorInvoice: 'HI.067/GA/INV/VIII/2026',
      jumlah: D(150_000_000),
      rekening: '1-11400',
    },
    {
      tanggalBayar: tgl(T, 3, 12),
      nomorInvoice: 'HI.004/GA/INV/II/2027',
      jumlah: D(120_000_000),
      rekening: '1-11200',
    },
  ];
  const saldo: SaldoBankBulanan[] = [];
  const awal: Record<string, number> = { '1-11200': 800_000_000, '1-11400': 200_000_000 };
  for (const [kode, nilai] of Object.entries(awal)) {
    for (let b = 1; b <= 3; b++) {
      saldo.push({
        kodeAkun: kode,
        namaAkun:
          kode === '1-11200' ? 'Bank Mandiri - Rupiah Account' : 'Bank BNI - Rupiah Account',
        bulan: b,
        tanggal: tgl(T, b, b === 2 ? 28 : 31 - (b === 3 ? 0 : 0)),
        saldo: D(nilai + b * 25_000_000),
      });
    }
  }
  return {
    akun: [
      { kode: '4-10000', nama: 'Autogate System Sales' },
      { kode: '4-20000', nama: 'BPA Sales' },
      { kode: '4-30000', nama: 'Maintenance Sales' },
      { kode: '1-11200', nama: 'Bank Mandiri - Rupiah Account' },
    ],
    labaRugi: [{ tahun: T, data: labaRugi }],
    invoice,
    penerimaan,
    saldoBank: [{ tahun: T, data: saldo }],
    aset: [
      {
        nama: 'Server Autogate',
        tanggalPerolehan: tgl(T, 2, 3),
        jumlah: D(85_000_000),
        kodeAkun: '1-21111',
      },
      {
        nama: 'Laptop Engineer',
        tanggalPerolehan: tgl(T, 3, 15),
        jumlah: D(32_000_000),
        kodeAkun: '1-21111',
      },
    ],
    piutang: [
      {
        nomorInvoice: 'HI.002/GA/INV/I/2027',
        tanggalInvoice: tgl(T, 1, 20),
        jatuhTempo: tgl(T, 3, 20),
        pelanggan: 'PT Semen Grobogan',
        jumlah: D(450_000_000),
        sisa: D(250_000_000),
      },
      {
        nomorInvoice: 'HI.003/GA/INV/II/2027',
        tanggalInvoice: tgl(T, 2, 10),
        jatuhTempo: tgl(T, 4, 10),
        pelanggan: 'PT Pelindo',
        jumlah: D(300_000_000),
        sisa: D(300_000_000),
      },
    ],
    hutang: [
      {
        nomorTagihan: 'BILL-0091',
        pemasok: 'CV Sinar Teknik',
        jatuhTempo: tgl(T, 4, 5),
        jumlah: D(40_000_000),
        sisa: D(40_000_000),
      },
    ],
    produk: [
      { id: 'P-AUTOGATE', nama: 'Autogate PGGT', kategori: 'Contracted Work' },
      { id: 'P-BPA', nama: 'BPA Semen Grobogan', kategori: 'Contracted Work' },
      { id: 'P-MAINT', nama: 'Pemeliharaan Tahunan', kategori: 'Recurring' },
      { id: 'P-BARU', nama: 'Produk Baru Belum Dipetakan', kategori: null },
    ],
  };
}

function inv(
  nomor: string,
  tanggalTerbit: Date,
  pelanggan: string,
  kodeAkun: string,
  produkId: string,
  produkNama: string,
  jumlah: number,
  terbayar: number,
  pajak = 0,
): InvoicePenjualan {
  return {
    nomor,
    tanggalTerbit,
    pelanggan,
    kodeAkun,
    produkId,
    produkNama,
    jumlah: D(jumlah),
    terbayar: D(terbayar),
    pajak: D(pajak),
  };
}

const dalam = (t: Date, dari: Date, sampai: Date) => t >= dari && t <= sampai;

/** Tiruan yang dapat "dimatikan" untuk menguji keadaan nonaktif (FR-37, SRS-I05). */
export class JurnalGatewayTiruan implements JurnalGateway {
  readonly nama = 'tiruan' as const;
  private hidup = true;
  /** Dipakai uji: lempar galat di tengah penarikan untuk memastikan data lama tidak rusak. */
  gagalPada: keyof JurnalGateway | null = null;

  constructor(public data: DataTiruan = dataContoh2027()) {}

  setTersedia(tersedia: boolean): void {
    this.hidup = tersedia;
  }

  private async pastikan(metode: keyof JurnalGateway): Promise<void> {
    await this.periksaKetersediaan();
    if (this.gagalPada === metode) throw new JurnalTidakTersedia(`Tiruan gagal pada ${metode}.`);
  }

  periksaKetersediaan(): Promise<void> {
    return this.hidup ? Promise.resolve() : Promise.reject(new JurnalTidakTersedia());
  }
  async daftarAkun(): Promise<AkunJurnal[]> {
    await this.pastikan('daftarAkun');
    return this.data.akun;
  }
  async labaRugiBulanan(tahun: number, dari: number, sampai: number): Promise<RealisasiBulanan[]> {
    await this.pastikan('labaRugiBulanan');
    const blok = this.data.labaRugi.find((x) => x.tahun === tahun);
    return (blok?.data ?? []).filter((x) => x.bulan >= dari && x.bulan <= sampai);
  }
  async invoicePenjualan(dari: Date, sampai: Date): Promise<InvoicePenjualan[]> {
    await this.pastikan('invoicePenjualan');
    return this.data.invoice.filter((x) => dalam(x.tanggalTerbit, dari, sampai));
  }
  async penerimaanPembayaran(dari: Date, sampai: Date): Promise<PenerimaanJurnal[]> {
    await this.pastikan('penerimaanPembayaran');
    return this.data.penerimaan.filter((x) => dalam(x.tanggalBayar, dari, sampai));
  }
  async saldoBank(tahun: number, dari: number, sampai: number): Promise<SaldoBankBulanan[]> {
    await this.pastikan('saldoBank');
    const blok = this.data.saldoBank.find((x) => x.tahun === tahun);
    return (blok?.data ?? []).filter((x) => x.bulan >= dari && x.bulan <= sampai);
  }
  async perolehanAset(dari: Date, sampai: Date): Promise<PerolehanAset[]> {
    await this.pastikan('perolehanAset');
    return this.data.aset.filter((x) => dalam(x.tanggalPerolehan, dari, sampai));
  }
  async pengeluaranKas(dari: Date, sampai: Date): Promise<PengeluaranKasHarian[]> {
    await this.pastikan('pengeluaranKas');
    return (this.data.pengeluaranKas ?? []).filter((x) => dalam(x.tanggal, dari, sampai));
  }
  async transaksiBertag(dari: Date, sampai: Date): Promise<TransaksiBertag[]> {
    await this.pastikan('transaksiBertag');
    return (this.data.transaksiBertag ?? []).filter((x) => dalam(x.tanggal, dari, sampai));
  }
  async umurPiutang(): Promise<PiutangInvoice[]> {
    await this.pastikan('umurPiutang');
    return this.data.piutang;
  }
  async umurHutang(): Promise<HutangTagihan[]> {
    await this.pastikan('umurHutang');
    return this.data.hutang;
  }
  async daftarProduk(): Promise<ProdukJurnal[]> {
    await this.pastikan('daftarProduk');
    return this.data.produk;
  }
}
