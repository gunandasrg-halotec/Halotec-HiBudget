/**
 * Rencana invoice tahun berjalan per invoice — bagian B2 anggaran kas tahunan (US-37, FR-14e,
 * K-19, RUL-12, API-20, ENT-19).
 *
 * - Tiap rencana invoice (`planned_invoice`) punya tepat satu baris B2 (`annual_cash_line`,
 *   `source = manual`, `ref_type = planned_invoice`). Jadwal awalnya: seluruh nilai pada bulan
 *   terbit digeser menurut aturan penagihan kategori (`revenue_collection_rule`, FR-18);
 *   jadwal dapat disunting lewat API-19 seperti baris isian lain.
 * - API-18 menyusun B2 per kategori pendapatan (mockup `kasTahunanTab`) dan membandingkan
 *   Σ nilai invoice dengan anggaran pendapatan kategori (RUL-12).
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BULAN_PANJANG,
  BULAN_PENDEK,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  WAKTU_TAGIH_BAWAAN,
  formatJutaRp,
  type KategoriPendapatan,
  type WaktuKas,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';
import { galat } from '../galat.js';
import { jumlahDeret, nolBulan, tambahBulan } from './hitung.js';
import type { AktorKas } from './kas-tahunan.service.js';
import type { BagianKas, BarisKas, KelompokKas, PilihanProyekKas } from './tipe.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export const REF_RENCANA_INVOICE = 'planned_invoice';

// ── Fungsi murni (diuji satuan) ──────────────────────────────────────────────

/**
 * Bulan (1–12) penagihan awal invoice yang terbit pada `bulanTerbit` menurut aturan tagih:
 * awalan `ini_` = bulan yang sama, `nxt_` = bulan berikutnya. `null` bila jatuh setelah
 * Desember (menjadi piutang akhir tahun, memo US-41) atau aturan `nonkas`.
 */
export function bulanTagihAwal(bulanTerbit: number, waktu: WaktuKas): number | null {
  if (waktu === 'nonkas') return null;
  const bulan = bulanTerbit + (waktu.startsWith('nxt_') ? 1 : 0);
  return bulan <= 12 ? bulan : null;
}

/** Jadwal awal 12 bulan: seluruh nilai pada bulan tagih awal, atau kosong. */
export function jadwalAwal(bulanTerbit: number, nilai: D, waktu: WaktuKas): D[] {
  const bulan = nolBulan();
  const m = bulanTagihAwal(bulanTerbit, waktu);
  if (m !== null) bulan[m - 1] = nilai;
  return bulan;
}

/** RUL-12 — selisih = Σ nilai invoice direncanakan − anggaran pendapatan kategori. */
export function rekonsiliasi(anggaran: D, rencana: D): { selisih: D; keterangan: string } {
  const selisih = rencana.sub(anggaran);
  const awal = `Anggaran pendapatan ${formatJutaRp(anggaran.toFixed(2))} · nilai invoice direncanakan ${formatJutaRp(rencana.toFixed(2))}`;
  return {
    selisih,
    keterangan: selisih.isZero()
      ? `${awal} ✓`
      : `${awal} · selisih ${formatJutaRp(selisih.toFixed(2))}`,
  };
}

export const labelRencanaInvoice = (nomor: string, namaProyek?: string | null): string =>
  namaProyek ? `${nomor} · ${namaProyek}` : nomor;

export const keteranganRencanaInvoice = (nilai: D, bulanTerbit: number, year: number): string =>
  `Rencana invoice · nilai ${formatJutaRp(nilai.toFixed(2))} · terbit ${BULAN_PENDEK[bulanTerbit - 1]} ${year}`;

/** Sebutan kategori tanpa keterangan dalam kurung (mockup `KAT[k].split(' (')[0]`). */
export const sebutanKategori = (k: KategoriPendapatan): string => NAMA_KATEGORI[k].split(' (')[0]!;

// ── API-18: susunan B2 per kategori ─────────────────────────────────────────

export interface KonteksB2 {
  prisma: PrismaService;
  year: number;
  annualBudgetId: string;
  fiscalYearId: string;
}

/**
 * Mengisi `kelompok` bagian B2 (satu per kategori, urutan `KATEGORI_PENDAPATAN`) dari baris
 * B2 rencana invoice; `baris` B2 hanya menyisakan baris tanpa rencana invoice (seharusnya
 * tidak ada). Jumlah bagian tidak berubah.
 */
