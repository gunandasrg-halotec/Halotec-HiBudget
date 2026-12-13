/**
 * Dokumen anggaran kas bulanan (ENT-20, FR-15, FR-23a, FR-25, K-12, K-20).
 *
 * US-30 hanya membutuhkan dokumen dan statusnya untuk alur persetujuan paralel. Baris,
 * nilai per minggu, dan saldo berantai menyusul pada US-42…US-46; API-22 kelak
 * memperluas ringkasan `GET /cash/:year/:month` di sini dengan baris-barisnya.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  bolehKemampuan,
  bolehSuntingKas,
  hakAnggaranKas,
  NAMA_STATUS_KAS,
  sebutanAnggaranKas,
  type HakAnggaranKas,
  type KodePeran,
  type StatusAnggaranKas,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { galat } from '../galat.js';
import { AuditService } from '../audit/audit.service.js';
import { KasTahunanService } from '../kas-tahunan/kas-tahunan.service.js';
import { hitungSaldoBulan, jumlahMinggu } from './hitung.js';
import { keDto, mingguDari, rantaiSaldo, type Penyimpanan } from './baris-kas.js';
import type { RincianAnggaranKas } from './tipe.js';

const NOL = new Prisma.Decimal(0);

export interface PenontonKas {
  peran: KodePeran[];
  super: boolean;
}

export interface RingkasanAnggaranKas {
  id: string;
  year: number;
  month: number;
  status: StatusAnggaranKas;
  /** Label status untuk antarmuka (mockup `statusChip`). */
  statusTampil: string;
  /** Waktu persetujuan per kursi; paralel, urutan bebas (K-12). */
  persetujuan: { gaf: string | null; dir: string | null };
  diajukan: string | null;
  /** Alasan penolakan terakhir selama dokumen kembali ke draf (FR-26, mockup "Dikembalikan dengan catatan"). */
  catatanTolak: string | null;
  /** Alasan pembukaan kembali terakhir (ENT-20 `reopened_reason`, US-32). */
  catatanBukaKembali: string | null;
  hak: HakAnggaranKas;
}

/** Bulan 1–12 (ENT-20 `month`). */
export function pastikanBulan(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new BadRequestException(galat('ERR-04', 'Bulan harus di antara 1 dan 12.'));
  }
}

