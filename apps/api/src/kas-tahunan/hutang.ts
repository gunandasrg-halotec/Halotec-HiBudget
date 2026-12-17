/**
 * D1 — pembayaran hutang & kewajiban awal tahun dari hutang terbuka Jurnal (US-39, FR-14f,
 * FR-35a, BR-19, API-21, ENT-33, ENT-17, ENT-18).
 *
 * Sumber ganda pada potret `ap_open` terbaru sebelum 1 Januari tahun anggaran:
 * - `source_kind = 'aging'` — laporan umur hutang, per tagihan (`bill_number`) atau per pemasok;
 * - `source_kind = 'neraca'` — saldo akun kewajiban jangka pendek (pajak, BPJS, akrual, hutang
 *   lain), karena umur hutang dapat kosong (seperti per 30/11/2026).
 *
 * Satu baris D1 per baris `ap_open`. Tarik ulang idempoten seperti B1 (US-36): dicocokkan dengan
 * kunci stabil (nomor tagihan / pemasok / kode akun), jadwal yang sudah diisi dipertahankan,
 * baris yang kewajibannya sudah tidak ada dihapus. Jumlah jadwal tidak boleh melebihi sisanya.
 */
import { Injectable } from '@nestjs/common';
import { Prisma, type AnggaranTahunan } from '@prisma/client';
import { formatUang } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';
import { AWALAN_HUTANG_USAHA } from '../jurnal/kewajiban-neraca.js';
import {
  POTRET_BELUM_31_DESEMBER,
  jadwalAwal,
  periksaSisaRujukan,
  potretBelum31Desember,
} from './piutang.js';
import type { AktorKas } from './kas-tahunan.service.js';

type D = Prisma.Decimal;
type Klien = Prisma.TransactionClient | PrismaService;

/** `ref_type` baris D1 yang berasal dari hutang terbuka. */
export const REF_HUTANG = 'ap_open';

/** Bagian hutang pada jawaban API-21. */
export interface HasilTarikHutang {
  /** Tanggal potret `ap_open` yang dipakai (YYYY-MM-DD). */
  potret: string;
  ditambah: number;
  diperbarui: number;
  dihapus: number;
  /** Jumlah baris D1 dari hutang terbuka sesudah penarikan. */
  total: number;
  /** Jumlah sisa kewajiban seluruh baris (rupiah, string desimal). */
  sisa: string;
  /** Kode peringatan; `potret_belum_31_desember` bila potret lebih awal dari 31 Desember. */
  peringatan: string[];
}

/** Satu baris hutang terbuka yang relevan untuk D1. */
export interface Hutang {
  id: string;
  sourceKind: 'aging' | 'neraca';
  billNumber: string | null;
  supplier: string | null;
  accountId: string | null;
  akun: { code: string; name: string } | null;
  dueDate: Date | null;
  outstanding: D;
}

/** Baris D1 tersimpan yang berasal dari hutang terbuka. */
export interface BarisHutangLama {
  id: string;
  label: string;
  /** Kode akun baris (baris bersumber neraca menyimpan `account_id`). */
  kodeAkun: string | null;
  /** Hutang `ap_open` yang dirujuk saat ini, bila masih ada. */
  hutang: Hutang | null;
}

const dariNeraca = (h: Hutang): boolean => h.sourceKind === 'neraca' && !!h.akun;
const perTagihan = (h: Hutang): boolean => !dariNeraca(h) && !!h.billNumber?.trim();
const pemasok = (h: Hutang): string => (h.supplier ?? '').trim();

/** Kunci stabil antarimpor: kode akun (neraca), nomor tagihan, atau nama pemasok. */
export function kunciHutang(h: Hutang): string {
  if (dariNeraca(h)) return `akun:${h.akun!.code}`;
  return perTagihan(h) ? `tagihan:${h.billNumber!.trim()}` : `pemasok:${pemasok(h)}`;
}

