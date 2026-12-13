/**
 * Penerima notifikasi alur persetujuan (FR-28): pengguna aktif pemegang peran tertentu.
 *
 * Dipakai bersama transisi anggaran tahunan (API-17) dan anggaran kas (API-25).
 */
import type { KodePeran } from '@hibudget/shared';
import type { PrismaService } from '../prisma/prisma.service.js';

export async function penggunaBerperan(
  prisma: PrismaService,
  peran: readonly KodePeran[],
): Promise<string[]> {
  const baris = await prisma.pengguna.findMany({
    where: { status: 'aktif', peran: { some: { peran: { code: { in: [...peran] } } } } },
    select: { id: true },
  });
  return baris.map((b) => b.id);
}
