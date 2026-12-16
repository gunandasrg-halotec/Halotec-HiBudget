/**
 * Server MCP palsu (Streamable HTTP, jawaban JSON) untuk uji klien dan gateway Jurnal.
 * Berjalan di 127.0.0.1 pada port acak: uji tidak pernah menyentuh server MCP produksi.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface PanggilanPalsu {
  tool: string;
  args: Record<string, unknown>;
  authorization: string | undefined;
}

/** Perilaku khusus satu panggilan tool; `undefined` berarti jawab normal dari `jawaban`. */
export type Gangguan = { http: number } | { toolGagal: number } | { tundaMs: number } | undefined;

export class ServerMcpPalsu {
  readonly panggilan: PanggilanPalsu[] = [];
  /** Jumlah permintaan HTTP yang diterima, termasuk jabat tangan dan yang ditolak. */
  permintaanHttp = 0;
  /** Isi `data` per tool: nilai tetap atau fungsi dari argumen. */
  jawaban: Record<string, unknown | ((args: Record<string, unknown>) => unknown)> = {};
  /** Dipanggil sebelum menjawab; `ke` = urutan panggilan tool ini (1, 2, …). */
  gangguan: (tool: string, ke: number) => Gangguan = () => undefined;

  private server: Server | null = null;
  private readonly hitung = new Map<string, number>();

  constructor(private readonly token: string) {}

  async mulai(): Promise<string> {
    this.server = createServer((req, res) => void this.tangani(req, res));
    await new Promise<void>((r) => this.server!.listen(0, '127.0.0.1', r));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/mcp`;
  }

  async henti(): Promise<void> {
    this.server?.closeAllConnections();
    await new Promise<void>((r) => this.server?.close(() => r()));
  }

  private async tangani(req: IncomingMessage, res: ServerResponse): Promise<void> {
    this.permintaanHttp++;
    if (req.headers.authorization !== `Bearer ${this.token}`) {
      res.writeHead(404).end();
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405).end();
      return;
    }
    const potongan: Buffer[] = [];
    for await (const p of req) potongan.push(p as Buffer);
    const pesan = JSON.parse(Buffer.concat(potongan).toString('utf8')) as {
      id?: number;
      method: string;
      params?: Record<string, unknown>;
    };
    const kirim = (hasil: unknown) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: pesan.id, result: hasil }));
    };

    if (pesan.method === 'initialize') {
      kirim({
        protocolVersion: pesan.params?.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'mcp-palsu', version: '0' },
      });
      return;
    }
    if (pesan.id === undefined) {
      res.writeHead(202).end(); // notifikasi
      return;
    }
    if (pesan.method !== 'tools/call') {
      kirim({});
      return;
    }

    const tool = String(pesan.params?.name);
    const args = (pesan.params?.arguments ?? {}) as Record<string, unknown>;
    this.panggilan.push({ tool, args, authorization: req.headers.authorization });
    const ke = (this.hitung.get(tool) ?? 0) + 1;
    this.hitung.set(tool, ke);

    const g = this.gangguan(tool, ke);
    if (g && 'http' in g) {
      res.writeHead(g.http).end();
      return;
    }
    if (g && 'tundaMs' in g) await new Promise((r) => setTimeout(r, g.tundaMs));
    const teks =
      g && 'toolGagal' in g
        ? { ok: false, status: g.toolGagal, error: { message: 'gagal' } }
        : { ok: true, data: this.isi(tool, args) };
    kirim({ content: [{ type: 'text', text: JSON.stringify(teks) }] });
  }

  private isi(tool: string, args: Record<string, unknown>): unknown {
    const j = this.jawaban[tool];
    return typeof j === 'function' ? (j as (a: Record<string, unknown>) => unknown)(args) : j;
  }
}
