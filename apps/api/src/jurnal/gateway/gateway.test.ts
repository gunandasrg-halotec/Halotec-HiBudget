import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ServerMcpPalsu } from '../../../test/support/server-mcp-palsu.js';
import { JurnalMcpGalat } from './galat-mcp.js';
import { KlienMcpJurnal } from './klien-mcp.js';
import { JurnalTidakTersedia } from './antarmuka.js';
import { JurnalGatewayMcp } from './mcp.js';
import { pilihGateway } from './jurnal.module.js';
import { JurnalGatewayTiruan } from './tiruan.js';

describe('JurnalGatewayTiruan (US-47)', () => {
  it('memberi data contoh 2027 menurut periode', async () => {
    const g = new JurnalGatewayTiruan();
    const lr = await g.labaRugiBulanan(2027, 1, 2);
    expect(lr.every((x) => x.bulan <= 2)).toBe(true);
    expect(lr.length).toBeGreaterThan(0);
    const inv = await g.invoicePenjualan(
      new Date(Date.UTC(2027, 0, 1)),
      new Date(Date.UTC(2027, 0, 31)),
    );
    expect(inv.map((x) => x.nomor)).toEqual(['HI.001/GA/INV/I/2027', 'HI.002/GA/INV/I/2027']);
    expect(await g.labaRugiBulanan(2030, 1, 12)).toEqual([]);
  });

  it('melempar JurnalTidakTersedia saat dimatikan', async () => {
    const g = new JurnalGatewayTiruan();
    g.setTersedia(false);
    await expect(g.periksaKetersediaan()).rejects.toBeInstanceOf(JurnalTidakTersedia);
    await expect(g.daftarAkun()).rejects.toBeInstanceOf(JurnalTidakTersedia);
  });

  it('dapat dipaksa gagal pada satu metode', async () => {
    const g = new JurnalGatewayTiruan();
    g.gagalPada = 'saldoBank';
    await expect(g.saldoBank(2027, 1, 3)).rejects.toBeInstanceOf(JurnalTidakTersedia);
    await expect(g.daftarProduk()).resolves.toBeTruthy();
  });
});

describe('pilihGateway', () => {
  it('tiruan di luar produksi, MCP di produksi', () => {
    expect(pilihGateway({ NODE_ENV: 'development' } as never).nama).toBe('tiruan');
    expect(pilihGateway({ NODE_ENV: 'production' } as never)).toBeInstanceOf(JurnalGatewayMcp);
    expect(pilihGateway({ JURNAL_SUMBER: 'mcp' } as never).nama).toBe('mcp');
  });

  it('MCP yang belum dikonfigurasi menolak setiap panggilan', async () => {
    const g = new JurnalGatewayMcp(null);
    await expect(g.periksaKetersediaan()).rejects.toBeInstanceOf(JurnalTidakTersedia);
    await expect(g.umurPiutang()).rejects.toBeInstanceOf(JurnalTidakTersedia);
    const e = await g.daftarAkun().catch((x: unknown) => x);
    expect((e as JurnalMcpGalat).sebab).toBe('belum_dikonfigurasi');
    expect((e as JurnalMcpGalat).message).not.toMatch(/MCP_JURNAL|https?:/);
  });
});

describe('JurnalGatewayMcp — US-76 (server MCP palsu)', () => {
  const TOKEN = 'token-uji-gateway-987654321';
  let server: ServerMcpPalsu;
  let klien: KlienMcpJurnal;
  let g: JurnalGatewayMcp;

  beforeEach(async () => {
    server = new ServerMcpPalsu(TOKEN);
    const url = await server.mulai();
    klien = new KlienMcpJurnal({ url, token: TOKEN, jedaDasarMs: 1, timeoutMs: 2000 });
    g = new JurnalGatewayMcp(klien);
  });
  afterEach(async () => {
    await klien.tutup();
    await server.henti();
  });

  it('periksaKetersediaan memanggil companies_active', async () => {
    server.jawaban.companies_active = { company: { name: 'PT Contoh' } };
    await expect(g.periksaKetersediaan()).resolves.toBeUndefined();
    expect(server.panggilan.map((p) => p.tool)).toEqual(['companies_active']);
  });

  it('daftarAkun hanya akun non-induk yang tidak diarsipkan', async () => {
    server.jawaban.accounts_list = {
      accounts: [
        { number: '1-11000', name: 'Cash & Bank', is_parent: true },
        { number: '1-11100', name: ' Cash ', is_parent: false },
        { number: '4-10000', name: 'Autogate System Sales', is_parent: false },
      ],
      total_count: 3,
    };
    await expect(g.daftarAkun()).resolves.toEqual([
      { kode: '1-11100', nama: 'Cash' },
      { kode: '4-10000', nama: 'Autogate System Sales' },
    ]);
    expect(server.panggilan[0]!.args).toEqual({ include_archive: false });
  });

  it('bentuk jawaban tak terduga menjadi galat sumber berpesan pengguna, bukan teks mentah', async () => {
    server.jawaban.accounts_list = { tidak: 'dikenal' };
    const e = await g.daftarAkun().catch((x: unknown) => x);
    expect(e).toBeInstanceOf(JurnalMcpGalat);
    expect((e as JurnalMcpGalat).sebab).toBe('galat_sumber');
    expect((e as JurnalMcpGalat).message).not.toMatch(/undefined|TypeError|filter/);
    expect((e as JurnalMcpGalat).detail).toMatch(/daftarAkun/);
  });

  it('daftarProduk menelusuri semua halaman dan memetakan kategori', async () => {
    server.jawaban.products_list = (a) => ({
      products: [
        {
          id: 100 + Number(a.page),
          name: `Produk ${String(a.page)}`,
          product_categories_string: a.page === 1 ? 'Autogate' : '',
        },
      ],
      total_pages: 2,
    });
    await expect(g.daftarProduk()).resolves.toEqual([
      { id: '101', nama: 'Produk 1', kategori: 'Autogate' },
      { id: '102', nama: 'Produk 2', kategori: null },
    ]);
  });
});