/** Label baris D1: "<kode akun> <nama akun>", "<nomor tagihan> · <pemasok>", atau pemasok. */
export function labelHutang(h: Hutang): string {
  if (dariNeraca(h)) return `${h.akun!.code} ${h.akun!.name.trim()}`;
  if (!perTagihan(h)) return pemasok(h);
  return pemasok(h) ? `${h.billNumber!.trim()} · ${pemasok(h)}` : h.billNumber!.trim();
}

/** Kunci baris lama bila hutang rujukannya sudah tidak ada. */
export function kunciDariBaris(b: Pick<BarisHutangLama, 'label' | 'kodeAkun'>): string {
  if (b.kodeAkun) return `akun:${b.kodeAkun}`;
  const i = b.label.indexOf(' · ');
  return i > 0 ? `tagihan:${b.label.slice(0, i).trim()}` : `pemasok:${b.label.trim()}`;
}

/**
 * Jadwal awal baris baru. Umur hutang: seluruh sisa pada bulan jatuh tempo bila jatuh tempo di
 * tahun anggaran, selain itu Januari. Neraca: Januari — pajak dan BPJS disetor bulan berikutnya.
 */
export function jadwalAwalHutang(
  h: Pick<Hutang, 'sourceKind' | 'dueDate' | 'outstanding'>,
  year: number,
): D[] {
  return jadwalAwal(
    { dueDate: h.sourceKind === 'aging' ? h.dueDate : null, outstanding: h.outstanding },
    year,
  );
}

export interface RencanaTarikHutang {
  tambah: Hutang[];
  perbarui: { lineId: string; hutang: Hutang }[];
  hapus: string[];
}

/** Mencocokkan baris lama dengan hutang terbaru berdasarkan kunci stabil (fungsi murni). */
export function rencanakanTarikHutang(lama: BarisHutangLama[], baru: Hutang[]): RencanaTarikHutang {
  const sisa = new Map<string, string[]>();
  for (const b of lama) {
    const k = b.hutang ? kunciHutang(b.hutang) : kunciDariBaris(b);
    sisa.set(k, [...(sisa.get(k) ?? []), b.id]);
  }
  const rencana: RencanaTarikHutang = { tambah: [], perbarui: [], hapus: [] };
  for (const h of baru) {
    const cocok = sisa.get(kunciHutang(h))?.shift();
    if (cocok) rencana.perbarui.push({ lineId: cocok, hutang: h });
    else rencana.tambah.push(h);
  }
  for (const id of sisa.values()) rencana.hapus.push(...id);
  return rencana;
}

/**
 * Urutan baris D1: umur hutang dahulu (jatuh tempo terdekat, tanpa tanggal di akhir, lalu
 * label), kemudian kewajiban neraca menurut kode akun.
 */
export function urutkanHutang(daftar: Hutang[]): Hutang[] {
  const t = (h: Hutang) => h.dueDate?.getTime() ?? Number.POSITIVE_INFINITY;
  return [...daftar].sort((a, b) => {
    const na = dariNeraca(a);
    const nb = dariNeraca(b);
    if (na !== nb) return na ? 1 : -1;
    if (na) return a.akun!.code.localeCompare(b.akun!.code);
    return t(a) - t(b) || labelHutang(a).localeCompare(labelHutang(b), 'id');
  });
}

/**
 * Menyaring satu potret: bila umur hutang berisi, hutang usaha (`2-11xxx`) dari neraca dibuang
 * agar tagihan pemasok tidak terhitung dua kali (fungsi murni).
 */
export function saringGanda(daftar: Hutang[]): Hutang[] {
  const adaUmur = daftar.some((h) => h.sourceKind === 'aging');
  if (!adaUmur) return daftar;
  return daftar.filter((h) => !(dariNeraca(h) && h.akun!.code.startsWith(AWALAN_HUTANG_USAHA)));
}

const pilihHutang = {
  id: true,
  sourceKind: true,
  billNumber: true,
  supplier: true,
  accountId: true,
  akun: { select: { code: true, name: true } },
  dueDate: true,
  outstanding: true,
} as const;

/**
 * Potret `ap_open` terbaru sebelum 1 Januari `year`; hanya sisa > 0. Pada tanggal potret itu,
 * tiap sumber (`aging`, `neraca`) diambil dari impor (`sync_run`) terbarunya — keduanya dapat
 * datang dari impor berbeda. `null` bila belum ada potret.
 */
