// US-76 — klien MCP Jurnal (SRS-I01, SRS-A04, K-03, BR-14).
//
// Satu-satunya tempat HiBudget berbicara dengan connector mekari-halotec (MCP over HTTP).
// - Hanya tool baca pada daftar izin yang boleh dipanggil; yang lain ditolak sebelum dikirim.
// - Panggilan dijalankan satu per satu (kuota API Mekari dipakai bersama), dengan timeout,
//   dan 429/5xx/galat jaringan dicoba ulang dengan backoff terbatas. 404 tidak dicoba ulang.
// - Token hanya hidup di header Authorization sisi server; tidak masuk URL, log, atau pesan galat.
import { Logger } from '@nestjs/common';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  StreamableHTTPClientTransport,
  StreamableHTTPError,
} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  JurnalMcpGalat,
  PESAN_GALAT_SUMBER,
  PESAN_TIDAK_TERJANGKAU,
  PESAN_TOKEN_SALAH,
  samarkan,
} from './galat-mcp.js';

/** Daftar izin: seluruhnya tool baca (Safety: read). Tambahkan di sini bila gateway butuh tool baru. */
export const TOOL_DIIZINKAN: ReadonlySet<string> = new Set([
  'companies_active',
  'accounts_list',
  'products_list',
  'general_ledger_get_api_v1_general_ledger',
  'sales_invoices_list',
  'receive_payments_list',
  'purchase_invoices_list',
  'asset_asset_managements',
]);

export const UKURAN_HALAMAN = 100;
const BATAS_HALAMAN = 500;

export interface PencatatLog {
  warn(pesan: string): void;
  error(pesan: string): void;
}

export interface OpsiKlienMcp {
  url: string;
  token: string;
  /** Batas waktu tiap permintaan HTTP, bawaan 30 detik. */
  timeoutMs?: number;
  /** Jumlah percobaan maksimal per panggilan (termasuk yang pertama), bawaan 3. */
  maksPercobaan?: number;
  /** Jeda dasar backoff; percobaan ke-n menunggu jeda × 2^(n-1). Bawaan 500 ms. */
  jedaDasarMs?: number;
  log?: PencatatLog;
}

interface HasilTool {
  ok: boolean;
  data?: unknown;
  status?: number;
  error?: unknown;
}

