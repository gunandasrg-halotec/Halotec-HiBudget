/**
 * Anggaran kas tahunan (US-35, API-18, API-19, ENT-17, ENT-18, FR-14d…FR-14g, K-18).
 *
 * Tab Kas Tahunan adalah bagian dokumen anggaran tahunan: penguncian mengikuti status dokumen
 * (BR-02, K-24) dan hanya Asisten Manajer Finance yang mengisi (SRS §6.2). Susunan baris
 * mengikuti mockup `kasTahunanTab`: A saldo awal, B penerimaan (B1–B3), C kas tersedia,
 * D pengeluaran (D1–D4), E surplus (defisit), F saldo akhir, lalu memo bawaan.
 */
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BULAN_PANJANG,
  bolehKemampuan,
  bolehSuntingPadaKeadaan,
  type KodePeran,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';
import { galat } from '../galat.js';
import {
  KODE_BAGIAN,
  hitungKasTahunan,
  jumlahDeret,
  nolBulan,
  tambahBulan,
  type KodeBagian,
} from './hitung.js';
import { barisTurunan } from './turunan.js';
import { keteranganPiutang, periksaSisaPiutang } from './piutang.js';
import { keteranganHutang, periksaSisaHutang } from './hutang.js';
import { susunKelompokB2 } from './rencana-invoice.js';
import { memoKas } from './memo.js';
import type { BagianKas, BarisKas, DeretKas, KasTahunan, SumberKas } from './tipe.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export interface AktorKas {
  id: string;
  peran: string | null;
}

export interface PenontonKas {
  peran: KodePeran[];
  super: boolean;
}

/** Bagian yang barisnya disimpan dan jadwalnya diisi (API-19). */
export const BAGIAN_ISIAN: readonly KodeBagian[] = ['B1', 'B2', 'B3', 'D1', 'D4'];

/** Judul dan sumber tiap bagian, mengikuti mockup `kasTahunanTab`. */
export function kepalaBagian(
  kode: KodeBagian,
  year: number,
): { label: string; sumber: SumberKas; keterangan: string } {
  const lalu = year - 1;
  switch (kode) {
    case 'B1':
      return {
        label: `B1. Penagihan piutang awal tahun — invoice terbit sebelum ${year}`,
        sumber: 'jurnal',
        keterangan: `Piutang terbuka 31 Des ${lalu} · jadwal tagih disunting`,
      };
    case 'B2':
      return {
        label: `B2. Penagihan invoice tahun berjalan (${year}) — per invoice`,
        sumber: 'manual',
        keterangan: `Rencana invoice ${year} · jadwal tertagih diisi Asisten Manajer Finance`,
      };
    case 'B3':
      return {
        label: 'B3. Penerimaan lain',
        sumber: 'anggaran',
        keterangan: 'Bunga bank + baris manual',
      };
    case 'D1':
      return {
        label: `D1. Pembayaran hutang & kewajiban awal tahun — dari ${lalu}`,
        sumber: 'jurnal',
        keterangan: `Hutang & kewajiban terbuka 31 Des ${lalu}`,
      };
    case 'D2':
      return {
        label: `D2. Pembayaran biaya tahun berjalan (${year})`,
        sumber: 'anggaran',
        keterangan: 'Anggaran tahunan · Aturan Waktu Kas',
      };
    case 'D3':
      return { label: 'D3. CAPEX — perolehan aset', sumber: 'anggaran', keterangan: 'Tab CAPEX' };
    case 'D4':
      return {
        label: 'D4. Pajak & setoran lain',
        sumber: 'manual',
        keterangan:
          'Diisi Asisten Manajer Finance · BPJS & PPh 21 tidak dibuat terpisah (sudah di akun gaji)',
      };
  }
}

const KETERANGAN_BARIS: Record<SumberKas, string> = {
  anggaran: 'Anggaran tahunan',
  jurnal: 'Jurnal',
  manual: 'Manual',
};

export const deretKas = (bulan: D[]): DeretKas => ({
  bulan: bulan.map((v) => v.toFixed(2)),
  total: jumlahDeret(bulan).toFixed(2),
});

const keDecimal = (b: BarisKas): D[] => b.bulan.map((v) => new Prisma.Decimal(v));