export async function potretHutang(
  db: Klien,
  year: number,
): Promise<{ tanggal: Date; baris: Hutang[] } | null> {
  const sebelum = new Date(Date.UTC(year, 0, 1));
  const terbaru = await db.hutangTerbuka.findFirst({
    where: { snapshotDate: { lt: sebelum } },
    orderBy: { snapshotDate: 'desc' },
    select: { snapshotDate: true },
  });
  if (!terbaru) return null;
  const baris: Hutang[] = [];
  for (const sourceKind of ['aging', 'neraca'] as const) {
    const jalan = await db.hutangTerbuka.findFirst({
      where: { snapshotDate: terbaru.snapshotDate, sourceKind },
      orderBy: { sinkron: { startedAt: 'desc' } },
      select: { syncRunId: true },
    });
    if (!jalan) continue;
    baris.push(
      ...(await db.hutangTerbuka.findMany({
        where: {
          snapshotDate: terbaru.snapshotDate,
          sourceKind,
          syncRunId: jalan.syncRunId,
          outstanding: { gt: 0 },
        },
        select: pilihHutang,
      })),
    );
  }
  return { tanggal: terbaru.snapshotDate, baris: saringGanda(baris) };
}

/** Hutang rujukan baris D1 (`ref_type = ap_open`), menurut id baris. */
async function rujukanHutang(
  db: Klien,
  baris: { id: string; refType: string | null; refId: string | null }[],
): Promise<Map<string, Hutang>> {
  const ref = baris.filter((b) => b.refType === REF_HUTANG && b.refId);
  if (ref.length === 0) return new Map();
  const hutang = await db.hutangTerbuka.findMany({
    where: { id: { in: ref.map((b) => b.refId!) } },
    select: pilihHutang,
  });
  const perId = new Map(hutang.map((h) => [h.id, h]));
  const hasil = new Map<string, Hutang>();
  for (const b of ref) {
    const h = perId.get(b.refId!);
    if (h) hasil.set(b.id, h);
  }
  return hasil;
}

/**
 * API-18 — keterangan baris D1 dari hutang terbuka (mockup `src('j','Kewajiban 2026')`),
 * ditambah asal (neraca / umur hutang), sisa, dan bagian yang belum dijadwalkan atau kelebihan.
 */
export async function keteranganHutang(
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
  const d1 = baris.filter((b) => b.section === 'D1');
  const rujukan = await rujukanHutang(db, d1);
  const hasil = new Map<string, string>();
  for (const b of d1) {
    const h = rujukan.get(b.id);
    if (!h) continue;
    const jadwal = b.nilai.reduce((s, n) => s.plus(n.amount), new Prisma.Decimal(0));
    const selisih = h.outstanding.minus(jadwal);
    const bagian = [`Kewajiban ${year - 1}`, h.sourceKind === 'neraca' ? 'neraca' : 'umur hutang'];
    bagian.push(`sisa ${formatUang(h.outstanding.toFixed(2))}`);
    if (selisih.gt(0)) bagian.push(`belum dijadwalkan ${formatUang(selisih.toFixed(2))}`);
    if (selisih.lt(0)) bagian.push(`melebihi sisa ${formatUang(selisih.neg().toFixed(2))}`);
    hasil.set(b.id, bagian.join(' · '));
  }
  return hasil;
}

/** API-19 — jadwal bayar baris D1 ber-rujukan `ap_open` tidak boleh melebihi sisanya (ERR-01). */
export async function periksaSisaHutang(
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
  const rujukan = await rujukanHutang(
    db,
    baris.filter((b) => b.section === 'D1'),
  );
  await periksaSisaRujukan(
    db,
    baris,
    perubahan,
    rujukan,
    (label, jadwal, sisa) => `Jadwal bayar ${label} (${jadwal}) melebihi sisa kewajiban ${sisa}.`,
  );
}

@Injectable()
export class HutangKasService {
  constructor(private readonly audit: AuditService) {}

