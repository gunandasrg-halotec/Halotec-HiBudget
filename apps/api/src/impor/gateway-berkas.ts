/**
 * US-66 — `JurnalGateway` yang membaca dari buku besar hasil impor CSV (FR-36a, SRS-I09).
 *
 * Dengan begitu penerapan impor memakai jalur tulis yang sama dengan sinkron MCP
 * (`SalinanRealisasiService.tarik`): ganti-isi per periode dalam satu transaksi (BR-28).
 * Yang tidak ada di buku besar — umur piutang/hutang per invoice, daftar produk — dikembalikan
 * kosong (BR-29); `tarik` dengan `tanpaUmur` tidak menyentuh data umur.
 */
import { Prisma } from '@prisma/client';
import { hitungPengeluaranKas, type PengeluaranKasHarian } from '../jurnal/pengeluaran-kas.js';
import { agregasiBukuBesar, normalkanNomorInvoice } from '../jurnal/pengurai-buku-besar.js';
import {
  NOL,
  type AkunJurnal,
  type BarisBukuBesar,
  type HasilUraiBukuBesar,
  type PenerimaanJurnal,
  type RealisasiBulanan,
  type SaldoBankBulanan,
} from '../jurnal/tipe.js';
import type {
  HutangTagihan,
  InvoicePenjualan,
  JurnalGateway,
  PerolehanAset,
  PiutangInvoice,
  ProdukJurnal,
  TransaksiBertag,
} from '../jurnal/gateway/antarmuka.js';

const dalam = (d: Date, dari: Date, sampai: Date) => d >= dari && d <= sampai;
const AKUN_PIUTANG = '1-12100';
const POLA_AKUMULASI = /acc|akumulasi|depreciation|penyusutan|amortis/i;

export class JurnalGatewayBerkas implements JurnalGateway {
  readonly nama = 'mcp' as const;
  private readonly agregat: HasilUraiBukuBesar;

  constructor(
    private readonly baris: BarisBukuBesar[],
    private readonly adaSaldo: boolean,
  ) {
    this.agregat = agregasiBukuBesar(baris);
  }

  periksaKetersediaan(): Promise<void> {
    return Promise.resolve();
  }

  daftarAkun(): Promise<AkunJurnal[]> {
    return Promise.resolve(this.agregat.akun);
  }

  labaRugiBulanan(
    tahun: number,
    dariBulan: number,
    sampaiBulan: number,
  ): Promise<RealisasiBulanan[]> {
    if (tahun !== this.agregat.tahun) return Promise.resolve([]);
    return Promise.resolve(
      this.agregat.realisasiBulanan.filter((r) => r.bulan >= dariBulan && r.bulan <= sampaiBulan),
    );
  }

  invoicePenjualan(dari: Date, sampai: Date): Promise<InvoicePenjualan[]> {
    const terbayar = new Map<string, Prisma.Decimal>();
    for (const p of this.agregat.penerimaan) {
      terbayar.set(p.nomorInvoice, (terbayar.get(p.nomorInvoice) ?? NOL).plus(p.jumlah));
    }
    const produk = new Map<string, string>();
    for (const b of this.baris) {
      if (b.kodeAkun === AKUN_PIUTANG && b.transaksi === 'Sales Invoice' && b.produk !== '') {
        produk.set(normalkanNomorInvoice(b.nomor), b.produk);
      }
    }
    return Promise.resolve(
      this.agregat.invoice
        .filter((i) => dalam(i.tanggalTerbit, dari, sampai))
        .map((i) => ({
          ...i,
          pelanggan: null,
          kodeAkun: null,
          produkId: null,
          produkNama: produk.get(i.nomor) ?? null,
          terbayar: terbayar.get(i.nomor) ?? NOL,
          pajak: i.pajak ?? NOL,
        })),
    );
  }

  penerimaanPembayaran(dari: Date, sampai: Date): Promise<PenerimaanJurnal[]> {
    return Promise.resolve(
      this.agregat.penerimaan.filter((p) => dalam(p.tanggalBayar, dari, sampai)),
    );
  }

  saldoBank(tahun: number, dariBulan: number, sampaiBulan: number): Promise<SaldoBankBulanan[]> {
    if (!this.adaSaldo || tahun !== this.agregat.tahun) return Promise.resolve([]);
    return Promise.resolve(
      this.agregat.saldoBankBulanan.filter((s) => s.bulan >= dariBulan && s.bulan <= sampaiBulan),
    );
  }

  /**
   * CAPEX dari buku besar: mutasi bersih debit pada akun aset tetap `1-2xxxx` (selain akun
   * akumulasi penyusutan), digabung per tanggal + nomor + akun; hanya yang bersih bertambah.
   */
  perolehanAset(dari: Date, sampai: Date): Promise<PerolehanAset[]> {
    const kelompok = new Map<string, PerolehanAset & { bersih: Prisma.Decimal }>();
    for (const b of this.baris) {
      if (b.transaksi === 'Saldo Awal') continue;
      if (!b.kodeAkun.startsWith('1-2') || POLA_AKUMULASI.test(b.namaAkun)) continue;
      if (!dalam(b.tanggal, dari, sampai)) continue;
      const kunci = `${b.tanggal.toISOString().slice(0, 10)}|${b.nomor}|${b.kodeAkun}`;
      const delta = b.debit.minus(b.kredit);
      const ada = kelompok.get(kunci);
      if (ada) ada.bersih = ada.bersih.plus(delta);
      else {
        kelompok.set(kunci, {
          nama: b.keterangan || b.namaAkun,
          tanggalPerolehan: b.tanggal,
          jumlah: NOL,
          kodeAkun: b.kodeAkun,
          bersih: delta,
        });
      }
    }
    return Promise.resolve(
      [...kelompok.values()]
        .filter((x) => x.bersih.greaterThan(0))
        .map(({ bersih, ...x }) => ({ ...x, jumlah: bersih })),
    );
  }

  /** RUL-32: mutasi kredit kas/bank per tanggal dan nomor, tanpa pemindahan antarrekening. */
  pengeluaranKas(dari: Date, sampai: Date): Promise<PengeluaranKasHarian[]> {
    return Promise.resolve(
      hitungPengeluaranKas(this.baris).pengeluaran.filter((p) => dalam(p.tanggal, dari, sampai)),
    );
  }

  /** Ekspor CSV tidak membawa tag proyek yang andal (US-98): realisasi per proyek hanya dari MCP. */
  transaksiBertag(): Promise<TransaksiBertag[]> {
    return Promise.resolve([]);
  }

  umurPiutang(): Promise<PiutangInvoice[]> {
    return Promise.resolve([]);
  }

  umurHutang(): Promise<HutangTagihan[]> {
    return Promise.resolve([]);
  }

  daftarProduk(): Promise<ProdukJurnal[]> {
    return Promise.resolve([]);
  }
}