@Injectable()
export class KasTahunanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  /** API-18 — seluruh baris A–F beserta nilai hasil hitung (RUL-07…RUL-10). */
  async baca(year: number, penonton: PenontonKas): Promise<KasTahunan> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const tersimpan = await this.prisma.barisKasTahunan.findMany({
      where: { annualBudgetId: dok.id },
      include: { nilai: true },
      orderBy: [{ section: 'asc' }, { sort: 'asc' }, { createdAt: 'asc' }],
    });
    const turunan = await barisTurunan({
      prisma: this.prisma,
      year,
      annualBudgetId: dok.id,
      fiscalYearId: tahun.id,
    });

    const ketPiutang = await keteranganPiutang(this.prisma, year, tersimpan);
    const ketHutang = await keteranganHutang(this.prisma, year, tersimpan);

    const perBagian = new Map<KodeBagian, BarisKas[]>(KODE_BAGIAN.map((k) => [k, []]));
    for (const [k, daftar] of Object.entries(turunan.baris) as [KodeBagian, BarisKas[]][]) {
      perBagian.get(k)!.push(...daftar);
    }
    for (const b of tersimpan) {
      const bulan = nolBulan();
      for (const n of b.nilai) bulan[n.month - 1] = n.amount;
      const kode = b.section as KodeBagian;
      perBagian.get(kode)!.push({
        id: b.id,
        label: b.label,
        sumber: b.source,
        keterangan: ketPiutang.get(b.id) ?? ketHutang.get(b.id) ?? KETERANGAN_BARIS[b.source],
        dapatDiisi: BAGIAN_ISIAN.includes(kode),
        dapatDihapus: b.source === 'manual' && (kode === 'B3' || kode === 'D4'),
        refType: b.refType,
        refId: b.refId,
        ...deretKas(bulan),
      });
    }

    const nilaiBagian: Partial<Record<KodeBagian, D[]>> = {};
    const bagian: BagianKas[] = KODE_BAGIAN.map((kode) => {
      const baris = perBagian.get(kode)!;
      const bulan = baris.reduce((s, b) => tambahBulan(s, keDecimal(b)), nolBulan());
      nilaiBagian[kode] = bulan;
      const peringatan = turunan.peringatan[kode];
      return {
        kode,
        ...kepalaBagian(kode, year),
        baris,
        kelompok: [],
        ...(peringatan?.length ? { peringatan } : {}),
        ...deretKas(bulan),
      };
    });
    // US-37 — B2 per kategori pendapatan + rekonsiliasi RUL-12.
    await susunKelompokB2(
      bagian.find((b) => b.kode === 'B2')!,
      {
        prisma: this.prisma,
        year,
        annualBudgetId: dok.id,
        fiscalYearId: tahun.id,
      },
    );

    const h = hitungKasTahunan(tahun.openingCash, nilaiBagian);
    return {
      tahun: year,
      dokumen: { id: dok.id, version: dok.version, status: dok.status },
      bolehIsi:
        bolehKemampuan(penonton.peran, penonton.super, 'isi_anggaran_kas_tahunan') &&
        bolehSuntingPadaKeadaan(dok.status),
      saldoAwalTahun: {
        nilai: tahun.openingCash.toFixed(2),
        keterangan: `Saldo bank akhir Des ${year - 1}`,
      },
      bagian,
      saldoAwal: h.saldoAwal.map((v) => v.toFixed(2)),
      penerimaan: deretKas(h.penerimaan),
      tersedia: h.tersedia.map((v) => v.toFixed(2)),
      pengeluaran: deretKas(h.pengeluaran),
      surplus: deretKas(h.surplus),
      saldoAkhir: h.saldoAkhir.map((v) => v.toFixed(2)),
      saldoTerendah: {
        bulan: h.bulanTerendah,
        nilai: h.saldoAkhir[h.bulanTerendah - 1]!.toFixed(2),
      },
      memo: await memoKas(this.prisma, year, dok.id),
    };
  }

  /** API-19 — mengisi jadwal per bulan baris B1, B2, B3, D1, D4 (FR-14e, FR-14f). */
  async ubahJadwal(
    year: number,
    perubahan: { lineId: string; month: number; amount: string }[],
    aktor: AktorKas,
  ): Promise<{ diubah: number }> {
    const { dok } = await this.anggaran.dokumen(year);
    const id = [...new Set(perubahan.map((p) => p.lineId))];
    const baris = await this.prisma.barisKasTahunan.findMany({
      where: { id: { in: id }, annualBudgetId: dok.id },
    });
    const peta = new Map(baris.map((b) => [b.id, b]));
    if (id.some((x) => !peta.has(x))) {
      throw new NotFoundException(galat('ERR-04', 'Baris kas tahunan tidak ditemukan.'));
    }
    const bukanIsian = baris.find((b) => !BAGIAN_ISIAN.includes(b.section as KodeBagian));
    if (bukanIsian) {
      throw new BadRequestException(
        galat('ERR-01', `Baris ${bukanIsian.section} dihitung otomatis dan tidak dapat diisi.`),
      );
    }
    await periksaSisaPiutang(this.prisma, baris, perubahan);
    await periksaSisaHutang(this.prisma, baris, perubahan);

    return this.prisma.$transaction(async (trx) => {
      const sebelum: Record<string, string>[] = [];
      const sesudah: Record<string, string>[] = [];
      for (const p of perubahan) {
        const baru = new Prisma.Decimal(p.amount);
        const kunci = { annualCashLineId_month: { annualCashLineId: p.lineId, month: p.month } };
        const lama = await trx.nilaiKasTahunan.findUnique({ where: kunci });
        if (lama?.amount.equals(baru) || (!lama && baru.isZero())) continue;
        await trx.nilaiKasTahunan.upsert({
          where: kunci,
          create: { annualCashLineId: p.lineId, month: p.month, amount: baru, updatedBy: aktor.id },
          update: { amount: baru, updatedBy: aktor.id },
        });
        const b = peta.get(p.lineId)!;
        const sel = { bagian: b.section, baris: b.label, bulan: BULAN_PANJANG[p.month - 1]! };
        sebelum.push({ ...sel, nilai: (lama?.amount ?? NOL).toFixed(2) });
        sesudah.push({ ...sel, nilai: baru.toFixed(2) });
      }
      if (sesudah.length > 0) {
        const c = sesudah[0]!;
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peran,
            action: 'kas_tahunan.jadwal_diubah',
            entity: 'annual_budget',
            entityId: dok.id,
            summary: `Mengubah jadwal kas tahunan ${year} v${dok.version}: ${
              sesudah.length === 1 ? `${c.bagian} ${c.baris} ${c.bulan}` : `${sesudah.length} sel`
            }${tandaBerlaku(dok.status)}`,
            before: { sel: sebelum },
            after: { sel: sesudah },
          },
          trx,
        );
      }
      return { diubah: sesudah.length };
    });
  }
}
