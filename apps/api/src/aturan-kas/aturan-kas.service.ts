/**
 * Aturan waktu kas (US-18, API-09, API-10, ENT-11…ENT-13, RUL-04, RUL-06, FR-17a, FR-18).
 *
 * Asisten Manajer Finance menambah, mengubah, dan menghapus aturan (K-13, K-25). Akun biaya
 * yang tidak tercakup aturan mana pun tidak akan muncul di anggaran kas (RUL-06), sehingga
 * daftarnya selalu dikembalikan bersama aturan. Akun yang tercakup lebih dari satu aturan
 * diperingatkan, tidak dilarang (FR-17a).
 *
 * Aturan CAPEX (`is_capex`) tidak mencakup akun — nilainya dari tab CAPEX — dan tidak dapat
 * dihapus (mockup `fixed`).
 */
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  JENIS_AKUN_BIAYA,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  NAMA_WAKTU_KAS,
  WAKTU_TAGIH_BAWAAN,
  type KategoriPendapatan,
  type WaktuKas,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { ProyekService } from '../proyek/proyek.service.js';

export interface Aktor {
  id: string;
  peran: string | null;
}

export interface AkunRingkas {
  id: string;
  code: string;
  name: string;
}

export interface RingkasanAturan {
  id: string;
  label: string;
  timing: WaktuKas;
  isCapex: boolean;
  sort: number;
  akun: AkunRingkas[];
}

export interface DaftarAturan {
  aturan: RingkasanAturan[];
  /** RUL-06 — akun biaya yang belum tercakup aturan mana pun. */
  belumTercakup: AkunRingkas[];
  /** FR-17a — akun yang tercakup lebih dari satu aturan. */
  ganda: (AkunRingkas & { aturan: string[] })[];
}

export interface AturanTagihTahun {
  tahun: number | null;
  aturan: { category: KategoriPendapatan; timing: WaktuKas }[];
}

type Klien = Prisma.TransactionClient | PrismaService;

