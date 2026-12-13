/**
 * Pengisian anggaran kas per minggu dan baris manual (US-44, API-24, FR-19, FR-20, FR-21,
 * RUL-17, RUL-18, BR-13, BR-26, K-11).
 *
 * - `PATCH /cash/:year/:month/lines` — nilai per minggu (empat sel per baris).
 * - `POST /cash/:year/:month/lines` — baris manual; ditandai "di luar anggaran" (RUL-17).
 * - `DELETE /cash/:year/:month/lines/:id` — hanya baris bersumber manual.
 *
 * Penyuntingan hanya pada dokumen `draf` atau `disetujui` (K-20, K-21); `diajukan` dan
 * `ditutup` menolak dengan ERR-03. Total bulan selalu jumlah empat minggu (K-11) sehingga tidak
 * disimpan. Baris turunan yang totalnya melampaui nilai bangkitannya diberi penanda
 * "di luar anggaran" tanpa memblokir (RUL-18, BR-13, BR-26).
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { bolehSuntingKas, sebutanAnggaranKas, type KodePeran } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { melebihiTurunan } from './bangkit.js';
import { jumlahMinggu } from './hitung.js';
import { mingguDari } from './baris-kas.js';
import { AnggaranKasService } from './anggaran-kas.service.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export interface AktorBaris {
  id: string;
  peranAudit: KodePeran | null;
}

/** Akhiran ringkasan audit untuk perubahan pada dokumen yang sudah disetujui (K-21). */
export const tandaDisetujuiKas = (status: string): string =>
  status === 'disetujui' ? ' — penyesuaian setelah Disetujui (K-21)' : '';