const tidur = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class KlienMcpJurnal {
  private readonly log: PencatatLog;
  private klien: Client | null = null;
  private antrean: Promise<unknown> = Promise.resolve();

  constructor(private readonly opsi: OpsiKlienMcp) {
    this.log = opsi.log ?? new Logger('JurnalMcp');
  }

  /** `null` bila `MCP_JURNAL_URL` atau `MCP_JURNAL_TOKEN` kosong (FR-37: modul realisasi nonaktif). */
  static dariEnv(env: NodeJS.ProcessEnv = process.env): KlienMcpJurnal | null {
    const url = env.MCP_JURNAL_URL?.trim();
    const token = env.MCP_JURNAL_TOKEN?.trim();
    return url && token ? new KlienMcpJurnal({ url, token }) : null;
  }

  /** Memanggil satu tool baca dan mengembalikan isi `data` dari jawaban Mekari. */
  panggil<T = unknown>(tool: string, argumen: Record<string, unknown> = {}): Promise<T> {
    if (!TOOL_DIIZINKAN.has(tool)) {
      return Promise.reject(
        new JurnalMcpGalat(
          'tool_dilarang',
          PESAN_GALAT_SUMBER,
          `Tool "${tool}" tidak ada dalam daftar izin klien MCP Jurnal.`,
        ),
      );
    }
    // Rantai antrean: tidak pernah ada dua panggilan berjalan bersamaan.
    const giliran = this.antrean.then(() => this.jalankan<T>(tool, argumen));
    this.antrean = giliran.catch(() => undefined);
    return giliran;
  }

  /** Semua halaman sebuah daftar bertipe halaman (`page` + `page_size`) sampai habis. */
  async semuaHalaman<T>(
    tool: string,
    kunciDaftar: string,
    argumen: Record<string, unknown> = {},
  ): Promise<T[]> {
    const hasil: T[] = [];
    for (let halaman = 1; halaman <= BATAS_HALAMAN; halaman++) {
      const data = await this.panggil<Record<string, unknown>>(tool, {
        ...argumen,
        page: halaman,
        page_size: UKURAN_HALAMAN,
      });
      const baris = data?.[kunciDaftar];
      if (!Array.isArray(baris)) {
        throw new JurnalMcpGalat(
          'galat_sumber',
          PESAN_GALAT_SUMBER,
          `Jawaban ${tool} tidak memuat daftar "${kunciDaftar}".`,
        );
      }
      hasil.push(...(baris as T[]));
      const totalHalaman = Number(data.total_pages ?? 1);
      if (baris.length === 0 || halaman >= totalHalaman) return hasil;
    }
    throw new JurnalMcpGalat(
      'galat_sumber',
      PESAN_GALAT_SUMBER,
      `Paginasi ${tool} melewati batas ${BATAS_HALAMAN} halaman.`,
    );
  }

  async tutup(): Promise<void> {
    const k = this.klien;
    this.klien = null;
    await k?.close().catch(() => undefined);
  }

  // ── Di bawah ini hanya dipakai klien sendiri ───────────────────────────────

  private get maks(): number {
    return this.opsi.maksPercobaan ?? 3;
  }

  private async jalankan<T>(tool: string, argumen: Record<string, unknown>): Promise<T> {
    let terakhir: JurnalMcpGalat | null = null;
    for (let ke = 1; ke <= this.maks; ke++) {
      try {
        return (await this.sekali(tool, argumen)) as T;
      } catch (e) {
        const galat = this.keGalat(e, tool);
        terakhir = galat;
        if (!galat.bisaUlang || ke === this.maks) break;
        await this.tutup(); // sambungan baru pada percobaan berikutnya
        this.log.warn(
          `Panggilan ${tool} gagal (${galat.detail}); percobaan ${ke + 1}/${this.maks}.`,
        );
        await tidur((this.opsi.jedaDasarMs ?? 500) * 2 ** (ke - 1));
      }
    }
    this.log.error(`Panggilan ${tool} gagal: ${terakhir!.detail}`);
    throw terakhir!;
  }

  private async sekali(tool: string, argumen: Record<string, unknown>): Promise<unknown> {
    const klien = await this.sambung();
    const jawaban = await klien.callTool({ name: tool, arguments: argumen }, undefined, {
      timeout: this.opsi.timeoutMs ?? 30_000,
    });
    const teks = this.teksJawaban(jawaban);
    let hasil: HasilTool;
    try {
      hasil = JSON.parse(teks) as HasilTool;
    } catch {
      throw new StatusTool(0, `Jawaban ${tool} bukan JSON.`);
    }
    if (hasil.ok) return hasil.data;
    throw new StatusTool(hasil.status ?? 0, `Mekari menjawab status ${hasil.status ?? '?'}.`);
  }

  private teksJawaban(jawaban: unknown): string {
    const j = jawaban as { content?: { type: string; text?: string }[] };
    return j.content?.find((c) => c.type === 'text')?.text ?? '';
  }

  private async sambung(): Promise<Client> {
    if (this.klien) return this.klien;
    const timeoutMs = this.opsi.timeoutMs ?? 30_000;
    const transport = new StreamableHTTPClientTransport(new URL(this.opsi.url), {
      requestInit: { headers: { Authorization: `Bearer ${this.opsi.token}` } },
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs), redirect: 'error' }),
    });
    const klien = new Client({ name: 'hibudget-api', version: '1.0.0' });
    try {
      await klien.connect(transport, { timeout: timeoutMs });
    } catch (e) {
      await transport.close().catch(() => undefined);
      throw e;
    }
    this.klien = klien;
    return klien;
  }

  private keGalat(e: unknown, tool: string): JurnalMcpGalat {
    if (e instanceof JurnalMcpGalat) return e;
    const status =
      e instanceof StreamableHTTPError ? e.code : e instanceof StatusTool ? e.status : undefined;

    if (status === 404) {
      return new JurnalMcpGalat(
        'token_salah',
        PESAN_TOKEN_SALAH,
        `Server MCP menjawab 404 untuk ${tool}: token salah atau tidak ada.`,
      );
    }
    if (status === 401 || status === 403) {
      return new JurnalMcpGalat(
        'token_salah',
        PESAN_TOKEN_SALAH,
        `Akses ditolak (${status}) saat memanggil ${tool}.`,
      );
    }
    if (status !== undefined && status > 0) {
      return new JurnalMcpGalat(
        'galat_sumber',
        PESAN_GALAT_SUMBER,
        `Server menjawab status ${status} untuk ${tool}.`,
        status === 429 || status >= 500,
      );
    }
    const pesan = samarkan(e instanceof Error ? e.message : String(e), this.opsi.token);
    return new JurnalMcpGalat(
      'tidak_terjangkau',
      PESAN_TIDAK_TERJANGKAU,
      `Server MCP tidak terjangkau saat memanggil ${tool}: ${pesan}`,
      true,
    );
  }
}

/** Jawaban tool dengan `ok: false`; membawa status HTTP asli dari Mekari. */
class StatusTool extends Error {
  constructor(
    readonly status: number,
    pesan: string,
  ) {
    super(pesan);
  }
}
