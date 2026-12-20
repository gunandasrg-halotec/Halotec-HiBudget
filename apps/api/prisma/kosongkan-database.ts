/**
 * Mengosongkan database sebelum go-live; COA dan pengguna dipertahankan.
 *
 *   pnpm -F api db:kosongkan                      # periksa saja: ringkasan baris, tidak menulis
 *   pnpm -F api db:kosongkan -- --tulis           # ringkasan, minta ketik HAPUS, lalu menghapus
 *   pnpm -F api db:kosongkan -- --tulis --yakin   # tanpa pertanyaan (untuk skrip)
 *   pnpm -F api db:kosongkan -- --termasuk-riwayat  # audit_log dan approval ikut dikosongkan
 *
 * Aturan lengkap dan daftar tabel: `src/pemeliharaan/kosongkan-database.ts`.
 */
import { createInterface } from 'node:readline/promises';
import { PrismaClient } from '@prisma/client';
import { cetakLaporan, kosongkanDatabase } from '../src/pemeliharaan/kosongkan-database.js';

const prisma = new PrismaClient();
const argumen = process.argv.slice(2);
const tulis = argumen.includes('--tulis');
const yakin = argumen.includes('--yakin');
const termasukRiwayat = argumen.includes('--termasuk-riwayat');

// Tanpa top-level await: tsx menjalankan berkas ini sebagai CJS di image produksi.
async function main(): Promise<void> {
  try {
    const periksa = await kosongkanDatabase(prisma, { tulis: false, termasukRiwayat });
    console.log(cetakLaporan(periksa));
    if (!tulis) {
      console.log('\nTambahkan --tulis untuk menghapus.');
      return;
    }
    if (!yakin) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const jawab = await rl.question('\nKetik HAPUS untuk menghapus data di atas: ');
      rl.close();
      if (jawab.trim() !== 'HAPUS') {
        console.log('Dibatalkan; tidak ada yang berubah.');
        return;
      }
    }
    const hasil = await kosongkanDatabase(prisma, { tulis: true, termasukRiwayat });
    console.log('\n' + cetakLaporan(hasil));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
