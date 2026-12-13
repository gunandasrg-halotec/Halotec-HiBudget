/**
 * B3 — bunga bank dari anggaran tahunan (US-38, FR-14e bag. 3, RUL-08 "bunga dari anggaran").
 *
 * Mockup `cyTotals`: `other = S.bud['8-10000'] + S.cy.other`. Nilai per bulan = Σ
 * `annual_budget_line` akun berawalan `8-1` (pendapatan bunga, mockup `sumPre(['8-1'])`) pada
 * dokumen yang sama. Baris ini hasil hitung (tidak disimpan) dan selalu tampil, bernilai nol
 * bila anggaran belum punya baris bunga.
 */
import { jumlahDeret, nolBulan } from './hitung.js';
import type { KonteksTurunan } from './turunan.js';
import type { BarisKas } from './tipe.js';

/** Awalan kode akun pendapatan bunga (mockup `sumPre(['8-1'])`). */
export const AWALAN_AKUN_BUNGA = '8-1';

export async function barisBungaB3(k: KonteksTurunan): Promise<BarisKas> {
  const daftar = await k.prisma.barisAnggaranTahunan.findMany({
    where: { annualBudgetId: k.annualBudgetId, akun: { code: { startsWith: AWALAN_AKUN_BUNGA } } },
    select: { month: true, amount: true },
  });
  const bulan = nolBulan();
  for (const b of daftar) bulan[b.month - 1] = bulan[b.month - 1]!.add(b.amount);
  return {
    id: null,
    label: 'Bunga bank (8-10000)',
    sumber: 'anggaran',
    keterangan: 'Anggaran tahunan',
    dapatDiisi: false,
    dapatDihapus: false,
    refType: null,
    refId: null,
    bulan: bulan.map((v) => v.toFixed(2)),
    total: jumlahDeret(bulan).toFixed(2),
  };
}

/** Kontribusi B3 untuk kait `barisTurunan`. */
export async function turunanB3(k: KonteksTurunan): Promise<{ B3: BarisKas[] }> {
  return { B3: [await barisBungaB3(k)] };
}
