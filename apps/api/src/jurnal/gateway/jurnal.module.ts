import { Global, Module } from '@nestjs/common';
import { JURNAL_GATEWAY, type JurnalGateway } from './antarmuka.js';
import { JurnalGatewayMcp } from './mcp.js';
import { JurnalGatewayTiruan } from './tiruan.js';

/**
 * Memilih sumber lewat `JURNAL_SUMBER` (`tiruan` | `mcp`). Bawaan: `tiruan` di luar
 * produksi, `mcp` di produksi — tanpa MCP terkonfigurasi, modul realisasi nonaktif (FR-37).
 */
export function pilihGateway(env: NodeJS.ProcessEnv = process.env): JurnalGateway {
  const sumber = env.JURNAL_SUMBER ?? (env.NODE_ENV === 'production' ? 'mcp' : 'tiruan');
  return sumber === 'tiruan' ? new JurnalGatewayTiruan() : new JurnalGatewayMcp();
}

@Global()
@Module({
  providers: [{ provide: JURNAL_GATEWAY, useFactory: () => pilihGateway() }],
  exports: [JURNAL_GATEWAY],
})
export class JurnalGatewayModule {}
