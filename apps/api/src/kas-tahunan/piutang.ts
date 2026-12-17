/**
 * B1 — penagihan piutang awal tahun dari piutang terbuka Jurnal (US-36, FR-14e, FR-35a,
 * API-21, ENT-32, ENT-17, ENT-18).
 *
 * Sumber: potret `ar_open` terbaru sebelum 1 Januari tahun anggaran (idealnya 31 Des tahun
 * lalu). Satu baris B1 per invoice (rincian `invoice`) atau per pelanggan (rincian `customer`;
 * ekspor umur piutang Jurnal saat ini hanya per pelanggan). Tarik ulang bersifat idempoten:
 * baris lama dicocokkan dengan kunci stabil (nomor invoice / nama pelanggan — id `ar_open`
 * berganti tiap impor), jadwal yang sudah diisi dipertahankan, baris yang piutangnya sudah
 * lunas dihapus. Jumlah jadwal satu baris tidak boleh melebihi sisa piutangnya.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, type AnggaranTahunan } from '@prisma/client';
import { formatUang } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';
import { galat } from '../galat.js';
import type { AktorKas } from './kas-tahunan.service.js';

type D = Prisma.Decimal;
type Klien = Prisma.TransactionClient | PrismaService;

/** `ref_type` baris B1 yang berasal dari piutang terbuka. */
export const REF_PIUTANG = 'ar_open';

/** Kode peringatan API-21: potret lebih awal dari 31 Desember tahun sebelumnya (K-52, FR-35a). */
export const POTRET_BELUM_31_DESEMBER = 'potret_belum_31_desember';

/** Catatan layar untuk posisi yang belum per 31 Desember (tanpa kode acuan, K-42). */
export const CATATAN_POTRET_BELUM_31_DESEMBER =
  'Posisi per tanggal tarik, bukan 31 Desember — tarik ulang setelah tutup buku.';

/** `true` bila tanggal potret lebih awal dari 31 Desember tahun sebelum `year` (K-52). */
export function potretBelum31Desember(tanggal: Date, year: number): boolean {
  return tanggal.getTime() < Date.UTC(year - 1, 11, 31);
}

/** Bagian piutang pada jawaban API-21. */
export interface HasilTarikPiutang {
  /** Tanggal potret `ar_open` yang dipakai (YYYY-MM-DD). */
  potret: string;
  ditambah: number;
  diperbarui: number;
  dihapus: number;
  /** Jumlah baris B1 dari piutang terbuka sesudah penarikan. */
  total: number;
  /** Jumlah sisa piutang seluruh baris (rupiah, string desimal). */
  sisa: string;
  /** Kode peringatan; `potret_belum_31_desember` bila potret lebih awal dari 31 Desember. */
  peringatan: string[];
}

/** Satu baris piutang terbuka yang relevan untuk B1. */
export interface Piutang {
  id: string;
  granularity: 'invoice' | 'customer';
  invoiceNumber: string | null;
  customer: string;
  dueDate: Date | null;
  outstanding: D;
}

/** Baris B1 tersimpan yang berasal dari piutang terbuka. */
export interface BarisPiutangLama {
  id: string;
  label: string;
  /** Piutang `ar_open` yang dirujuk saat ini, bila masih ada. */
  piutang: Piutang | null;
}

const perInvoice = (p: Piutang): boolean => p.granularity === 'invoice' && !!p.invoiceNumber;

/** Kunci stabil antarimpor: nomor invoice, atau nama pelanggan untuk rincian per pelanggan. */
export function kunciPiutang(p: Piutang): string {
  return perInvoice(p) ? `invoice:${p.invoiceNumber!.trim()}` : `customer:${p.customer.trim()}`;
}

/** Label baris B1: "<nomor invoice> · <pelanggan>" atau nama pelanggan. */
export function labelPiutang(p: Piutang): string {
  return perInvoice(p) ? `${p.invoiceNumber!.trim()} · ${p.customer.trim()}` : p.customer.trim();
}

/** Kunci baris lama dari labelnya (bila piutang rujukannya sudah tidak ada). */
export function kunciDariLabel(label: string): string {
  const i = label.indexOf(' · ');
  return i > 0 ? `invoice:${label.slice(0, i).trim()}` : `customer:${label.trim()}`;
}

