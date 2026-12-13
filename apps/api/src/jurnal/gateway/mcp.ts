// US-47 — klien MCP Jurnal (SRS-I01). MCP Jurnal belum terbit (RSK-01): kelas ini menjaga
// tempatnya dan melaporkan "tidak tersedia" dengan jelas sampai nama tool domain ditetapkan
// bersama pemilik MCP. Saat MCP siap, hanya berkas ini yang berubah; modul lain tidak.
import { Injectable } from '@nestjs/common';
import {
  JurnalTidakTersedia,
  type HutangTagihan,
  type InvoicePenjualan,
  type JurnalGateway,
  type PerolehanAset,
  type PiutangInvoice,
  type ProdukJurnal,
} from './antarmuka.js';
import type { PengeluaranKasHarian } from '../pengeluaran-kas.js';
import type { AkunJurnal, PenerimaanJurnal, RealisasiBulanan, SaldoBankBulanan } from '../tipe.js';

@Injectable()
export class JurnalGatewayMcp implements JurnalGateway {
  readonly nama = 'mcp' as const;

  private tak<T>(): Promise<T> {
    return Promise.reject(this.dalamKeadaanTak());
  }

  periksaKetersediaan(): Promise<void> {
    return this.tak();
  }
  private dalamKeadaanTak(): JurnalTidakTersedia {
    return new JurnalTidakTersedia('MCP Jurnal belum dikonfigurasi (JURNAL_MCP_URL kosong).');
  }
  daftarAkun(): Promise<AkunJurnal[]> {
    return this.tak();
  }
  labaRugiBulanan(): Promise<RealisasiBulanan[]> {
    return this.tak();
  }
  invoicePenjualan(): Promise<InvoicePenjualan[]> {
    return this.tak();
  }
  penerimaanPembayaran(): Promise<PenerimaanJurnal[]> {
    return this.tak();
  }
  saldoBank(): Promise<SaldoBankBulanan[]> {
    return this.tak();
  }
  perolehanAset(): Promise<PerolehanAset[]> {
    return this.tak();
  }
  pengeluaranKas(): Promise<PengeluaranKasHarian[]> {
    return this.tak();
  }
  umurPiutang(): Promise<PiutangInvoice[]> {
    return this.tak();
  }
  umurHutang(): Promise<HutangTagihan[]> {
    return this.tak();
  }
  daftarProduk(): Promise<ProdukJurnal[]> {
    return this.tak();
  }
}
