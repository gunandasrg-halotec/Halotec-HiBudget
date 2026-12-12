/**
 * Pengguna pengembangan (US-06) — **hanya untuk basis data pengembangan**.
 *
 *   pnpm seed:dev
 *
 * Alur yang sesungguhnya tidak pernah menetapkan kata sandi dari sisi Admin:
 * pengguna menetapkannya sendiri lewat tautan undangan (FR-44d, SRS-S09, K-37).
 * Sampai undangan dibangun pada US-07, perkakas ini membuat satu pengguna per peran
 * dengan kata sandi dari `SEED_DEV_PASSWORD`, agar layar masuk dapat dicoba.
 *
 * Menolak berjalan bila `NODE_ENV=production`.
 */
import { PrismaClient } from '@prisma/client';
import { KODE_PERAN, NAMA_PERAN, type KodePeran } from '@hibudget/shared';
import { sandikanKataSandi } from '../src/auth/kata-sandi.js';

const prisma = new PrismaClient();

const KATA_SANDI = process.env.SEED_DEV_PASSWORD ?? 'KataSandiPengembangan2026';
const RANAH = process.env.SEED_DEV_DOMAIN ?? 'halotec.co.id';

/** Cakupan contoh: staf kantor memakai cakupan kantornya (K-30). */
const CAKUPAN: Record<KodePeran, 'all' | 'medan' | 'jakarta'> = {
  dir: 'all',
  gaf: 'all',
  amf: 'all',
  ama: 'all',
  staff_mdn: 'medan',
  staff_jkt: 'jakarta',
  admin: 'all',
};

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('seed:dev hanya untuk basis data pengembangan.');
  }

  const hash = await sandikanKataSandi(KATA_SANDI);

  for (const kode of KODE_PERAN) {
    const peran = await prisma.peran.findUniqueOrThrow({ where: { code: kode } });
    const email = `${kode.replace('_', '.')}@${RANAH}`;

    const pengguna = await prisma.pengguna.upsert({
      where: { email },
      update: { passwordHash: hash, status: 'aktif', failedLoginCount: 0, lockedUntil: null },
      create: {
        email,
        name: `${NAMA_PERAN[kode]} (pengembangan)`,
        scope: CAKUPAN[kode],
        status: 'aktif',
        passwordHash: hash,
      },
    });

    await prisma.penggunaPeran.upsert({
      where: { penggunaId_peranId: { penggunaId: pengguna.id, peranId: peran.id } },
      update: {},
      create: { penggunaId: pengguna.id, peranId: peran.id },
    });

    console.log(`  ${email} — ${NAMA_PERAN[kode]} (cakupan ${CAKUPAN[kode]})`);
  }

  console.log('');
  console.log(`Tujuh pengguna pengembangan siap, kata sandi: ${KATA_SANDI}`);
  console.log('Pengguna ini tidak boleh ada di basis data produksi.');
}

main()
  .catch((galat: unknown) => {
    console.error(galat instanceof Error ? galat.message : galat);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
