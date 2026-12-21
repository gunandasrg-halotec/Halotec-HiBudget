// US-47, US-76 — klien MCP Jurnal (SRS-I01, SRS-I02). Satu-satunya berkas yang mengenal
// connector mekari-halotec; modul lain hanya memakai antarmuka domain `JurnalGateway` (K-03).
// Seluruhnya baca: HiBudget tidak pernah menulis ke Jurnal (BR-14).
import { Injectable } from '@nestjs/common';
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
import { JurnalMcpGalat, PESAN_BELUM_DIKONFIGURASI, PESAN_GALAT_SUMBER } from './galat-mcp.js';
import {
  barisDariBukuBesar,
  formatTanggalMekari,
  labaRugiDariBaris,
  pengeluaranKasDariBaris,
  petakanAset,
  petakanHutang,
  petakanInvoice,
  petakanPenerimaan,
  petakanPiutang,
  saldoBankDariBaris,
  tanggalDalam,
  transaksiBertagDariBaris,
  type AsetMekari,
  type InvoiceMekari,
  type JawabanBukuBesar,
  type PembayaranMekari,
  type ProdukPendapatan,
  type TagihanMekari,
} from './pemeta-mekari.js';
import { KlienMcpJurnal } from './klien-mcp.js';
import type { PengeluaranKasHarian } from '../pengeluaran-kas.js';
import type {
  AkunJurnal,
  BarisBukuBesar,
  PenerimaanJurnal,
  RealisasiBulanan,
  SaldoBankBulanan,
} from '../tipe.js';

interface AkunMekari {
  number: string;
  name: string;
  is_parent: boolean;
}

interface ProdukMekari extends ProdukPendapatan {
  id: number;
  name: string;
  product_categories_string?: string | null;
}

/** Buku besar satu bulan disimpan sebentar agar satu sinkron tidak menariknya tiga kali. */
const UMUR_CACHE_MS = 3 * 60_000;

const awalBulan = (t: number, b: number) => new Date(Date.UTC(t, b - 1, 1, 12));
const akhirBulan = (t: number, b: number) => new Date(Date.UTC(t, b, 0, 12));

const METODE_GATEWAY = [
  'periksaKetersediaan',
  'daftarAkun',
  'labaRugiBulanan',
  'invoicePenjualan',
  'penerimaanPembayaran',
  'saldoBank',
  'perolehanAset',
  'pengeluaranKas',
  'transaksiBertag',
  'umurPiutang',
  'umurHutang',
  'daftarProduk',
] as const;

@Injectable()
export class JurnalGatewayMcp implements JurnalGateway {
  readonly nama = 'mcp' as const;

  private readonly klien: KlienMcpJurnal | null;

  /** `undefined` membaca konfigurasi dari lingkungan; `null` memaksa "belum dikonfigurasi". */
  constructor(klien?: KlienMcpJurnal | null) {
    this.klien = klien === undefined ? KlienMcpJurnal.dariEnv() : klien;
    // Galat tak terduga (mis. bentuk jawaban berubah) tidak boleh bocor ke layar sebagai teks mentah.
    for (const nama of METODE_GATEWAY) {
      const asli = this[nama].bind(this) as (...a: unknown[]) => Promise<unknown>;
      (this as unknown as Record<string, unknown>)[nama] = async (...a: unknown[]) => {
        try {
          return await asli(...a);
        } catch (e) {
          throw e instanceof JurnalTidakTersedia
            ? e
            : new JurnalMcpGalat(
                'galat_sumber',
                PESAN_GALAT_SUMBER,
                `Jawaban Mekari tidak dapat diproses di ${nama}: ${e instanceof Error ? e.message : String(e)}`,
              );
        }
      };
    }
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
    const data = await this.pakai().panggil<{ accounts: AkunMekari[]; total_count?: number }>(
      'accounts_list',
      { include_archive: false },
    );
    if (data.total_count !== undefined && data.accounts.length < data.total_count) {
      throw this.takLengkap('accounts_list');
    }
    return data.accounts
      .filter((a) => !a.is_parent)
      .map((a) => ({ kode: a.number.trim(), nama: a.name.trim() }));
  }

  /** Semua produk, termasuk yang diarsipkan: invoice lama masih menunjuk produk itu (SRS-I06). */
  async daftarProduk(): Promise<ProdukJurnal[]> {
    const produk = await this.semuaProduk();
    return produk.map((p) => ({
      id: String(p.id),
      nama: p.name.trim(),
      kategori: p.product_categories_string?.trim() || null,
    }));
  }

  async labaRugiBulanan(
    tahun: number,
    dariBulan: number,
    sampaiBulan: number,
  ): Promise<RealisasiBulanan[]> {
    const hasil: RealisasiBulanan[] = [];
    for (let b = dariBulan; b <= sampaiBulan; b++) {
      hasil.push(...labaRugiDariBaris(await this.bukuBesarBulan(tahun, b)));
    }
    return hasil;
  }

  async saldoBank(
    tahun: number,
    dariBulan: number,
    sampaiBulan: number,
  ): Promise<SaldoBankBulanan[]> {
    const hasil: SaldoBankBulanan[] = [];
    for (let b = dariBulan; b <= sampaiBulan; b++) {
      hasil.push(...saldoBankDariBaris(await this.bukuBesarBulan(tahun, b)));
    }
    return hasil;
  }