/**
 * Jadwal awal baris baru: seluruh sisa piutang pada bulan jatuh tempo bila jatuh tempo di tahun
 * anggaran; selain itu (sudah lewat, tahun berikutnya, atau tanpa tanggal) pada Januari.
 */
export function jadwalAwal(p: Pick<Piutang, 'dueDate' | 'outstanding'>, year: number): D[] {
  const bulan = Array.from({ length: 12 }, () => new Prisma.Decimal(0));
  const jt = p.dueDate;
  const i = jt && jt.getUTCFullYear() === year ? jt.getUTCMonth() : 0;
  bulan[i] = new Prisma.Decimal(p.outstanding);
  return bulan;
}

export interface RencanaTarik {
  tambah: Piutang[];
  perbarui: { lineId: string; piutang: Piutang }[];
  hapus: string[];
}

/** Mencocokkan baris lama dengan piutang terbaru berdasarkan kunci stabil (fungsi murni). */
export function rencanakanTarik(lama: BarisPiutangLama[], baru: Piutang[]): RencanaTarik {
  const sisa = new Map<string, string[]>();
  for (const b of lama) {
    const k = b.piutang ? kunciPiutang(b.piutang) : kunciDariLabel(b.label);
    sisa.set(k, [...(sisa.get(k) ?? []), b.id]);
  }
  const rencana: RencanaTarik = { tambah: [], perbarui: [], hapus: [] };
  for (const p of baru) {
    const cocok = sisa.get(kunciPiutang(p))?.shift();
    if (cocok) rencana.perbarui.push({ lineId: cocok, piutang: p });
    else rencana.tambah.push(p);
  }
  for (const id of sisa.values()) rencana.hapus.push(...id);
  return rencana;
}

/** Urutan baris B1: jatuh tempo terdekat dahulu (tanpa tanggal di akhir), lalu label. */
export function urutkanPiutang(daftar: Piutang[]): Piutang[] {
  const t = (p: Piutang) => p.dueDate?.getTime() ?? Number.POSITIVE_INFINITY;
  return [...daftar].sort(
    (a, b) => t(a) - t(b) || labelPiutang(a).localeCompare(labelPiutang(b), 'id'),
  );
}

const pilihPiutang = {
  id: true,
  granularity: true,
  invoiceNumber: true,
  customer: true,
  dueDate: true,
  outstanding: true,
} as const;

/**
 * Potret `ar_open` terbaru sebelum 1 Januari `year`; hanya sisa piutang > 0. `null` bila belum
 * ada potret (API-21 baru gagal bila potret hutang juga tidak ada, US-39).
 */
export async function potretPiutang(
  db: Klien,
  year: number,
): Promise<{ tanggal: Date; baris: Piutang[] } | null> {
  const sebelum = new Date(Date.UTC(year, 0, 1));
  const terbaru = await db.piutangTerbuka.findFirst({
    where: { snapshotDate: { lt: sebelum } },
    orderBy: [{ snapshotDate: 'desc' }, { sinkron: { startedAt: 'desc' } }],
    select: { snapshotDate: true, syncRunId: true },
  });
  if (!terbaru) return null;
  const baris = await db.piutangTerbuka.findMany({
    where: {
      snapshotDate: terbaru.snapshotDate,
      syncRunId: terbaru.syncRunId,
      outstanding: { gt: 0 },
    },
    select: pilihPiutang,
  });
  return { tanggal: terbaru.snapshotDate, baris };
}

/** Piutang rujukan baris B1 (`ref_type = ar_open`), menurut id baris. */
async function rujukanPiutang(
  db: Klien,
  baris: { id: string; refType: string | null; refId: string | null }[],
): Promise<Map<string, Piutang>> {
  const ref = baris.filter((b) => b.refType === REF_PIUTANG && b.refId);
  if (ref.length === 0) return new Map();
  const piutang = await db.piutangTerbuka.findMany({
    where: { id: { in: ref.map((b) => b.refId!) } },
    select: pilihPiutang,
  });
  const perId = new Map(piutang.map((p) => [p.id, p]));
  const hasil = new Map<string, Piutang>();
  for (const b of ref) {
    const p = perId.get(b.refId!);
    if (p) hasil.set(b.id, p);
  }
  return hasil;
}

