/**
 * Data awal HiBudget (SRS-O04): tujuh peran dan satu pengguna Admin.
 *
 * Bersifat idempotent — dapat dijalankan berulang tanpa menggandakan baris.
 * Kata sandi tidak pernah ditetapkan di sini: pengguna Admin dibuat berstatus
 * `menunggu_aktivasi` dan menetapkan kata sandinya sendiri lewat tautan undangan
 * (FR-44d, SRS-S09, K-37).
 *
 * Aturan waktu kas dan aturan penagihan bawaan menyusul pada US-18 dan US-13.
 */
import { PrismaClient } from '@prisma/client';
import { KODE_PERAN, NAMA_PERAN, PERAN_SUPER } from '@hibudget/shared';

const prisma = new PrismaClient();

const SUREL_ADMIN = process.env.SEED_ADMIN_EMAIL ?? 'admin@halotec.co.id';
const NAMA_ADMIN = process.env.SEED_ADMIN_NAME ?? 'Admin HiBudget';

async function seedPeran(): Promise<void> {
  for (const [urutan, code] of KODE_PERAN.entries()) {
    await prisma.peran.upsert({
      where: { code },
      update: { name: NAMA_PERAN[code], isSuper: code === PERAN_SUPER, sort: urutan + 1 },
      create: { code, name: NAMA_PERAN[code], isSuper: code === PERAN_SUPER, sort: urutan + 1 },
    });
  }
  console.log(`Peran siap: ${KODE_PERAN.length} baris.`);
}

async function seedAdmin(): Promise<void> {
  const peranAdmin = await prisma.peran.findUniqueOrThrow({ where: { code: 'admin' } });

  const admin = await prisma.pengguna.upsert({
    where: { email: SUREL_ADMIN },
    update: {},
    create: {
      email: SUREL_ADMIN,
      name: NAMA_ADMIN,
      scope: 'all',
      status: 'menunggu_aktivasi',
    },
  });

  await prisma.penggunaPeran.upsert({
    where: { penggunaId_peranId: { penggunaId: admin.id, peranId: peranAdmin.id } },
    update: {},
    create: { penggunaId: admin.id, peranId: peranAdmin.id },
  });

  console.log(
    `Pengguna Admin siap: ${admin.email} (status ${admin.status}; kata sandi ditetapkan lewat tautan undangan).`,
  );
}

async function main(): Promise<void> {
  await seedPeran();
  await seedAdmin();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (galat: unknown) => {
    console.error('Seed gagal:', galat);
    await prisma.$disconnect();
    process.exit(1);
  });
