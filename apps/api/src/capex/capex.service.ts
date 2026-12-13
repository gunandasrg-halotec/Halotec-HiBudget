/**
 * Item aset CAPEX (US-17, API-08, ENT-10, ENT-16, FR-09, K-10).
 *
 * Item adalah master yang ditambah langsung di HiBudget; nilainya disimpan per bulan pada
 * dokumen anggaran tahunan (`capex_line`). Menambah item sekaligus mengisi nilai perolehan
 * pada bulan yang dipilih (modal "Tambah item aset CAPEX" mockup). Penyuntingan sel per bulan
 * pada tab CAPEX adalah US-22.
 */
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BULAN_PANJANG,
  kodeAset,
  tahunAktif,
  urutanAset,
  type KategoriAset,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { galat } from '../galat.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';

export interface Aktor {
  id: string;
  peran: string | null;
}

export interface RingkasanItemCapex {
  id: string;
  code: string;
  name: string;
  category: string;
  /** Nilai Januari–Desember (string desimal, SRS §7). */
  bulan: string[];
  total: string;
}

export interface DaftarItemCapex {
  tahun: number | null;
  dokumen: { id: string; version: number; status: string } | null;
  item: RingkasanItemCapex[];
  total: string;
}

const NOL = new Prisma.Decimal(0);

