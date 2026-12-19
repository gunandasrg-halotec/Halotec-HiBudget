/**
 * US-91 (Sprint 14) — pengosongan data penjualan lama.
 *
 * Baris penjualan dokumen tahunan (akun penjualan, ENT-15) dari model lama dihapus lalu
 * dibangun ulang dari nilai proyek (US-86; Leads tidak diproyeksikan). Target Penjualan tidak
 * disentuh (dibiarkan kosong untuk diisi Direktur).
 *
 * - Hanya dokumen **draf** pada tahun cakupan (awal: 2027) yang menjadi dokumen yang dipakai
 *   tahun itu (`dokumenTahun`). Dokumen berlaku, diajukan, atau ditutup tidak disentuh dan
 *   dilaporkan sebagai temuan, begitu pula draf yang bukan dokumen yang dipakai.
 * - Idempoten: bila proyeksi sudah sama dengan hasil bangun ulang, dokumen tidak diubah dan
 *   tidak dicatat.
 * - Setiap dokumen yang berubah dicatat di Log Audit (baris dihapus, total sebelum → sesudah).
 * - Tanpa `tulis`, hanya menghitung dan melaporkan (semua perubahan dibatalkan).
 */
import { Prisma, type PrismaClient } from '@prisma/client';
import { bangunUlangProyeksi } from './proyeksi.js';
import { NOL, dokumenTahun } from './nilai-proyek.js';

export interface TemuanDokumen {
  tahun: number;
  versi: number;
  status: string;
  /** `diubah`: ada selisih; `bersih`: sudah sama; `dilewati`: tidak disentuh. */
  hasil: 'diubah' | 'bersih' | 'dilewati';
  alasan: string | null;
  barisDihapus: number;
  barisDibuat: number;
  totalSebelum: string;
  totalSesudah: string;
}

export interface LaporanKosongkan {
  tulis: boolean;
  dokumen: TemuanDokumen[];
}

class Batalkan extends Error {}

type Foto = Map<string, string>;

async function foto(klien: Prisma.TransactionClient, dokId: string): Promise<Foto> {
  const baris = await klien.barisAnggaranTahunan.findMany({
    where: { annualBudgetId: dokId, akun: { type: 'revenue' } },
    select: { accountId: true, category: true, month: true, amount: true },
  });
  return new Map(
    baris.map((b) => [`${b.accountId}|${b.category ?? ''}|${b.month}`, b.amount.toFixed(2)]),
  );
}

const jumlah = (f: Foto) => [...f.values()].reduce((t, v) => t.add(v), NOL);
const sama = (a: Foto, b: Foto) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

export async function kosongkanPenjualanLama(
  prisma: PrismaClient,
  opsi: { tahun?: number[]; tulis: boolean; aktorId?: string | null },
): Promise<LaporanKosongkan> {
  const tahunCakupan = opsi.tahun ?? [2027];
  const laporan: LaporanKosongkan = { tulis: opsi.tulis, dokumen: [] };
  const tahunDb = await prisma.tahunAnggaran.findMany({
    where: { year: { in: tahunCakupan } },
    orderBy: { year: 'asc' },
  });

  for (const t of tahunDb) {
    const semua = await prisma.anggaranTahunan.findMany({
      where: { fiscalYearId: t.id },
      orderBy: { version: 'asc' },
    });
    const dipakai = await dokumenTahun(prisma, t.id);
    for (const d of semua) {
      const dasar = { tahun: t.year, versi: d.version, status: d.status };
      const lewati = async (alasan: string) => {
        const f = await prisma.barisAnggaranTahunan.aggregate({
          where: { annualBudgetId: d.id, akun: { type: 'revenue' } },
          _sum: { amount: true },
          _count: true,
        });
        laporan.dokumen.push({
          ...dasar,
          hasil: 'dilewati',
          alasan,
          barisDihapus: 0,
          barisDibuat: 0,
          totalSebelum: (f._sum.amount ?? NOL).toFixed(2),
          totalSesudah: (f._sum.amount ?? NOL).toFixed(2),
        });
      };
      if (d.status !== 'draf') {
        await lewati(`berstatus ${d.status}; hanya dokumen draf yang dikosongkan`);
        continue;
      }
      if (dipakai?.id !== d.id) {
        await lewati('draf, tetapi bukan dokumen yang dipakai tahun itu');
        continue;
      }

      let temuan: TemuanDokumen | null = null;
      try {
        await prisma.$transaction(async (trx) => {
          const sebelum = await foto(trx, d.id);
          await bangunUlangProyeksi(trx, t.id, opsi.aktorId ?? null);
          const sesudah = await foto(trx, d.id);
          const berubah = !sama(sebelum, sesudah);
          temuan = {
            ...dasar,
            hasil: berubah ? 'diubah' : 'bersih',
            alasan: null,
            barisDihapus: sebelum.size,
            barisDibuat: sesudah.size,
            totalSebelum: jumlah(sebelum).toFixed(2),
            totalSesudah: jumlah(sesudah).toFixed(2),
          };
          if (berubah && opsi.tulis) {
            await trx.logAudit.create({
              data: {
                actorUserId: opsi.aktorId ?? null,
                actorRole: null,
                action: 'anggaran_tahunan.penjualan_dikosongkan',
                entity: 'annual_budget',
                entityId: d.id,
                summary: `Pengosongan penjualan lama ${t.year} v${d.version}: ${sebelum.size} baris dihapus, ${sesudah.size} dibangun dari nilai proyek; total ${jumlah(sebelum).toFixed(2)} → ${jumlah(sesudah).toFixed(2)}`,
                before: { baris: sebelum.size, total: jumlah(sebelum).toFixed(2) },
                after: { baris: sesudah.size, total: jumlah(sesudah).toFixed(2) },
              },
            });
            return;
          }
          throw new Batalkan();
        });
      } catch (e) {
        if (!(e instanceof Batalkan)) throw e;
      }
      if (temuan) laporan.dokumen.push(temuan);
    }
  }
  return laporan;
}

export function cetakLaporan(l: LaporanKosongkan): string {
  const rp = (v: string) => new Intl.NumberFormat('id-ID').format(Number(v));
  const baris = l.dokumen.map((d) => {
    const kepala = `${d.tahun} v${d.versi} (${d.status}): ${d.hasil.toUpperCase()}`;
    if (d.hasil === 'dilewati') {
      return `${kepala} — ${d.alasan}. Baris penjualan tersisa, total ${rp(d.totalSebelum)} (temuan, tidak disentuh).`;
    }
    return `${kepala} — ${d.barisDihapus} baris dihapus, ${d.barisDibuat} dibangun dari nilai proyek; total ${rp(d.totalSebelum)} → ${rp(d.totalSesudah)}.`;
  });
  if (baris.length === 0) baris.push('Tidak ada dokumen pada cakupan tahun yang diminta.');
  return [
    l.tulis ? 'MODE TULIS — perubahan disimpan.' : 'PERIKSA SAJA — tidak ada yang ditulis.',
    ...baris,
  ].join('\n');
}
