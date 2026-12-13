import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { PemberitahuSurel } from './pemberitahu-surel.js';
import type { PemberitahuanStatus } from './pemberitahu.js';
import type { SaluranNotifikasi } from './saluran.js';

const P: PemberitahuanStatus = {
  peristiwa: 'diajukan',
  docType: 'annual',
  docId: '00000000-0000-0000-0000-000000000001',
  sebutan: 'Anggaran Tahunan 2027 versi 1',
  tautan: 'setuju',
  kepada: ['pelaku', 'gaf'],
  oleh: 'pelaku',
};

function siapkan(kirim: SaluranNotifikasi['kirim']) {
  const prisma = {
    pengguna: {
      findMany: vi.fn().mockResolvedValue([{ id: 'gaf', email: 'gaf@uji', name: 'Gita' }]),
      findUnique: vi.fn().mockResolvedValue({ name: 'Budi' }),
    },
    notifikasi: {
      create: vi.fn().mockResolvedValue({ id: 'n-1' }),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const saluran = { nama: 'uji', kirim: vi.fn(kirim) };
  const pemberitahu = new PemberitahuSurel(prisma as unknown as PrismaService, saluran);
  return { prisma, saluran, pemberitahu };
}

describe('PemberitahuSurel', () => {
  it('hanya mencari penerima aktif tanpa pelaku, lalu menandai terkirim', async () => {
    const { prisma, saluran, pemberitahu } = siapkan(async () => {});
    await pemberitahu.beritahu(P);

    expect(prisma.pengguna.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ['gaf'] }, status: 'aktif' } }),
    );
    expect(prisma.notifikasi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ penggunaId: 'gaf', channel: 'email', status: 'menunggu' }),
      }),
    );
    expect(saluran.kirim).toHaveBeenCalledWith(
      expect.objectContaining({
        kepada: 'gaf@uji',
        perihal: 'Anggaran Tahunan 2027 versi 1 diajukan — menunggu persetujuan Anda',
      }),
    );
    expect(prisma.notifikasi.update).toHaveBeenCalledWith({
      where: { id: 'n-1' },
      data: { status: 'terkirim', sentAt: expect.any(Date) },
    });
  });

  it('menandai gagal bila saluran melempar, tanpa melempar ke pemanggil', async () => {
    const { prisma, pemberitahu } = siapkan(async () => {
      throw new Error('SMTP mati');
    });
    await expect(pemberitahu.beritahu(P)).resolves.toBeUndefined();
    expect(prisma.notifikasi.update).toHaveBeenCalledWith({
      where: { id: 'n-1' },
      data: { status: 'gagal', error: 'SMTP mati' },
    });
  });

  it('tidak melempar walau basis data gagal', async () => {
    const { prisma, pemberitahu } = siapkan(async () => {});
    prisma.pengguna.findMany.mockRejectedValue(new Error('basis data mati'));
    await expect(pemberitahu.beritahu(P)).resolves.toBeUndefined();
  });

  it('tidak menyentuh basis data bila tak ada penerima selain pelaku', async () => {
    const { prisma, saluran, pemberitahu } = siapkan(async () => {});
    await pemberitahu.beritahu({ ...P, kepada: ['pelaku'] });
    expect(prisma.pengguna.findMany).not.toHaveBeenCalled();
    expect(saluran.kirim).not.toHaveBeenCalled();
  });

  it('menulis baris lonceng terkirim sebelum baris surel, dengan perihal dan tautan sama', async () => {
    const { prisma, pemberitahu } = siapkan(async () => {});
    await pemberitahu.beritahu(P);
    const data = prisma.notifikasi.create.mock.calls.map(
      ([a]) => (a as { data: Record<string, unknown> }).data,
    );
    expect(data.map((d) => d.channel)).toEqual(['inapp', 'email']);
    expect(data[0]).toMatchObject({
      penggunaId: 'gaf',
      status: 'terkirim',
      sentAt: expect.any(Date),
      subject: data[1]?.subject,
      link: 'setuju',
      createdBy: 'pelaku',
    });
  });

  it('tetap mengirim surel walau baris lonceng gagal ditulis', async () => {
    const { prisma, saluran, pemberitahu } = siapkan(async () => {});
    prisma.notifikasi.create
      .mockRejectedValueOnce(new Error('lonceng gagal'))
      .mockResolvedValueOnce({ id: 'n-1' });
    await expect(pemberitahu.beritahu(P)).resolves.toBeUndefined();
    expect(saluran.kirim).toHaveBeenCalledTimes(1);
  });
});
