/**
 * D2 (pembayaran biaya tahun berjalan) dan D3 (CAPEX) hasil hitung — US-40, FR-14f bag. 2–3,
 * RUL-05, RUL-06, RUL-09, BR-19. Membaca aturan waktu kas, anggaran tahunan dokumen ini (dan
 * dokumen tahun sebelumnya untuk Januari aturan `nxt_*`), lalu memanggil `waktu-kas.ts`.
 * Baris ini tidak disimpan (ENT-17).
 */
import { Prisma } from '@prisma/client';
import { JENIS_AKUN_BIAYA, NAMA_WAKTU_KAS } from '@hibudget/shared';
import type { PrismaService } from '../prisma/prisma.service.js';
import { jumlahDeret, nolBulan } from './hitung.js';
import type { BarisKas } from './tipe.js';
import { hitungBiayaKas, type AturanHitung, type MasukanBiayaKas } from './waktu-kas.js';

type D = Prisma.Decimal;

/** Dokumen yang berlaku untuk suatu tahun, selain itu versi terbaru (pola `AnggaranTahunanService.dokumen`). */
export async function dokumenTahun(prisma: PrismaService, year: number): Promise<string | null> {
  const tahun = await prisma.tahunAnggaran.findUnique({ where: { year } });
  if (!tahun) return null;
  const semua = await prisma.anggaranTahunan.findMany({
    where: { fiscalYearId: tahun.id },
    orderBy: { version: 'desc' },
    select: { id: true, status: true },
  });
  return (semua.find((d) => d.status === 'berlaku') ?? semua[0])?.id ?? null;
}

/** Akrual akun biaya per bulan dalam satu dokumen (Σ semua kategori). */
async function akrualAkun(
  prisma: PrismaService,
  annualBudgetId: string,
): Promise<Map<string, D[]>> {
  const kelompok = await prisma.barisAnggaranTahunan.groupBy({
    by: ['accountId', 'month'],
    where: { annualBudgetId, akun: { type: { in: [...JENIS_AKUN_BIAYA] } } },
    _sum: { amount: true },
  });
  const peta = new Map<string, D[]>();
  for (const k of kelompok) {
    const d = peta.get(k.accountId) ?? nolBulan();
    d[k.month - 1] = d[k.month - 1]!.add(k._sum.amount ?? 0);
    peta.set(k.accountId, d);
  }
  return peta;
}

async function capexBulan(prisma: PrismaService, annualBudgetId: string): Promise<D[]> {
  const kelompok = await prisma.barisCapex.groupBy({
    by: ['month'],
    where: { annualBudgetId },
    _sum: { amount: true },
  });
  const d = nolBulan();
  for (const k of kelompok) d[k.month - 1] = d[k.month - 1]!.add(k._sum.amount ?? 0);
  return d;
}

/** Masukan RUL-05 dari basis data; dipakai juga oleh memo hutang akhir tahun (US-41). */
export async function muatMasukanBiaya(
  prisma: PrismaService,
  year: number,
  annualBudgetId: string,
): Promise<MasukanBiayaKas> {
  const dokLalu = await dokumenTahun(prisma, year - 1);
  const [aturan, akrual, capex, akrualLalu, capexLalu] = await Promise.all([
    prisma.aturanKas.findMany({
      where: { isActive: true },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      include: { akun: { select: { accountId: true } } },
    }),
    akrualAkun(prisma, annualBudgetId),
    capexBulan(prisma, annualBudgetId),
    dokLalu ? akrualAkun(prisma, dokLalu) : null,
    dokLalu ? capexBulan(prisma, dokLalu) : null,
  ]);
  return {
    aturan: aturan.map((r): AturanHitung => ({
      id: r.id,
      label: r.label,
      timing: r.timing,
      isCapex: r.isCapex,
      akunIds: r.akun.map((a) => a.accountId),
    })),
    akrual,
    akrualLalu,
    capex,
    capexLalu,
  };
}

const deret = (bulan: D[]) => ({
  bulan: bulan.map((v) => v.toFixed(2)),
  total: jumlahDeret(bulan).toFixed(2),
});

const barisHitung = (label: string, keterangan: string, bulan: D[]): BarisKas => ({
  id: null,
  label,
  sumber: 'anggaran',
  keterangan,
  dapatDiisi: false,
  dapatDihapus: false,
  refType: null,
  refId: null,
  ...deret(bulan),
});

async function kodeAkun(prisma: PrismaService, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const akun = await prisma.akun.findMany({
    where: { id: { in: ids } },
    select: { code: true },
    orderBy: { code: 'asc' },
  });
  return akun.map((a) => a.code);
}

const daftarKode = (kode: string[]) =>
  kode.length <= 5 ? kode.join(', ') : `${kode.slice(0, 5).join(', ')}, …`;

export interface BiayaKas {
  D2: BarisKas[];
  D3: BarisKas[];
  /** Peringatan bagian D2 (RUL-06, FR-17a). */
  peringatan: string[];
}

export async function barisBiayaKas(
  prisma: PrismaService,
  year: number,
  annualBudgetId: string,
): Promise<BiayaKas> {
  const masukan = await muatMasukanBiaya(prisma, year, annualBudgetId);
  const h = hitungBiayaKas(masukan);
  const capex = masukan.aturan.find((r) => r.isCapex);

  const peringatan: string[] = [];
  const tanpa = await kodeAkun(prisma, h.tanpaAturan);
  if (tanpa.length > 0) {
    peringatan.push(
      `${tanpa.length} akun beranggaran tanpa Aturan Waktu Kas tidak dihitung (${daftarKode(tanpa)})`,
    );
  }
  const ganda = await kodeAkun(prisma, h.ganda);
  if (ganda.length > 0) {
    peringatan.push(
      `${ganda.length} akun dicakup lebih dari satu aturan; dihitung sekali pada aturan pertama (${daftarKode(ganda)})`,
    );
  }

  return {
    D2: h.d2.map((x) => barisHitung(x.aturan.label, NAMA_WAKTU_KAS[x.aturan.timing], x.bulan)),
    D3: [
      barisHitung(
        'CAPEX — perolehan aset',
        capex ? NAMA_WAKTU_KAS[capex.timing] : 'Bulan perolehan (tanpa aturan CAPEX aktif)',
        h.d3,
      ),
    ],
    peringatan,
  };
}
