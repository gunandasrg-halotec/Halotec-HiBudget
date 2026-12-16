// US-47, US-76 — klien MCP Jurnal (SRS-I01, SRS-I02). Satu-satunya berkas yang mengenal
// connector mekari-halotec; modul lain hanya memakai antarmuka domain `JurnalGateway` (K-03).
// Seluruhnya baca: HiBudget tidak pernah menulis ke Jurnal (BR-14).
import { Injectable } from '@nestjs/common';
import {
  type HutangTagihan,
  type InvoicePenjualan,
  type JurnalGateway,
  type PerolehanAset,
  type PiutangInvoice,
  type ProdukJurnal,
} from './antarmuka.js';
import { JurnalMcpGalat, PESAN_BELUM_DIKONFIGURASI } from './galat-mcp.js';
import { KlienMcpJurnal } from './klien-mcp.js';
import type { PengeluaranKasHarian } from '../pengeluaran-kas.js';
import type { AkunJurnal, PenerimaanJurnal, RealisasiBulanan, SaldoBankBulanan } from '../tipe.js';

interface AkunMekari {
  number: string;
  name: string;
  is_parent: boolean;
}

interface ProdukMekari {
  id: number;
  name: string;
  product_categories_string?: string | null;
}

@Injectable()
export class JurnalGatewayMcp implements JurnalGateway {
  readonly nama = 'mcp' as const;

  private readonly klien: KlienMcpJurnal | null;

  /** `undefined` membaca konfigurasi dari lingkungan; `null` memaksa "belum dikonfigurasi". */
  constructor(klien?: KlienMcpJurnal | null) {
    this.klien = klien === undefined ? KlienMcpJurnal.dariEnv() : klien;
  }

  /** Penjaga tempat sampai US-77: metode realisasi belum tersambung ke tool. */
  private async tak<T>(): Promise<T> {
    this.pakai();
    throw new Error('Belum diimplementasikan.');
  }

  private pakai(): KlienMcpJurnal {
    if (!this.klien) {
      throw new JurnalMcpGalat(
        'belum_dikonfigurasi',
        PESAN_BELUM_DIKONFIGURASI,
        'MCP_JURNAL_URL atau MCP_JURNAL_TOKEN kosong.',
      );
    }
    return this.klien;
  }

  async periksaKetersediaan(): Promise<void> {
    await this.pakai().panggil('companies_active');
  }

  async daftarAkun(): Promise<AkunJurnal[]> {
    const data = await this.pakai().panggil<{ accounts: AkunMekari[] }>('accounts_list', {
      include_archive: false,
    });
    return data.accounts
      .filter((a) => !a.is_parent)
      .map((a) => ({ kode: a.number.trim(), nama: a.name.trim() }));
  }

  async daftarProduk(): Promise<ProdukJurnal[]> {
    const produk = await this.pakai().semuaHalaman<ProdukMekari>('products_list', 'products', {
      include_archive: false,
    });
    return produk.map((p) => ({
      id: String(p.id),
      nama: p.name.trim(),
      kategori: p.product_categories_string?.trim() || null,
    }));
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
}
