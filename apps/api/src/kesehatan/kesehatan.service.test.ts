import { describe, expect, it } from 'vitest';
import { KesehatanService } from './kesehatan.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

function buatService(sambunganSiap: boolean): KesehatanService {
  const prisma = { periksaSambungan: async () => sambunganSiap } as unknown as PrismaService;
  return new KesehatanService(prisma);
}

describe('KesehatanService', () => {
  it('melaporkan status ok beserta nama layanan', async () => {
    const hasil = await buatService(true).periksa();
    expect(hasil.status).toBe('ok');
    expect(hasil.layanan).toBe('hibudget-api');
  });

  it('memakai cap waktu ISO (UTC)', async () => {
    const hasil = await buatService(true).periksa();
    expect(new Date(hasil.waktu).toISOString()).toBe(hasil.waktu);
  });

  it('menandai basis data ok saat sambungan hidup', async () => {
    expect((await buatService(true).periksa()).basisData).toBe('ok');
  });

  it('tetap menjawab ok meski basis data belum siap', async () => {
    const hasil = await buatService(false).periksa();
    expect(hasil.status).toBe('ok');
    expect(hasil.basisData).toBe('tidak tersedia');
  });
});