export async function susunKelompokB2(b2: BagianKas, k: KonteksB2): Promise<void> {
  const [invoice, anggaran, proyek] = await Promise.all([
    k.prisma.rencanaInvoice.findMany({ where: { annualBudgetId: k.annualBudgetId } }),
    k.prisma.barisAnggaranTahunan.groupBy({
      by: ['category'],
      where: { annualBudgetId: k.annualBudgetId, category: { not: null } },
      _sum: { amount: true },
    }),
    k.prisma.proyekTahun.findMany({
      where: { fiscalYearId: k.fiscalYearId },
      include: { proyek: true },
      orderBy: { proyek: { code: 'asc' } },
    }),
  ]);
  const perId = new Map(invoice.map((i) => [i.id, i]));

  const sisa: BarisKas[] = [];
  const perKategori = new Map<KategoriPendapatan, BarisKas[]>(
    KATEGORI_PENDAPATAN.map((x) => [x, []]),
  );
  for (const b of b2.baris) {
    const inv = b.refType === REF_RENCANA_INVOICE && b.refId ? perId.get(b.refId) : undefined;
    if (!inv) {
      sisa.push(b);
      continue;
    }
    perKategori.get(inv.category)!.push({
      ...b,
      keterangan: keteranganRencanaInvoice(inv.amount, inv.issueMonth, k.year),
    });
  }

  b2.baris = sisa;
  b2.kelompok = KATEGORI_PENDAPATAN.map((kat): KelompokKas => {
    const baris = perKategori.get(kat)!;
    const bulan = baris.reduce(
      (s, b) =>
        tambahBulan(
          s,
          b.bulan.map((v) => new Prisma.Decimal(v)),
        ),
      nolBulan(),
    );
    const ang = anggaran.find((a) => a.category === kat)?._sum.amount ?? NOL;
    const ren = invoice.filter((i) => i.category === kat).reduce((s, i) => s.add(i.amount), NOL);
    const r = rekonsiliasi(ang, ren);
    const pilihanProyek: PilihanProyekKas[] = proyek
      .filter((p) => p.category === kat)
      .map((p) => ({ id: p.id, kode: p.proyek.code, nama: p.proyek.name }));
    return {
      kunci: kat,
      label: sebutanKategori(kat),
      keterangan: r.keterangan,
      baris,
      rekonsiliasi: {
        kategori: kat,
        anggaran: ang.toFixed(2),
        rencana: ren.toFixed(2),
        selisih: r.selisih.toFixed(2),
      },
      pilihanProyek,
      bulan: bulan.map((v) => v.toFixed(2)),
      total: jumlahDeret(bulan).toFixed(2),
    };
  });
}

// ── API-20: tambah dan hapus ─────────────────────────────────────────────────

export interface MasukanRencanaInvoice {
  category: KategoriPendapatan;
  number: string;
  issueMonth: number;
  amount: string;
  projectYearId?: string | null;
}

export interface RingkasanRencanaInvoice {
  id: string;
  category: KategoriPendapatan;
  number: string;
  issueMonth: number;
  amount: string;
  projectYearId: string | null;
  /** Baris B2 yang dibuat bersama rencana invoice ini. */
  lineId: string;
  /** Jadwal awal per bulan (rupiah, string desimal). */
  bulan: string[];
}

