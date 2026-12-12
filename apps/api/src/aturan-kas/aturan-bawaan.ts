/**
 * Aturan waktu kas bawaan (mockup `KAS_RULES`, US-18). Dipasang sekali, hanya bila belum ada
 * aturan sama sekali, sehingga aturan yang sudah disunting AMF tidak pernah ditimpa.
 */
import type { PrismaClient } from '@prisma/client';
import { ATURAN_KAS_BAWAAN, JENIS_AKUN_BIAYA } from '@hibudget/shared';

export async function pasangAturanBawaan(prisma: PrismaClient): Promise<number> {
  if ((await prisma.aturanKas.count()) > 0) return 0;
  const biaya = await prisma.akun.findMany({
    where: { isGroup: false, type: { in: [...JENIS_AKUN_BIAYA] } },
    select: { id: true, code: true },
  });
  let urut = 0;
  for (const r of ATURAN_KAS_BAWAAN) {
    const akun = biaya.filter((a) => r.awalan.some((p) => a.code.startsWith(p)));
    urut += 1;
    await prisma.aturanKas.create({
      data: {
        label: r.label,
        timing: r.waktu,
        isCapex: r.capex ?? false,
        sort: urut,
        akun: { create: akun.map((a) => ({ accountId: a.id })) },
      },
    });
  }
  return ATURAN_KAS_BAWAAN.length;
}