@Injectable()
export class AturanKasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly proyek: ProyekService,
  ) {}

  async daftar(): Promise<DaftarAturan> {
    const [aturan, biaya] = await Promise.all([
      this.prisma.aturanKas.findMany({
        where: { isActive: true },
        orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
        include: { akun: { include: { akun: { select: { id: true, code: true, name: true } } } } },
      }),
      this.prisma.akun.findMany({
        where: { isGroup: false, isActive: true, type: { in: [...JENIS_AKUN_BIAYA] } },
        select: { id: true, code: true, name: true },
        orderBy: { code: 'asc' },
      }),
    ]);

    const pencakup = new Map<string, string[]>();
    for (const a of aturan) {
      for (const { akun } of a.akun)
        pencakup.set(akun.id, [...(pencakup.get(akun.id) ?? []), a.label]);
    }

    const akunGanda = new Map<string, AkunRingkas>();
    for (const a of aturan) for (const { akun } of a.akun) akunGanda.set(akun.id, akun);

    return {
      aturan: aturan.map((a) => ({
        id: a.id,
        label: a.label,
        timing: a.timing,
        isCapex: a.isCapex,
        sort: a.sort,
        akun: a.akun.map((x) => x.akun).sort((p, q) => p.code.localeCompare(q.code)),
      })),
      belumTercakup: biaya.filter((b) => !pencakup.has(b.id)),
      ganda: [...pencakup.entries()]
        .filter(([, label]) => label.length > 1)
        .map(([id, label]) => ({ ...akunGanda.get(id)!, aturan: label }))
        .sort((p, q) => p.code.localeCompare(q.code)),
    };
  }

  private async pastikanAkun(klien: Klien, ids: string[]): Promise<void> {
    const ada = await klien.akun.count({
      where: { id: { in: ids }, isGroup: false, type: { in: [...JENIS_AKUN_BIAYA] } },
    });
    if (ada !== ids.length) {
      throw new UnprocessableEntityException(
        galat(
          'ERR-04',
          'Aturan waktu kas hanya mencakup akun biaya (HPP, beban operasional, beban lain).',
        ),
      );
    }
  }

  private catat(
    trx: Klien,
    aktor: Aktor,
    action: string,
    id: string,
    summary: string,
    before?: object,
    after?: object,
  ) {
    return this.audit.catat(
      {
        actorUserId: aktor.id,
        actorRole: aktor.peran,
        action,
        entity: 'cash_rule',
        entityId: id,
        summary,
        ...(before ? { before: before as Prisma.InputJsonValue } : {}),
        ...(after ? { after: after as Prisma.InputJsonValue } : {}),
      },
      trx as Prisma.TransactionClient,
    );
  }

  async tambah(
    m: { label: string; timing: WaktuKas; accountIds: string[] },
    aktor: Aktor,
  ): Promise<RingkasanAturan> {
    const id = await this.prisma.$transaction(async (trx) => {
      await this.pastikanAkun(trx, m.accountIds);
      const akhir = await trx.aturanKas.aggregate({ _max: { sort: true } });
      const r = await trx.aturanKas.create({
        data: {
          label: m.label,
          timing: m.timing,
          sort: (akhir._max.sort ?? 0) + 1,
          createdBy: aktor.id,
          updatedBy: aktor.id,
          akun: { create: m.accountIds.map((accountId) => ({ accountId })) },
        },
      });
      await this.catat(
        trx,
        aktor,
        'aturan_kas.ditambah',
        r.id,
        `Menambah aturan waktu kas: ${m.label} (${m.accountIds.length} akun, ${NAMA_WAKTU_KAS[m.timing]})`,
        undefined,
        { label: m.label, timing: m.timing, accountIds: m.accountIds },
      );
      return r.id;
    });
    return this.satu(id);
  }

  async ubah(
    id: string,
    m: { label?: string; timing?: WaktuKas; accountIds?: string[] },
    aktor: Aktor,
  ): Promise<RingkasanAturan> {
    await this.prisma.$transaction(async (trx) => {
      const lama = await trx.aturanKas.findUnique({ where: { id }, include: { akun: true } });
      if (!lama || !lama.isActive)
        throw new NotFoundException(galat('ERR-04', 'Aturan tidak ditemukan.'));
      if (m.accountIds && lama.isCapex) {
        throw new UnprocessableEntityException(
          galat('ERR-04', 'Aturan CAPEX tidak mencakup akun; nilainya dari tab CAPEX.'),
        );
      }
      if (m.accountIds) {
        await this.pastikanAkun(trx, m.accountIds);
        await trx.aturanKasAkun.deleteMany({ where: { cashRuleId: id } });
        await trx.aturanKasAkun.createMany({
          data: m.accountIds.map((accountId) => ({ cashRuleId: id, accountId })),
        });
      }
      const baru = await trx.aturanKas.update({
        where: { id },
        data: {
          ...(m.label ? { label: m.label } : {}),
          ...(m.timing ? { timing: m.timing } : {}),
          updatedBy: aktor.id,
        },
      });
      const ringkas =
        m.timing && m.timing !== lama.timing
          ? `${NAMA_WAKTU_KAS[lama.timing]} → ${NAMA_WAKTU_KAS[m.timing]}`
          : 'uraian/akun';
      await this.catat(
        trx,
        aktor,
        'aturan_kas.diubah',
        id,
        `Mengubah aturan waktu kas ${baru.label}: ${ringkas}`,
        { label: lama.label, timing: lama.timing, accountIds: lama.akun.map((a) => a.accountId) },
        {
          label: baru.label,
          timing: baru.timing,
          ...(m.accountIds ? { accountIds: m.accountIds } : {}),
        },
      );
    });
    return this.satu(id);
  }

  /**
   * Menghapus aturan (K-25). Jumlah akun yang kehilangan jadwal bayarnya dikembalikan agar
   * layar dapat memperingatkannya. Dokumen kas yang sudah tersimpan tidak tersentuh (SRS-D04).
   */
  async hapus(id: string, aktor: Aktor): Promise<{ akunTerdampak: number }> {
    return this.prisma.$transaction(async (trx) => {
      const lama = await trx.aturanKas.findUnique({ where: { id }, include: { akun: true } });
      if (!lama || !lama.isActive)
        throw new NotFoundException(galat('ERR-04', 'Aturan tidak ditemukan.'));
      if (lama.isCapex) {
        throw new ConflictException(galat('ERR-03', 'Aturan CAPEX tidak dapat dihapus.'));
      }
      await trx.aturanKas.delete({ where: { id } });
      await this.catat(
        trx,
        aktor,
        'aturan_kas.dihapus',
        id,
        `Menghapus aturan waktu kas: ${lama.label} (${lama.akun.length} akun kehilangan jadwal bayar)`,
        { label: lama.label, timing: lama.timing, accountIds: lama.akun.map((a) => a.accountId) },
      );
      return { akunTerdampak: lama.akun.length };
    });
  }

  private async satu(id: string): Promise<RingkasanAturan> {
    const { aturan } = await this.daftar();
    return aturan.find((a) => a.id === id)!;
  }

  // ── API-10 aturan penagihan pendapatan (FR-18) ─────────────────────────────

  async daftarTagih(year?: number): Promise<AturanTagihTahun> {
    const tahun = await this.proyek.tahunDari(year);
    if (!tahun) return { tahun: year ?? null, aturan: [] };
    const tersimpan = await this.prisma.aturanTagih.findMany({ where: { fiscalYearId: tahun.id } });
    return {
      tahun: tahun.year,
      aturan: KATEGORI_PENDAPATAN.map((k) => ({
        category: k,
        timing: tersimpan.find((t) => t.category === k)?.timing ?? WAKTU_TAGIH_BAWAAN[k],
      })),
    };
  }

  async ubahTagih(
    year: number,
    kategori: KategoriPendapatan,
    timing: WaktuKas,
    aktor: Aktor,
  ): Promise<AturanTagihTahun> {
    const tahun = await this.prisma.tahunAnggaran.findUnique({ where: { year } });
    if (!tahun) throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${year} tidak ada.`));
    const lama = (await this.daftarTagih(year)).aturan.find((a) => a.category === kategori)!.timing;

    await this.prisma.$transaction(async (trx) => {
      const r = await trx.aturanTagih.upsert({
        where: { fiscalYearId_category: { fiscalYearId: tahun.id, category: kategori } },
        create: { fiscalYearId: tahun.id, category: kategori, timing, updatedBy: aktor.id },
        update: { timing, updatedBy: aktor.id },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'aturan_tagih.diubah',
          entity: 'revenue_collection_rule',
          entityId: r.id,
          summary:
            `Mengubah aturan tagih ${NAMA_KATEGORI[kategori]} ${year}: ` +
            `${NAMA_WAKTU_KAS[lama]} → ${NAMA_WAKTU_KAS[timing]}`,
          before: { timing: lama },
          after: { timing },
        },
        trx,
      );
    });
    return this.daftarTagih(year);
  }
}