/**
 * API-18 — keterangan baris B1 dari piutang terbuka (mockup `src('j','Invoice 2026')`),
 * ditambah sisa piutang dan bagian yang belum dijadwalkan atau kelebihan jadwal.
 */
export async function keteranganPiutang(
  db: Klien,
  year: number,
  baris: {
    id: string;
    section: string;
    refType: string | null;
    refId: string | null;
    nilai: { amount: D }[];
  }[],
): Promise<Map<string, string>> {
  const b1 = baris.filter((b) => b.section === 'B1');
  const rujukan = await rujukanPiutang(db, b1);
  const hasil = new Map<string, string>();
  for (const b of b1) {
    const p = rujukan.get(b.id);
    if (!p) continue;
    const jadwal = b.nilai.reduce((s, n) => s.plus(n.amount), new Prisma.Decimal(0));
    const selisih = p.outstanding.minus(jadwal);
    const bagian = [`Invoice ${year - 1}`];
    if (!perInvoice(p)) bagian.push('per pelanggan');
    bagian.push(`sisa ${formatUang(p.outstanding.toFixed(2))}`);
    if (selisih.gt(0)) bagian.push(`belum dijadwalkan ${formatUang(selisih.toFixed(2))}`);
    if (selisih.lt(0)) bagian.push(`melebihi sisa ${formatUang(selisih.neg().toFixed(2))}`);
    hasil.set(b.id, bagian.join(' · '));
  }
  return hasil;
}

/**
 * API-19 — "total tidak melebihi sisa piutang" (US-36): jumlah 12 bulan baris B1 ber-rujukan
 * `ar_open` sesudah perubahan tidak boleh melebihi sisa piutangnya. Pengurangan tetap
 * diterima walau jumlahnya masih di atas sisa (mis. sisa turun pada tarik ulang), agar
 * pengguna dapat membetulkannya sel demi sel.
 */
export async function periksaSisaPiutang(
  db: Klien,
  baris: {
    id: string;
    section: string;
    label: string;
    refType: string | null;
    refId: string | null;
  }[],
  perubahan: { lineId: string; month: number; amount: string }[],
): Promise<void> {
  const rujukan = await rujukanPiutang(
    db,
    baris.filter((b) => b.section === 'B1'),
  );
  await periksaSisaRujukan(
    db,
    baris,
    perubahan,
    rujukan,
    (label, jadwal, sisa) => `Jadwal tagih ${label} (${jadwal}) melebihi sisa piutang ${sisa}.`,
  );
}

/**
 * Pemeriksaan bersama B1/D1 (US-36, US-39): jumlah jadwal baris ber-rujukan sesudah perubahan
 * tidak boleh melebihi sisa rujukannya, kecuali perubahan itu mengurangi jumlahnya.
 */
export async function periksaSisaRujukan(
  db: Klien,
  baris: { id: string; label: string }[],
  perubahan: { lineId: string; month: number; amount: string }[],
  rujukan: Map<string, { outstanding: D }>,
  pesan: (label: string, jadwal: string, sisa: string) => string,
): Promise<void> {
  if (rujukan.size === 0) return;
  const nilai = await db.nilaiKasTahunan.findMany({
    where: { annualCashLineId: { in: [...rujukan.keys()] } },
  });
  for (const [lineId, p] of rujukan) {
    const bulan = new Map<number, D>();
    for (const n of nilai) if (n.annualCashLineId === lineId) bulan.set(n.month, n.amount);
    const jumlah = (m: Map<number, D>) =>
      [...m.values()].reduce((s, v) => s.plus(v), new Prisma.Decimal(0));
    const sebelum = jumlah(bulan);
    for (const u of perubahan) {
      if (u.lineId === lineId) bulan.set(u.month, new Prisma.Decimal(u.amount));
    }
    const sesudah = jumlah(bulan);
    if (sesudah.gt(p.outstanding) && sesudah.gt(sebelum)) {
      const label = baris.find((b) => b.id === lineId)!.label;
      throw new BadRequestException(
        galat(
          'ERR-01',
          pesan(label, formatUang(sesudah.toFixed(2)), formatUang(p.outstanding.toFixed(2))),
        ),
      );
    }
  }
}

