import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ServerMcpPalsu } from '../../../test/support/server-mcp-palsu.js';
import { JurnalTidakTersedia } from './antarmuka.js';
import { JurnalMcpGalat, samarkan } from './galat-mcp.js';
import { KlienMcpJurnal } from './klien-mcp.js';

const TOKEN = 'token-rahasia-uji-123456';

class LogTangkap {
  baris: string[] = [];
  warn = (p: string) => void this.baris.push(p);
  error = (p: string) => void this.baris.push(p);
}

let server: ServerMcpPalsu;
let url: string;
let log: LogTangkap;
let klien: KlienMcpJurnal;

const buat = (opsi: Partial<ConstructorParameters<typeof KlienMcpJurnal>[0]> = {}) =>
  new KlienMcpJurnal({ url, token: TOKEN, jedaDasarMs: 1, log, timeoutMs: 2000, ...opsi });

beforeEach(async () => {
  server = new ServerMcpPalsu(TOKEN);
  url = await server.mulai();
  log = new LogTangkap();
  klien = buat();
});
afterEach(async () => {
  await klien.tutup();
  await server.henti();
});

describe('KlienMcpJurnal (US-76)', () => {
  it('memanggil tool dengan header Bearer dan mengembalikan isi data', async () => {
    server.jawaban.companies_active = { company: { name: 'PT Contoh' } };
    await expect(klien.panggil('companies_active')).resolves.toEqual({
      company: { name: 'PT Contoh' },
    });
    expect(server.panggilan[0]!.authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('menolak tool di luar daftar izin sebelum dikirim', async () => {
    const e = await klien.panggil('sales_invoices_create').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(JurnalMcpGalat);
    expect((e as JurnalMcpGalat).sebab).toBe('tool_dilarang');
    expect(server.permintaanHttp).toBe(0);
  });

  it('menganggap 404 sebagai token salah dan tidak mengulang', async () => {
    const salah = buat({ token: 'token-salah-000000000' });
    const e = await salah.panggil('companies_active').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(JurnalMcpGalat);
    expect((e as JurnalMcpGalat).sebab).toBe('token_salah');
    expect((e as JurnalMcpGalat).bisaUlang).toBe(false);
    expect(server.permintaanHttp).toBe(1); // satu jabat tangan saja
    await salah.tutup();
  });

  it('mencoba ulang 429 dari tool lalu berhasil', async () => {
    server.jawaban.accounts_list = { accounts: [] };
    server.gangguan = (tool, ke) =>
      tool === 'accounts_list' && ke === 1 ? { toolGagal: 429 } : undefined;
    await expect(klien.panggil('accounts_list')).resolves.toEqual({ accounts: [] });
    expect(server.panggilan.filter((p) => p.tool === 'accounts_list')).toHaveLength(2);
    expect(log.baris.some((b) => b.includes('percobaan 2/3'))).toBe(true);
  });

  it('mencoba ulang 5xx HTTP lalu berhasil, dan menyerah setelah batas percobaan', async () => {
    server.jawaban.accounts_list = { accounts: [] };
    server.gangguan = (_t, ke) => (ke === 1 ? { http: 503 } : undefined);
    await expect(klien.panggil('accounts_list')).resolves.toEqual({ accounts: [] });
    expect(server.panggilan).toHaveLength(2); // 503 lalu berhasil

    server.panggilan.length = 0;
    server.gangguan = () => ({ toolGagal: 500 });
    const e = await klien.panggil('accounts_list').catch((x: unknown) => x);
    expect((e as JurnalMcpGalat).sebab).toBe('galat_sumber');
    expect(server.panggilan).toHaveLength(3); // batas tiga percobaan
  });

  it('tidak mengulang galat 4xx selain 429', async () => {
    server.gangguan = () => ({ toolGagal: 422 });
    await expect(klien.panggil('accounts_list')).rejects.toBeInstanceOf(JurnalTidakTersedia);
    expect(server.panggilan).toHaveLength(1);
  });

  it('habis waktu menjadi "tidak terjangkau"', async () => {
    const cepat = buat({ timeoutMs: 50, maksPercobaan: 1 });
    server.gangguan = () => ({ tundaMs: 400 });
    const e = await cepat.panggil('companies_active').catch((x: unknown) => x);
    expect((e as JurnalMcpGalat).sebab).toBe('tidak_terjangkau');
    await cepat.tutup();
  });

  it('menelusuri semua halaman, satu per satu', async () => {
    server.jawaban.products_list = (a) => ({
      products: [{ id: a.page }],
      total_pages: 3,
      current_page: a.page,
    });
    const baris = await klien.semuaHalaman<{ id: number }>('products_list', 'products');
    expect(baris.map((b) => b.id)).toEqual([1, 2, 3]);
    expect(server.panggilan.every((p) => p.args.page_size === 100)).toBe(true);
  });

  it('tidak pernah menjalankan dua panggilan bersamaan', async () => {
    let aktif = 0;
    let puncak = 0;
    server.jawaban.companies_active = () => {
      aktif++;
      puncak = Math.max(puncak, aktif);
      aktif--;
      return {};
    };
    server.gangguan = () => ({ tundaMs: 20 });
    await Promise.all([1, 2, 3].map(() => klien.panggil('companies_active')));
    expect(puncak).toBe(1);
    expect(server.panggilan).toHaveLength(3);
  });

  it('dariEnv: kosong bila URL atau token kosong', () => {
    expect(KlienMcpJurnal.dariEnv({} as never)).toBeNull();
    expect(KlienMcpJurnal.dariEnv({ MCP_JURNAL_URL: 'http://x' } as never)).toBeNull();
    expect(KlienMcpJurnal.dariEnv({ MCP_JURNAL_TOKEN: 't' } as never)).toBeNull();
    expect(
      KlienMcpJurnal.dariEnv({ MCP_JURNAL_URL: 'http://x/mcp', MCP_JURNAL_TOKEN: 't' } as never),
    ).toBeInstanceOf(KlienMcpJurnal);
  });

  it('token tidak muncul di pesan, detail galat, maupun log', async () => {
    server.gangguan = () => ({ toolGagal: 500 });
    const galat: JurnalMcpGalat[] = [];
    galat.push((await klien.panggil('accounts_list').catch((x: unknown) => x)) as JurnalMcpGalat);
    const salah = buat({ token: 'token-salah-000000000' });
    galat.push((await salah.panggil('accounts_list').catch((x: unknown) => x)) as JurnalMcpGalat);
    await salah.tutup();
    const mati = buat({ url: 'http://127.0.0.1:1/mcp', maksPercobaan: 2 });
    galat.push((await mati.panggil('accounts_list').catch((x: unknown) => x)) as JurnalMcpGalat);
    await mati.tutup();

    const semua = [
      ...galat.flatMap((g) => [g.message, g.detail, String(g.stack ?? '')]),
      ...log.baris,
    ].join('\n');
    expect(semua).not.toContain(TOKEN);
    expect(semua).not.toContain('token-salah-000000000');
    for (const g of galat) {
      expect(g.message).not.toMatch(/MCP_JURNAL|https?:\/\/|token|Bearer/i);
    }
  });
});

describe('samarkan', () => {
  it('menyamarkan token dan header Authorization', () => {
    expect(samarkan(`Authorization: Bearer ${TOKEN} gagal`, TOKEN)).toBe(
      'Authorization: Bearer *** gagal',
    );
    expect(samarkan(`kirim ${TOKEN}`, TOKEN)).toBe('kirim ***');
  });
});