  /**
   * API-21 (bagian hutang) — menarik hutang & kewajiban terbuka menjadi baris D1 di dalam
   * transaksi penarikan (`tarik-aging.ts`). `null` bila belum ada potret hutang.
   */
  async tarikHutang(
    trx: Prisma.TransactionClient,
    dok: Pick<AnggaranTahunan, 'id' | 'version' | 'status'>,
    year: number,
    aktor: AktorKas,
  ): Promise<HasilTarikHutang | null> {
    const ada = await potretHutang(trx, year);
    if (!ada) return null;
    const hutang = urutkanHutang(ada.baris);
    const tersimpan = await trx.barisKasTahunan.findMany({
      where: { annualBudgetId: dok.id, section: 'D1', refType: REF_HUTANG },
      include: { akun: { select: { code: true } } },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
    });
    const rujukan = await rujukanHutang(trx, tersimpan);
    const lama: BarisHutangLama[] = tersimpan.map((b) => ({
      id: b.id,
      label: b.label,
      kodeAkun: b.akun?.code ?? null,
      hutang: rujukan.get(b.id) ?? null,
    }));
    const rencana = rencanakanTarikHutang(lama, hutang);
    const urutan = new Map(hutang.map((h, i) => [h.id, i]));
    const labelLama = new Map(tersimpan.map((b) => [b.id, b.label]));

    if (rencana.hapus.length > 0) {
      await trx.barisKasTahunan.deleteMany({ where: { id: { in: rencana.hapus } } });
    }
    for (const { lineId, hutang: h } of rencana.perbarui) {
      await trx.barisKasTahunan.update({
        where: { id: lineId },
        data: {
          refId: h.id,
          accountId: dariNeraca(h) ? h.accountId : null,
          label: labelHutang(h),
          sort: urutan.get(h.id)!,
          updatedBy: aktor.id,
        },
      });
    }
    for (const h of rencana.tambah) {
      const b = await trx.barisKasTahunan.create({
        data: {
          annualBudgetId: dok.id,
          section: 'D1',
          source: 'jurnal',
          label: labelHutang(h),
          refType: REF_HUTANG,
          refId: h.id,
          accountId: dariNeraca(h) ? h.accountId : null,
          sort: urutan.get(h.id)!,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      await trx.nilaiKasTahunan.createMany({
        data: jadwalAwalHutang(h, year).flatMap((amount, i) =>
          amount.isZero()
            ? []
            : [{ annualCashLineId: b.id, month: i + 1, amount, updatedBy: aktor.id }],
        ),
      });
    }

    const potret = ada.tanggal.toISOString().slice(0, 10);
    const sisa = hutang.reduce((s, h) => s.plus(h.outstanding), new Prisma.Decimal(0));
    const hasil: HasilTarikHutang = {
      potret,
      ditambah: rencana.tambah.length,
      diperbarui: rencana.perbarui.length,
      dihapus: rencana.hapus.length,
      total: hutang.length,
      sisa: sisa.toFixed(2),
      peringatan: potretBelum31Desember(ada.tanggal, year) ? [POTRET_BELUM_31_DESEMBER] : [],
    };
    await this.audit.catat(
      {
        actorUserId: aktor.id,
        actorRole: aktor.peran,
        action: 'kas_tahunan.hutang_ditarik',
        entity: 'annual_budget',
        entityId: dok.id,
        summary:
          `Menarik hutang & kewajiban terbuka per ${potret} ke D1 kas tahunan ${year} ` +
          `v${dok.version}: ${hasil.ditambah} ditambah, ${hasil.diperbarui} diperbarui, ` +
          `${hasil.dihapus} dihapus` +
          tandaBerlaku(dok.status),
        before: { baris: tersimpan.map((b) => b.label) },
        after: {
          potret,
          ditambah: rencana.tambah.map(labelHutang),
          diperbarui: rencana.perbarui.map((x) => labelHutang(x.hutang)),
          dihapus: rencana.hapus.map((id) => labelLama.get(id)!),
        },
      },
      trx,
    );
    return hasil;
  }
}