@Injectable()
export class RencanaInvoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  /** API-20 `POST /annual/:year/cash/planned-invoices`. */
  async tambah(
    year: number,
    m: MasukanRencanaInvoice,
    aktor: AktorKas,
  ): Promise<RingkasanRencanaInvoice> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const nomor = m.number.trim();
    const nilai = new Prisma.Decimal(m.amount);

    let namaProyek: string | null = null;
    if (m.projectYearId) {
      const pt = await this.prisma.proyekTahun.findUnique({
        where: { id: m.projectYearId },
        include: { proyek: true },
      });
      if (!pt || pt.fiscalYearId !== tahun.id) {
        throw new BadRequestException(
          galat('ERR-04', `Proyek tidak terdaftar pada tahun anggaran ${year}.`),
        );
      }
      if (pt.category !== m.category) {
        throw new BadRequestException(
          galat(
            'ERR-04',
            `Proyek ${pt.proyek.code} berkategori ${sebutanKategori(pt.category)}, bukan ${sebutanKategori(m.category)}.`,
          ),
        );
      }
      namaProyek = pt.proyek.name;
    }

    const aturan = await this.prisma.aturanTagih.findUnique({
      where: { fiscalYearId_category: { fiscalYearId: tahun.id, category: m.category } },
    });
    const waktu: WaktuKas = aturan?.timing ?? WAKTU_TAGIH_BAWAAN[m.category];
    const jadwal = jadwalAwal(m.issueMonth, nilai, waktu);

    return this.prisma.$transaction(async (trx) => {
      const kembar = await trx.rencanaInvoice.findFirst({
        where: { annualBudgetId: dok.id, number: { equals: nomor, mode: 'insensitive' } },
      });
      if (kembar) {
        throw new ConflictException(
          galat('ERR-03', `Nomor invoice ${nomor} sudah ada pada anggaran kas ${year}.`),
        );
      }
      const inv = await trx.rencanaInvoice.create({
        data: {
          annualBudgetId: dok.id,
          projectYearId: m.projectYearId ?? null,
          category: m.category,
          number: nomor,
          issueMonth: m.issueMonth,
          amount: nilai,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      const baris = await trx.barisKasTahunan.create({
        data: {
          annualBudgetId: dok.id,
          section: 'B2',
          source: 'manual',
          label: labelRencanaInvoice(nomor, namaProyek),
          refType: REF_RENCANA_INVOICE,
          refId: inv.id,
          sort: m.issueMonth,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      const isi = jadwal
        .map((amount, i) => ({ month: i + 1, amount }))
        .filter((x) => !x.amount.isZero());
      if (isi.length > 0) {
        await trx.nilaiKasTahunan.createMany({
          data: isi.map((x) => ({ ...x, annualCashLineId: baris.id, updatedBy: aktor.id })),
        });
      }
      const bulanTagih = bulanTagihAwal(m.issueMonth, waktu);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'kas_tahunan.rencana_invoice_ditambah',
          entity: 'planned_invoice',
          entityId: inv.id,
          summary: `Menambah rencana invoice ${nomor} (${sebutanKategori(m.category)}) ${formatJutaRp(nilai.toFixed(2))} jt, terbit ${BULAN_PANJANG[m.issueMonth - 1]} ${year}, pada anggaran kas tahunan ${year} v${dok.version}${tandaBerlaku(dok.status)}`,
          after: {
            number: nomor,
            category: m.category,
            issueMonth: m.issueMonth,
            amount: nilai.toFixed(2),
            projectYearId: m.projectYearId ?? null,
            annualBudgetId: dok.id,
            lineId: baris.id,
            aturanTagih: waktu,
            bulanTagihAwal: bulanTagih,
          },
        },
        trx,
      );
      return {
        id: inv.id,
        category: inv.category,
        number: inv.number,
        issueMonth: inv.issueMonth,
        amount: inv.amount.toFixed(2),
        projectYearId: inv.projectYearId,
        lineId: baris.id,
        bulan: jadwal.map((v) => v.toFixed(2)),
      };
    });
  }

  /** API-20 `DELETE /annual/:year/cash/planned-invoices/:id` — beserta baris B2-nya. */
  async hapus(year: number, id: string, aktor: AktorKas): Promise<void> {
    const { dok } = await this.anggaran.dokumen(year);
    const inv = await this.prisma.rencanaInvoice.findFirst({
      where: { id, annualBudgetId: dok.id },
    });
    if (!inv) throw new NotFoundException(galat('ERR-04', 'Rencana invoice tidak ditemukan.'));

    await this.prisma.$transaction(async (trx) => {
      const baris = await trx.barisKasTahunan.findMany({
        where: { annualBudgetId: dok.id, refType: REF_RENCANA_INVOICE, refId: id },
        include: { nilai: true },
      });
      // Nilai jadwal ikut terhapus (onDelete: Cascade).
      await trx.barisKasTahunan.deleteMany({ where: { id: { in: baris.map((b) => b.id) } } });
      await trx.rencanaInvoice.delete({ where: { id } });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'kas_tahunan.rencana_invoice_dihapus',
          entity: 'planned_invoice',
          entityId: id,
          summary: `Menghapus rencana invoice ${inv.number} (${sebutanKategori(inv.category)}) ${formatJutaRp(inv.amount.toFixed(2))} jt dari anggaran kas tahunan ${year} v${dok.version}${tandaBerlaku(dok.status)}`,
          before: {
            number: inv.number,
            category: inv.category,
            issueMonth: inv.issueMonth,
            amount: inv.amount.toFixed(2),
            projectYearId: inv.projectYearId,
            jadwal: baris.flatMap((b) =>
              b.nilai
                .sort((a, c) => a.month - c.month)
                .map((n) => ({ bulan: n.month, nilai: n.amount.toFixed(2) })),
            ),
          },
        },
        trx,
      );
    });
  }
}