  async pengeluaranKas(dari: Date, sampai: Date): Promise<PengeluaranKasHarian[]> {
    const hasil: PengeluaranKasHarian[] = [];
    for (const [t, b] of this.bulanDalam(dari, sampai)) {
      hasil.push(
        ...pengeluaranKasDariBaris(await this.bukuBesarBulan(t, b)).filter((p) =>
          tanggalDalam(p.tanggal, dari, sampai),
        ),
      );
    }
    return hasil;
  }

  async transaksiBertag(dari: Date, sampai: Date): Promise<TransaksiBertag[]> {
    const hasil: TransaksiBertag[] = [];
    for (const [t, b] of this.bulanDalam(dari, sampai)) {
      hasil.push(
        ...transaksiBertagDariBaris(await this.bukuBesarBulan(t, b)).filter((x) =>
          tanggalDalam(x.tanggal, dari, sampai),
        ),
      );
    }
    return hasil;
  }

  async invoicePenjualan(dari: Date, sampai: Date): Promise<InvoicePenjualan[]> {
    const klien = this.pakai();
    const produk = await this.semuaProduk();
    const akunPerProduk = new Map(
      produk.map((p) => [p.id, p.sell_account?.number?.trim() ?? null]),
    );
    const invoice = await klien.semuaHalaman<InvoiceMekari>(
      'sales_invoices_list',
      'sales_invoices',
      {
        start_date: formatTanggalMekari(dari),
        end_date: formatTanggalMekari(sampai),
      },
    );
    return petakanInvoice(invoice, akunPerProduk, dari, sampai);
  }

  async penerimaanPembayaran(dari: Date, sampai: Date): Promise<PenerimaanJurnal[]> {
    const pembayaran = await this.pakai().semuaHalaman<PembayaranMekari>(
      'receive_payments_list',
      'receive_payments',
      { start_date: formatTanggalMekari(dari), end_date: formatTanggalMekari(sampai) },
    );
    return petakanPenerimaan(pembayaran, dari, sampai);
  }

  async perolehanAset(dari: Date, sampai: Date): Promise<PerolehanAset[]> {
    // Tool ini tidak mengenal paginasi: bila Mekari menyebut lebih dari satu halaman, data tidak lengkap.
    const data = await this.pakai().panggil<{ assets: AsetMekari[]; total_pages?: number }>(
      'asset_asset_managements',
    );
    if ((data.total_pages ?? 1) > 1) throw this.takLengkap('asset_asset_managements');
    return petakanAset(data.assets, dari, sampai);
  }

  /** Posisi terbuka saat ini. `tanggal` diabaikan: Mekari hanya memberi sisa saat ini. */
  async umurPiutang(_tanggal?: Date): Promise<PiutangInvoice[]> {
    const invoice = await this.pakai().semuaHalaman<InvoiceMekari>(
      'sales_invoices_list',
      'sales_invoices',
    );
    return petakanPiutang(invoice);
  }

  async umurHutang(_tanggal?: Date): Promise<HutangTagihan[]> {
    const tagihan = await this.pakai().semuaHalaman<TagihanMekari>(
      'purchase_invoices_list',
      'purchase_invoices',
    );
    return petakanHutang(tagihan);
  }

  // ── Bantu ────────────────────────────────────────────────────────────────

  private readonly cacheBukuBesar = new Map<string, { saat: number; baris: BarisBukuBesar[] }>();

  /** Seluruh baris buku besar satu bulan (semua akun yang bergerak). */
  private async bukuBesarBulan(tahun: number, bulan: number): Promise<BarisBukuBesar[]> {
    const kunci = `${tahun}-${bulan}`;
    const ada = this.cacheBukuBesar.get(kunci);
    if (ada && Date.now() - ada.saat < UMUR_CACHE_MS) return ada.baris;
    const data = await this.pakai().panggil<JawabanBukuBesar>(
      'general_ledger_get_api_v1_general_ledger',
      {
        start_date: formatTanggalMekari(awalBulan(tahun, bulan)),
        end_date: formatTanggalMekari(akhirBulan(tahun, bulan)),
      },
    );
    const baris = barisDariBukuBesar(data);
    this.cacheBukuBesar.set(kunci, { saat: Date.now(), baris });
    return baris;
  }

  private bulanDalam(dari: Date, sampai: Date): [number, number][] {
    const hasil: [number, number][] = [];
    let t = dari.getUTCFullYear();
    let b = dari.getUTCMonth() + 1;
    while (
      t < sampai.getUTCFullYear() ||
      (t === sampai.getUTCFullYear() && b <= sampai.getUTCMonth() + 1)
    ) {
      hasil.push([t, b]);
      if (++b > 12) {
        b = 1;
        t++;
      }
    }
    return hasil;
  }

  private semuaProduk(): Promise<ProdukMekari[]> {
    return this.pakai().semuaHalaman<ProdukMekari>('products_list', 'products');
  }

  private takLengkap(tool: string): JurnalMcpGalat {
    return new JurnalMcpGalat(
      'galat_sumber',
      PESAN_GALAT_SUMBER,
      `Jawaban ${tool} tidak lengkap (lebih dari satu halaman atau kurang dari total) dan tool tidak mendukung page.`,
    );
  }
}
