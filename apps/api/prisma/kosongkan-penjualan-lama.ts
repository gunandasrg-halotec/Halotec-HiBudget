/**
 * US-91 (Sprint 14) — pengosongan data penjualan lama pada dokumen draf.
 *
 *   pnpm -F api db:kosongkan-penjualan                 # periksa saja: ringkasan, tanpa menulis
 *   pnpm -F api db:kosongkan-penjualan -- --tulis      # ringkasan, lalu menulis
 *   pnpm -F api db:kosongkan-penjualan -- --tahun 2027 --tahun 2028
 *
 * Aturan lengkap ada di `src/proyek/kosongkan-penjualan.ts`. Aman dijalankan berulang.
 */
import { PrismaClient } from '@prisma/client';
import { cetakLaporan, kosongkanPenjualanLama } from '../src/proyek/kosongkan-penjualan.js';

const prisma = new PrismaClient();
const argumen = process.argv.slice(2);
const tulis = argumen.includes('--tulis');
const tahun: number[] = [];
argumen.forEach((a, i) => {
  if (a === '--tahun') tahun.push(Number(argumen[i + 1]));
});

// Tanpa top-level await: tsx menjalankan berkas ini sebagai CJS di image produksi.
async function main(): Promise<void> {
  try {
    const periksa = await kosongkanPenjualanLama(prisma, {
      tulis: false,
      ...(tahun.length > 0 ? { tahun } : {}),
    });
    console.log(cetakLaporan(periksa));
    if (tulis) {
      const hasil = await kosongkanPenjualanLama(prisma, {
        tulis: true,
        ...(tahun.length > 0 ? { tahun } : {}),
      });
      console.log('\n' + cetakLaporan(hasil));
    } else {
      console.log('\nTambahkan --tulis untuk menyimpan.');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
