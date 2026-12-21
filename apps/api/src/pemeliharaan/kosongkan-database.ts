/**
 * Pengosongan database sebelum go-live: menghapus semua data kerja (tahun anggaran, anggaran
 * tahunan, proyek, kas, capex, realisasi, sinkronisasi, impor, notifikasi) dan mempertahankan COA
 * serta pengguna.
 *
 * DIPERTAHANKAN (tidak disentuh):
 *   - COA: `account`, `account_group`
 *   - Pengguna dan akses masuk: `user`, `role`, `user_role`, `user_invitation`, `session`
 *   - Konfigurasi bawaan yang hanya bergantung pada COA: `cash_rule`, `cash_rule_account`,
 *     `csv_import_profile`
 *   - Riwayat tak-dapat-diubah: `audit_log`, `approval` (dilindungi pemicu basis data, SRS-D05, FR-26;
 *     baru ikut dikosongkan dengan `termasukRiwayat`)
 *   - `_prisma_migrations`
 *
 * Satu transaksi, aman diulang. Tanpa `tulis` semua perubahan dibatalkan (hanya ringkasan). Setelah
 * menghapus, jumlah baris tabel yang dipertahankan diperiksa sama; bila beda, transaksi dibatalkan.
 * `TRUNCATE` tanpa CASCADE: bila tabel yang dipertahankan ternyata mengacu ke tabel yang dihapus,
 * perintah gagal dan tidak ada yang berubah.
 */
import type { PrismaClient } from '@prisma/client';

export const TABEL_DIPERTAHANKAN = [
  'account',
  'account_group',
  'user',
  'role',
  'user_role',
  'user_invitation',
  'session',
  'cash_rule',
  'cash_rule_account',
  'csv_import_profile',
  'project_type_account',
] as const;

/** Riwayat tak-dapat-diubah; dipertahankan kecuali diminta. */
export const TABEL_RIWAYAT = ['audit_log', 'approval'] as const;

export const TABEL_DIHAPUS = [
  'annual_cash_amount',
  'annual_cash_line',
  'planned_invoice',
  'annual_budget_line',
  'capex_line',
  'capex_item',
  'real_capex',
  'annual_budget',
  'project_budget_line',
  'project_cost_line',
  'project_actual',
  'jurnal_tag_seen',
  'project_year',
  'project',
  'monthly_cash_amount',
  'monthly_cash_line',
  'monthly_cash_budget',
  'revenue_collection_rule',
  'ap_open',
  'ar_open',
  'real_account_month',
  'real_bank_balance',
  'real_cash_out',
  'real_invoice',
  'real_payment',
  'csv_import',
  'sync_run',
  'notification',
  'fiscal_year',
] as const;

export interface BarisRingkasan {
  tabel: string;
  sebelum: number;
  sesudah: number;
  nasib: 'dihapus' | 'dipertahankan';
}

export interface LaporanKosongkan {
  tulis: boolean;
  tabel: BarisRingkasan[];
  /** Tabel di skema publik yang tidak tercantum di daftar mana pun (harus kosong). */
  takTerdaftar: string[];
}

class Batalkan extends Error {}

const q = (n: string) => `"${n}"`;

async function hitung(tx: Pick<PrismaClient, '$queryRawUnsafe'>, tabel: string): Promise<number> {
  const r = await tx.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM ${q(tabel)}`);
  return Number(r[0]!.n);
}

export async function kosongkanDatabase(
  prisma: PrismaClient,
  opsi: { tulis: boolean; termasukRiwayat?: boolean },
): Promise<LaporanKosongkan> {
  const hapus: string[] = [...TABEL_DIHAPUS, ...(opsi.termasukRiwayat ? TABEL_RIWAYAT : [])];
  const simpan: string[] = [...TABEL_DIPERTAHANKAN, ...(opsi.termasukRiwayat ? [] : TABEL_RIWAYAT)];
  const semua = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  const takTerdaftar = semua
    .map((t) => t.tablename)
    .filter(
      (t) => !hapus.includes(t) && !simpan.includes(t) && !TABEL_RIWAYAT.includes(t as never),
    );
  const laporan: LaporanKosongkan = { tulis: opsi.tulis, tabel: [], takTerdaftar };
  if (takTerdaftar.length > 0) {
    throw new Error(
      `Tabel belum tercantum di skrip pengosongan: ${takTerdaftar.join(', ')}. Tambahkan ke daftar dipertahankan atau dihapus.`,
    );
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const sebelum = new Map<string, number>();
        for (const t of [...hapus, ...simpan]) sebelum.set(t, await hitung(tx, t));
        await tx.$executeRawUnsafe(`TRUNCATE TABLE ${hapus.map(q).join(', ')}`);
        for (const t of [...hapus, ...simpan]) {
          const sesudah = await hitung(tx, t);
          const dihapus = hapus.includes(t);
          if (dihapus ? sesudah !== 0 : sesudah !== sebelum.get(t)) {
            throw new Error(`Pemeriksaan gagal pada tabel ${t}; transaksi dibatalkan.`);
          }
          laporan.tabel.push({
            tabel: t,
            sebelum: sebelum.get(t)!,
            sesudah,
            nasib: dihapus ? 'dihapus' : 'dipertahankan',
          });
        }
        if (!opsi.tulis) throw new Batalkan();
      },
      { timeout: 120_000 },
    );
  } catch (e) {
    if (!(e instanceof Batalkan)) throw e;
  }
  return laporan;
}

export function cetakLaporan(l: LaporanKosongkan): string {
  const baris = (nasib: BarisRingkasan['nasib']) =>
    l.tabel
      .filter((t) => t.nasib === nasib)
      .map((t) => `  ${t.tabel.padEnd(26)} ${String(t.sebelum).padStart(8)} baris`)
      .join('\n');
  const total = l.tabel.filter((t) => t.nasib === 'dihapus').reduce((s, t) => s + t.sebelum, 0);
  return [
    l.tulis ? 'MODE TULIS — perubahan disimpan.' : 'PERIKSA SAJA — tidak ada yang ditulis.',
    '',
    `DIHAPUS (${total} baris):`,
    baris('dihapus'),
    '',
    'DIPERTAHANKAN:',
    baris('dipertahankan'),
  ].join('\n');
}