@Injectable()
export class PiutangKasService {
  constructor(private readonly audit: AuditService) {}

  /**
   * API-21 (bagian piutang) — menarik piutang terbuka menjadi baris B1 di dalam transaksi
   * penarikan (lihat `tarik-aging.ts`). `null` bila belum ada potret piutang.
   */
  async tarikPiutang(
    trx: Prisma.TransactionClient,
    dok: Pick<AnggaranTahunan, 'id' | 'version' | 'status'>,
    year: number,
    aktor: AktorKas,
  ): Promise<HasilTarikPiutang | null> {
    const ada = await potretPiutang(trx, year);
    if (!ada) return null;
    const { tanggal, baris } = ada;
    const piutang = urutkanPiutang(baris);
    const tersimpan = await trx.barisKasTahunan.findMany({
      where: { annualBudgetId: dok.id, section: 'B1', refType: REF_PIUTANG },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
    });
    const rujukan = await rujukanPiutang(trx, tersimpan);
    const lama: BarisPiutangLama[] = tersimpan.map((b) => ({
      id: b.id,
      label: b.label,
      piutang: rujukan.get(b.id) ?? null,
    }));
    const rencana = rencanakanTarik(lama, piutang);
    const urutan = new Map(piutang.map((p, i) => [p.id, i]));
    const labelLama = new Map(tersimpan.map((b) => [b.id, b.label]));

    if (rencana.hapus.length > 0) {
      await trx.barisKasTahunan.deleteMany({ where: { id: { in: rencana.hapus } } });
    }
    for (const { lineId, piutang: p } of rencana.perbarui) {
      await trx.barisKasTahunan.update({
        where: { id: lineId },
        data: {
          refId: p.id,
          label: labelPiutang(p),
          sort: urutan.get(p.id)!,
          updatedBy: aktor.id,
        },
      });
    }
    for (const p of rencana.tambah) {
      const b = await trx.barisKasTahunan.create({
        data: {
          annualBudgetId: dok.id,
          section: 'B1',
          source: 'jurnal',
          label: labelPiutang(p),
          refType: REF_PIUTANG,
          refId: p.id,
          sort: urutan.get(p.id)!,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      const jadwal = jadwalAwal(p, year);
      await trx.nilaiKasTahunan.createMany({
        data: jadwal.flatMap((amount, i) =>
          amount.isZero()
            ? []
            : [{ annualCashLineId: b.id, month: i + 1, amount, updatedBy: aktor.id }],
        ),
      });
    }

    const potret = tanggal.toISOString().slice(0, 10);
    const sisa = piutang.reduce((s, p) => s.plus(p.outstanding), new Prisma.Decimal(0));
    const hasil: HasilTarikPiutang = {
      potret,
      ditambah: rencana.tambah.length,
      diperbarui: rencana.perbarui.length,
      dihapus: rencana.hapus.length,
      total: piutang.length,
      sisa: sisa.toFixed(2),
      peringatan: potretBelum31Desember(tanggal, year) ? [POTRET_BELUM_31_DESEMBER] : [],
    };
    await this.audit.catat(
      {
        actorUserId: aktor.id,
        actorRole: aktor.peran,
        action: 'kas_tahunan.piutang_ditarik',
        entity: 'annual_budget',
        entityId: dok.id,
        summary:
          `Menarik piutang terbuka per ${potret} ke B1 kas tahunan ${year} v${dok.version}: ` +
          `${hasil.ditambah} ditambah, ${hasil.diperbarui} diperbarui, ${hasil.dihapus} dihapus` +
          tandaBerlaku(dok.status),
        before: { baris: tersimpan.map((b) => b.label) },
        after: {
          potret,
          ditambah: rencana.tambah.map(labelPiutang),
          diperbarui: rencana.perbarui.map((x) => labelPiutang(x.piutang)),
          dihapus: rencana.hapus.map((id) => labelLama.get(id)!),
        },
      },
      trx,
    );
    return hasil;
  }
}