@Injectable()
export class BarisKasBulananService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranKasService,
  ) {}

  /** Dokumen yang boleh disunting, selain itu ERR-03 (SRS-S06). */
  private async dokumenSunting(year: number, month: number) {
    const dok = await this.anggaran.dokumen(year, month);
    if (!bolehSuntingKas(dok.status)) {
      const keadaan = dok.status === 'ditutup' ? 'sudah ditutup' : 'sedang diajukan';
      throw new ConflictException(
        galat(
          'ERR-03',
          `${sebutanAnggaranKas(year, month)} ${keadaan}; nilai tidak dapat disunting.`,
        ),
      );
    }
    const tahun = await this.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year } });
    return { dok, tahun };
  }

  /** API-24 PATCH — mengisi nilai per minggu. */
  async ubah(
    year: number,
    month: number,
    perubahan: { lineId: string; week: number; amount: string }[],
    aktor: AktorBaris,
  ): Promise<{ diubah: number }> {
    const { dok, tahun } = await this.dokumenSunting(year, month);
    const sebutan = sebutanAnggaranKas(year, month);
    const id = [...new Set(perubahan.map((p) => p.lineId))];
    const baris = await this.prisma.barisKasBulanan.findMany({
      where: { id: { in: id }, dokumenId: dok.id },
      include: { nilai: true },
    });
    const peta = new Map(baris.map((b) => [b.id, b]));
    if (id.some((x) => !peta.has(x))) {
      throw new NotFoundException(galat('ERR-04', 'Baris anggaran kas tidak ditemukan.'));
    }

    return this.prisma.$transaction(async (tx) => {
      const sebelum: Record<string, string>[] = [];
      const sesudah: Record<string, string>[] = [];
      const disentuh = new Set<string>();
      for (const p of perubahan) {
        const baru = new Prisma.Decimal(p.amount);
        const b = peta.get(p.lineId)!;
        const lama = b.nilai.find((n) => n.week === p.week)?.amount ?? NOL;
        if (lama.equals(baru)) continue;
        await tx.nilaiKasBulanan.upsert({
          where: { barisId_week: { barisId: p.lineId, week: p.week } },
          create: { barisId: p.lineId, week: p.week, amount: baru, updatedBy: aktor.id },
          update: { amount: baru, updatedBy: aktor.id },
        });
        // Simpan nilai terbaru pada salinan lokal agar penanda dihitung dari keadaan akhir.
        const sisa = b.nilai.filter((n) => n.week !== p.week);
        b.nilai = [...sisa, { ...(b.nilai[0] ?? ({} as never)), week: p.week, amount: baru }];
        disentuh.add(p.lineId);
        const sel = { baris: b.label, minggu: `Mg ${p.week}` };
        sebelum.push({ ...sel, nilai: lama.toFixed(2) });
        sesudah.push({ ...sel, nilai: baru.toFixed(2) });
      }
      // RUL-18 — penanda "di luar anggaran" mengikuti total terbaru.
      for (const lineId of disentuh) {
        const b = peta.get(lineId)!;
        const total = jumlahMinggu(mingguDari(b));
        const luar = b.derivedTotal ? melebihiTurunan(total, b.derivedTotal) : true;
        if (luar !== b.isOutOfBudget) {
          await tx.barisKasBulanan.update({
            where: { id: lineId },
            data: { isOutOfBudget: luar, updatedBy: aktor.id },
          });
        }
      }
      if (sesudah.length > 0) {
        await this.anggaran.segarkanSaldoAwal(tx, tahun, month);
        const c = sesudah[0]!;
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peranAudit,
            action: 'anggaran_kas.nilai_diubah',
            entity: 'monthly_cash_budget',
            entityId: dok.id,
            summary: `Mengubah ${sebutan}: ${
              sesudah.length === 1 ? `${c.baris} ${c.minggu}` : `${sesudah.length} sel`
            }${tandaDisetujuiKas(dok.status)}`,
            before: { sel: sebelum },
            after: { sel: sesudah },
          },
          tx,
        );
      }
      return { diubah: sesudah.length };
    });
  }

  /** API-24 POST — menambah baris manual (FR-19); selalu di luar anggaran (RUL-17). */
  async tambah(
    year: number,
    month: number,
    badan: {
      jenis: 'penerimaan' | 'pengeluaran';
      label: string;
      keterangan?: string;
      minggu?: string[];
    },
    aktor: AktorBaris,
  ): Promise<{ id: string }> {
    const { dok, tahun } = await this.dokumenSunting(year, month);
    const sebutan = sebutanAnggaranKas(year, month);
    return this.prisma.$transaction(async (tx) => {
      const sort = await tx.barisKasBulanan.count({ where: { dokumenId: dok.id } });
      const baris = await tx.barisKasBulanan.create({
        data: {
          dokumenId: dok.id,
          kind: badan.jenis,
          source: 'manual',
          label: badan.label,
          basisNote: badan.keterangan ? `Manual — ${badan.keterangan}` : 'Manual',
          isOutOfBudget: true,
          sort: 1000 + sort,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      const minggu: D[] = (badan.minggu ?? []).map((v) => new Prisma.Decimal(v));
      if (minggu.some((v) => !v.isZero())) {
        await tx.nilaiKasBulanan.createMany({
          data: minggu.map((amount, w) => ({
            barisId: baris.id,
            week: w + 1,
            amount,
            updatedBy: aktor.id,
          })),
        });
      }
      await this.anggaran.segarkanSaldoAwal(tx, tahun, month);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.baris_ditambah',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Menambah baris manual ${badan.jenis} "${badan.label}" pada ${sebutan}${tandaDisetujuiKas(dok.status)}`,
          after: {
            jenis: badan.jenis,
            label: badan.label,
            total: jumlahMinggu(minggu).toFixed(2),
          },
        },
        tx,
      );
      return { id: baris.id };
    });
  }

  /** API-24 DELETE — hanya baris bersumber manual. */
  async hapus(
    year: number,
    month: number,
    id: string,
    aktor: AktorBaris,
  ): Promise<{ dihapus: string }> {
    const { dok, tahun } = await this.dokumenSunting(year, month);
    const sebutan = sebutanAnggaranKas(year, month);
    const baris = await this.prisma.barisKasBulanan.findFirst({
      where: { id, dokumenId: dok.id },
      include: { nilai: true },
    });
    if (!baris) throw new NotFoundException(galat('ERR-04', 'Baris anggaran kas tidak ditemukan.'));
    if (baris.source !== 'manual') {
      throw new BadRequestException(
        galat(
          'ERR-01',
          'Hanya baris manual yang dapat dihapus; baris turunan cukup diubah nilainya.',
        ),
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.barisKasBulanan.delete({ where: { id } });
      await this.anggaran.segarkanSaldoAwal(tx, tahun, month);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.baris_dihapus',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Menghapus baris manual "${baris.label}" dari ${sebutan}${tandaDisetujuiKas(dok.status)}`,
          before: { label: baris.label, total: jumlahMinggu(mingguDari(baris)).toFixed(2) },
        },
        tx,
      );
    });
    return { dihapus: id };
  }
}
