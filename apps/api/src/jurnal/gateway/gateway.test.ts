import { describe, expect, it } from 'vitest';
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
    const g = new JurnalGatewayMcp();
    await expect(g.periksaKetersediaan()).rejects.toBeInstanceOf(JurnalTidakTersedia);
    await expect(g.umurPiutang()).rejects.toBeInstanceOf(JurnalTidakTersedia);
  });
});