@Injectable()
export class AnggaranKasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly kasTahunan: KasTahunanService,
  ) {}

  async dokumen(year: number, month: number) {
    pastikanBulan(month);
    const dok = await this.prisma.anggaranKasBulanan.findFirst({
      where: { month, tahun: { year } },
    });
    if (!dok) {
      throw new NotFoundException(galat('ERR-04', `${sebutanAnggaranKas(year, month)} belum ada.`));
    }
    return dok;
  }

  async ringkas(year: number, month: number, penonton: PenontonKas): Promise<RingkasanAnggaranKas> {
    const dok = await this.dokumen(year, month);
    const disetujui = { gaf: dok.approvedGafAt !== null, dir: dok.approvedDirAt !== null };
    const tolak =
      dok.status === 'draf'
        ? await this.prisma.persetujuan.findFirst({
            where: { docType: 'monthly_cash', docId: dok.id, decision: 'tolak' },
            orderBy: { decidedAt: 'desc' },
            select: { reason: true },
          })
        : null;
    return {
      id: dok.id,
      year,
      month,
      status: dok.status,
      statusTampil: NAMA_STATUS_KAS[dok.status],
      persetujuan: {
        gaf: dok.approvedGafAt?.toISOString() ?? null,
        dir: dok.approvedDirAt?.toISOString() ?? null,
      },
      diajukan: dok.status === 'draf' ? null : (dok.submittedAt?.toISOString() ?? null),
      catatanTolak: tolak?.reason ?? null,
      catatanBukaKembali: dok.reopenedReason,
      hak: hakAnggaranKas(penonton.peran, penonton.super, dok.status, disetujui),
    };
  }

  /** Saldo akhir kas tahunan bulan `bulan` (K-18), dipakai bila dokumen bulan itu belum ada. */
  private async saldoKasTahunan(year: number, bulan: number): Promise<Prisma.Decimal> {
    try {
      const k = await this.kasTahunan.baca(year, { peran: [], super: false });
      return new Prisma.Decimal(k.saldoAkhir[bulan - 1] ?? 0);
    } catch (e) {
      if (e instanceof NotFoundException) return NOL;
      throw e;
    }
  }

  /** Saldo awal bulan (RUL-16, BR-06) menurut keadaan sekarang. */
  async saldoAwal(
    prisma: Penyimpanan,
    tahun: { id: string; year: number; openingCash: Prisma.Decimal },
    month: number,
  ): Promise<Prisma.Decimal> {
    const { awal } = await rantaiSaldo(
      prisma,
      tahun.id,
      tahun.openingCash,
      (b) => this.saldoKasTahunan(tahun.year, b),
      month,
    );
    return awal[month - 1] ?? NOL;
  }

  /**
   * Menyegarkan kolom `opening_balance` bulan `dariBulan` ke atas sesudah baris atau saldo
   * berubah (RUL-16). Dipanggil dalam transaksi yang sama dengan perubahannya.
   */
  async segarkanSaldoAwal(
    prisma: Penyimpanan,
    tahun: { id: string; year: number; openingCash: Prisma.Decimal },
    dariBulan: number,
  ): Promise<void> {
    const { awal } = await rantaiSaldo(
      prisma,
      tahun.id,
      tahun.openingCash,
      (b) => this.saldoKasTahunan(tahun.year, b),
      12,
    );
    for (let m = dariBulan; m <= 12; m++) {
      await prisma.anggaranKasBulanan.updateMany({
        where: { fiscalYearId: tahun.id, month: m },
        data: { openingBalance: awal[m - 1] ?? NOL },
      });
    }
  }

  /** US-42 — membuat dokumen draf bulan `month` bila belum ada (FR-15, ENT-20). */
  async buat(
    year: number,
    month: number,
    aktor: { id: string; peranAudit: KodePeran | null },
  ): Promise<void> {
    pastikanBulan(month);
    const tahun = await this.prisma.tahunAnggaran.findUnique({ where: { year } });
    if (!tahun) throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${year} tidak ada.`));
    if (tahun.status === 'ditutup') {
      throw new ConflictException(
        galat('ERR-03', `Tahun anggaran ${year} sudah ditutup; dokumen kas tidak dapat dibuat.`),
      );
    }
    const sebutan = sebutanAnggaranKas(year, month);
    await this.prisma.$transaction(async (tx) => {
      const ada = await tx.anggaranKasBulanan.findFirst({
        where: { fiscalYearId: tahun.id, month },
      });
      if (ada) throw new ConflictException(galat('ERR-03', `${sebutan} sudah ada.`));
      const awal = await this.saldoAwal(tx, tahun, month);
      const dok = await tx.anggaranKasBulanan.create({
        data: {
          fiscalYearId: tahun.id,
          month,
          openingBalance: awal,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.buat',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Membuat ${sebutan} (draf), saldo awal ${awal.toFixed(2)}`,
          after: { status: 'draf', saldoAwal: awal.toFixed(2) },
        },
        tx,
      );
    });
  }

  /** API-22 — dokumen, baris, nilai per minggu, dan saldo berantai (FR-15, FR-20, RUL-15). */
  async rinci(year: number, month: number, penonton: PenontonKas): Promise<RincianAnggaranKas> {
    const ringkasan = await this.ringkas(year, month, penonton);
    const dok = await this.dokumen(year, month);
    const tahun = await this.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year } });
    const baris = await this.prisma.barisKasBulanan.findMany({
      where: { dokumenId: dok.id },
      include: { nilai: true, akun: { select: { code: true } } },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
    });
    const awal = await this.saldoAwal(this.prisma, tahun, month);
    const pen = baris.filter((b) => b.kind === 'penerimaan');
    const pel = baris.filter((b) => b.kind === 'pengeluaran');
    const h = hitungSaldoBulan(awal, pen.map(mingguDari), pel.map(mingguDari));
    // RUL-17 — baris di luar anggaran dijumlahkan terpisah (FR-21).
    const jumlahLuar = baris
      .filter((b) => b.isOutOfBudget)
      .reduce((s, b) => s.add(jumlahMinggu(mingguDari(b))), NOL);
    return {
      ...ringkasan,
      bolehSunting:
        bolehKemampuan(penonton.peran, penonton.super, 'isi_anggaran_kas') &&
        bolehSuntingKas(dok.status),
      saldoAwalBulan: awal.toFixed(2),
      saldoAkhirBulan: h.akhirBulan.toFixed(2),
      minggu: h.minggu.map((m) => ({
        awal: m.awal.toFixed(2),
        penerimaan: m.penerimaan.toFixed(2),
        tersedia: m.tersedia.toFixed(2),
        pengeluaran: m.pengeluaran.toFixed(2),
        akhir: m.akhir.toFixed(2),
      })),
      totalPenerimaan: h.minggu.reduce((s, m) => s.add(m.penerimaan), NOL).toFixed(2),
      totalPengeluaran: h.minggu.reduce((s, m) => s.add(m.pengeluaran), NOL).toFixed(2),
      totalDiLuarAnggaran: jumlahLuar.toFixed(2),
      penerimaan: pen.map(keDto),
      pengeluaran: pel.map(keDto),
    };
  }
}