@Injectable()
export class CapexService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  private async tahunDari(year?: number): Promise<number | null> {
    if (year !== undefined) return year;
    const semua = await this.prisma.tahunAnggaran.findMany({
      select: { year: true, status: true },
    });
    return tahunAktif(semua);
  }

  async daftar(year?: number): Promise<DaftarItemCapex> {
    const tahun = await this.tahunDari(year);
    const item = await this.prisma.itemCapex.findMany();
    item.sort((a, b) => urutanAset(a.code) - urutanAset(b.code) || a.code.localeCompare(b.code));

    let dokumen: DaftarItemCapex['dokumen'] = null;
    const nilai = new Map<string, Prisma.Decimal[]>();
    if (tahun !== null) {
      const ada = await this.prisma.tahunAnggaran.findUnique({ where: { year: tahun } });
      if (ada) {
        const { dok } = await this.anggaran.dokumen(tahun);
        dokumen = { id: dok.id, version: dok.version, status: dok.status };
        const baris = await this.prisma.barisCapex.findMany({ where: { annualBudgetId: dok.id } });
        for (const b of baris) {
          const bulan = nilai.get(b.capexItemId) ?? Array.from({ length: 12 }, () => NOL);
          bulan[b.month - 1] = bulan[b.month - 1]!.add(b.amount);
          nilai.set(b.capexItemId, bulan);
        }
      }
    }

    let total = NOL;
    const hasil = item.map((i) => {
      const bulan = nilai.get(i.id) ?? Array.from({ length: 12 }, () => NOL);
      const jumlah = bulan.reduce((s, v) => s.add(v), NOL);
      total = total.add(jumlah);
      return {
        id: i.id,
        code: i.code,
        name: i.name,
        category: i.assetCategory,
        bulan: bulan.map((v) => v.toFixed(2)),
        total: jumlah.toFixed(2),
      };
    });
    return { tahun, dokumen, item: hasil, total: total.toFixed(2) };
  }

  private async satu(id: string, year: number): Promise<RingkasanItemCapex> {
    const d = await this.daftar(year);
    const i = d.item.find((x) => x.id === id);
    if (!i) throw new NotFoundException(galat('ERR-04', 'Item aset tidak ditemukan.'));
    return i;
  }

  async tambah(
    m: { year: number; name: string; category: KategoriAset; month: number; amount: string },
    aktor: Aktor,
  ): Promise<RingkasanItemCapex> {
    const { dok } = await this.anggaran.dokumen(m.year);
    const id = await this.prisma.$transaction(async (trx) => {
      const kode = await trx.itemCapex.findMany({ select: { code: true } });
      const urutan = kode.reduce((t, k) => Math.max(t, urutanAset(k.code)), 0) + 1;
      const item = await trx.itemCapex.create({
        data: {
          code: kodeAset(urutan),
          name: m.name,
          assetCategory: m.category,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      await trx.barisCapex.create({
        data: {
          annualBudgetId: dok.id,
          capexItemId: item.id,
          month: m.month,
          amount: new Prisma.Decimal(m.amount),
          updatedBy: aktor.id,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'capex.item_ditambah',
          entity: 'capex_item',
          entityId: item.id,
          summary: `Menambah item aset CAPEX ${item.code} ${item.name} (${BULAN_PANJANG[m.month - 1]} ${m.year})${tandaBerlaku(dok.status)}`,
          after: {
            code: item.code,
            name: item.name,
            category: m.category,
            year: m.year,
            month: m.month,
            amount: m.amount,
          },
        },
        trx,
      );
      return item.id;
    });
    return this.satu(id, m.year);
  }

  async ubah(
    id: string,
    perubahan: { name?: string; category?: KategoriAset },
    aktor: Aktor,
  ): Promise<RingkasanItemCapex> {
    const lama = await this.prisma.itemCapex.findUnique({ where: { id } });
    if (!lama) throw new NotFoundException(galat('ERR-04', 'Item aset tidak ditemukan.'));
    await this.prisma.$transaction(async (trx) => {
      const baru = await trx.itemCapex.update({
        where: { id },
        data: {
          ...(perubahan.name !== undefined ? { name: perubahan.name } : {}),
          ...(perubahan.category !== undefined ? { assetCategory: perubahan.category } : {}),
          updatedBy: aktor.id,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'capex.item_diubah',
          entity: 'capex_item',
          entityId: id,
          summary: `Mengubah item aset CAPEX ${baru.code} ${baru.name}`,
          before: { name: lama.name, category: lama.assetCategory },
          after: { name: baru.name, category: baru.assetCategory },
        },
        trx,
      );
    });
    const tahun = await this.tahunDari();
    if (tahun === null) {
      const i = await this.prisma.itemCapex.findUniqueOrThrow({ where: { id } });
      return {
        id,
        code: i.code,
        name: i.name,
        category: i.assetCategory,
        bulan: Array.from({ length: 12 }, () => '0.00'),
        total: '0.00',
      };
    }
    return this.satu(id, tahun);
  }

  /**
   * US-22 — penyuntingan sel CAPEX item × bulan pada dokumen tahunan (tab CAPEX mockup).
   * Semua atau tidak sama sekali; satu catatan audit per penyimpanan.
   */
  async ubahNilai(
    year: number,
    perubahan: { capexItemId: string; month: number; amount: string }[],
    aktor: Aktor,
  ): Promise<{ diubah: number }> {
    const { dok } = await this.anggaran.dokumen(year);
    const id = [...new Set(perubahan.map((p) => p.capexItemId))];
    const item = await this.prisma.itemCapex.findMany({ where: { id: { in: id } } });
    const peta = new Map(item.map((i) => [i.id, i]));
    const hilang = id.find((x) => !peta.has(x));
    if (hilang) throw new NotFoundException(galat('ERR-04', 'Item aset tidak ditemukan.'));

    return this.prisma.$transaction(async (trx) => {
      const sebelum: Record<string, string>[] = [];
      const sesudah: Record<string, string>[] = [];
      for (const p of perubahan) {
        const baru = new Prisma.Decimal(p.amount);
        const kunci = {
          annualBudgetId_capexItemId_month: {
            annualBudgetId: dok.id,
            capexItemId: p.capexItemId,
            month: p.month,
          },
        };
        const lama = await trx.barisCapex.findUnique({ where: kunci });
        if (lama?.amount.equals(baru) || (!lama && baru.isZero())) continue;
        await trx.barisCapex.upsert({
          where: kunci,
          create: {
            annualBudgetId: dok.id,
            capexItemId: p.capexItemId,
            month: p.month,
            amount: baru,
            updatedBy: aktor.id,
          },
          update: { amount: baru, updatedBy: aktor.id },
        });
        const sel = { item: peta.get(p.capexItemId)!.code, bulan: BULAN_PANJANG[p.month - 1]! };
        sebelum.push({ ...sel, nilai: (lama?.amount ?? NOL).toFixed(2) });
        sesudah.push({ ...sel, nilai: baru.toFixed(2) });
      }
      if (sesudah.length > 0) {
        const c = sesudah[0]!;
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peran,
            action: 'capex.nilai_diubah',
            entity: 'annual_budget',
            entityId: dok.id,
            summary: `Mengubah CAPEX anggaran tahunan ${year} v${dok.version}: ${
              sesudah.length === 1 ? `${c.item} ${c.bulan}` : `${sesudah.length} sel`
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

  /**
   * Menghapus item beserta nilainya pada dokumen tahun yang sedang disunting. Item yang sudah
   * dianggarkan pada dokumen lain (tahun lain atau versi lama) tidak dapat dihapus, agar
   * anggaran yang sudah diajukan, berlaku, atau ditutup tidak berubah diam-diam (BR-02).
   */
  async hapus(id: string, year: number, aktor: Aktor): Promise<void> {
    const item = await this.prisma.itemCapex.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(galat('ERR-04', 'Item aset tidak ditemukan.'));
    const { dok } = await this.anggaran.dokumen(year);
    const lain = await this.prisma.barisCapex.findFirst({
      where: { capexItemId: id, annualBudgetId: { not: dok.id }, amount: { not: 0 } },
      include: { dokumen: { include: { tahun: true } } },
    });
    if (lain) {
      throw new ConflictException(
        galat(
          'ERR-03',
          `Item ${item.code} sudah dianggarkan pada anggaran tahunan ${lain.dokumen.tahun.year} versi ${lain.dokumen.version}; tidak dapat dihapus.`,
        ),
      );
    }
    await this.prisma.$transaction(async (trx) => {
      const baris = await trx.barisCapex.findMany({ where: { capexItemId: id } });
      await trx.barisCapex.deleteMany({ where: { capexItemId: id } });
      await trx.itemCapex.delete({ where: { id } });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'capex.item_dihapus',
          entity: 'capex_item',
          entityId: id,
          summary: `Menghapus item aset CAPEX ${item.code} ${item.name}${tandaBerlaku(dok.status)}`,
          before: {
            code: item.code,
            name: item.name,
            category: item.assetCategory,
            total: baris.reduce((s, b) => s.add(b.amount), NOL).toFixed(2),
          },
        },
        trx,
      );
    });
  }
}
