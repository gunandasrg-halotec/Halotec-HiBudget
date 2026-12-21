/**
 * Baris anggaran tahunan (US-20, API-12, API-13, API-14, ENT-15, FR-06, FR-06a, FR-08).
 *
 * Satu baris = satu akun × satu bulan, ditambah kategori penjualan untuk akun penjualan
 * (SRS-S05, K-09). Hak per baris dihitung dari peran dan cakupan (`bolehSuntingBaris`) dan
 * ditegakkan di sini, bukan hanya di layar. Keadaan dokumen diperiksa `PenjagaKeadaanDokumen`.
 */
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, type Akun } from '@prisma/client';
import {
  BULAN_PANJANG,
  JENIS_LABA_RUGI,
  JENIS_PER_BAGIAN,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  bolehSuntingBaris,
  penyusunUtama,
  type BagianAkun,
  type JenisAkun,
  type KategoriPendapatan,
  type KodeLokasiAkun,
  type PenyuntingBaris,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { galat } from '../galat.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';

export interface Aktor extends PenyuntingBaris {
  id: string;
  peranAktor: string | null;
}

export interface BarisTab {
  accountId: string;
  code: string;
  name: string;
  type: JenisAkun;
  location: KodeLokasiAkun;
  kelompok: { code: string; name: string } | null;
  /** Akun induk untuk pengelompokan tab (mockup `G[sec][].c`), contoh 5-31100 → 5-30000. */
  induk: { code: string; name: string };
  category: KategoriPendapatan | null;
  /** Nilai efektif Januari–Desember (string desimal, SRS §7). */
  bulan: string[];
  total: string;
  /**
   * US-92 — bagian `bulan` yang berasal dari proyeksi HPP proyek (hanya-baca; 0 untuk akun
   * selain HPP). HPP umum (manual) = `bulan` − `bulanProyek`.
   */
  bulanProyek: string[];
  bolehSunting: boolean;
}

export interface TabAnggaran {
  tahun: number;
  dokumen: { id: string; version: number; status: string };
  tab: BagianAkun;
  baris: BarisTab[];
}

export interface PerubahanSel {
  accountId: string;
  category?: KategoriPendapatan | null;
  month: number;
  /** Untuk akun HPP: nilai **HPP umum** (manual); proyeksi HPP proyek ditambahkan di atasnya (US-92). */
  amount: string;
}

const NOL = new Prisma.Decimal(0);

/**
 * Kode akun induk menurut susunan COA Halotec (`IS (Rp)`): dua digit pertama tetap, sisanya
 * nol — `5-31100` → `5-30000`, `6-61000` → `6-60000`. Bagian 8/9 (Pendapatan & Beban Lain)
 * berinduk langsung pada kepala bagiannya: `8-10000` → `8-00000` (mockup `G.lain`). Kode di
 * luar pola dikembalikan apa adanya.
 */
export function kodeIndukAkun(kode: string): string {
  const m = /^(\d)-(\d)\d{4}$/.exec(kode);
  if (!m) return kode;
  return m[1] === '8' || m[1] === '9' ? `${m[1]}-00000` : `${m[1]}-${m[2]}0000`;
}
const nolDuaBelas = () => Array.from({ length: 12 }, () => NOL);

@Injectable()
export class BarisAnggaranService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  /** API-12 — baris satu tab; akun penjualan selalu tampil dengan empat kategori. */
  async tab(year: number, tab: BagianAkun, penonton: PenyuntingBaris): Promise<TabAnggaran> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const baris = await this.prisma.barisAnggaranTahunan.findMany({
      where: { annualBudgetId: dok.id, akun: { type: { in: [...JENIS_PER_BAGIAN[tab]] } } },
      include: { akun: { include: { kelompok: { select: { code: true, name: true } } } } },
    });

    const akun = new Map<string, Akun & { kelompok: { code: string; name: string } | null }>();
    const nilai = new Map<string, Prisma.Decimal[]>();
    const nilaiProyek = new Map<string, Prisma.Decimal[]>();
    const kunci = (a: string, k: KategoriPendapatan | null) => `${a}|${k ?? ''}`;
    for (const b of baris) {
      akun.set(b.accountId, b.akun);
      const k = kunci(b.accountId, b.category);
      const bulan = nilai.get(k) ?? nolDuaBelas();
      bulan[b.month - 1] = b.amount;
      nilai.set(k, bulan);
      const bp = nilaiProyek.get(k) ?? nolDuaBelas();
      bp[b.month - 1] = b.projectAmount;
      nilaiProyek.set(k, bp);
    }

    const kodeInduk = [...new Set([...akun.values()].map((a) => kodeIndukAkun(a.code)))];
    const namaInduk = new Map(
      (
        await this.prisma.akun.findMany({
          where: { code: { in: kodeInduk } },
          select: { code: true, name: true },
        })
      ).map((a) => [a.code, a.name]),
    );

    const hasil: BarisTab[] = [];
    for (const a of [...akun.values()].sort((x, y) => x.code.localeCompare(y.code))) {
      const kategori: (KategoriPendapatan | null)[] =
        a.type === 'revenue' ? [...KATEGORI_PENDAPATAN] : [null];
      const boleh = bolehSuntingBaris(penonton, {
        type: a.type as JenisAkun,
        location: a.location as KodeLokasiAkun,
      });
      for (const k of kategori) {
        const bulan = nilai.get(kunci(a.id, k)) ?? nolDuaBelas();
        hasil.push({
          accountId: a.id,
          code: a.code,
          name: a.name,
          type: a.type as JenisAkun,
          location: a.location as KodeLokasiAkun,
          kelompok: a.kelompok,
          induk: {
            code: kodeIndukAkun(a.code),
            name: namaInduk.get(kodeIndukAkun(a.code)) ?? kodeIndukAkun(a.code),
          },
          category: k,
          bulan: bulan.map((v) => v.toFixed(2)),
          total: bulan.reduce((s, v) => s.add(v), NOL).toFixed(2),
          bulanProyek: (nilaiProyek.get(kunci(a.id, k)) ?? nolDuaBelas()).map((v) => v.toFixed(2)),
          bolehSunting: boleh,
        });
      }
    }
    return {
      tahun: tahun.year,
      dokumen: { id: dok.id, version: dok.version, status: dok.status },
      tab,
      baris: hasil,
    };
  }

  /** Akun yang boleh dianggarkan: daun laba rugi yang aktif (BR-04, ERR-04). */
  private pastikanAkunAnggaran(a: Akun | undefined | null, id: string): Akun {
    if (!a) throw new UnprocessableEntityException(galat('ERR-04', `Akun ${id} tidak ditemukan.`));
    if (a.isGroup || !JENIS_LABA_RUGI.includes(a.type as JenisAkun)) {
      throw new UnprocessableEntityException(
        galat('ERR-04', `Akun ${a.code} bukan akun laba rugi yang dapat dianggarkan.`),
      );
    }
    if (!a.isActive) {
      throw new UnprocessableEntityException(galat('ERR-04', `Akun ${a.code} tidak aktif.`));
    }
    return a;
  }

  /** API-13 — penyuntingan massal; semua atau tidak sama sekali. */
  async ubah(
    year: number,
    perubahan: PerubahanSel[],
    aktor: Aktor,
    sumber: 'layar' | 'excel' = 'layar',
  ): Promise<{ diubah: number }> {
    const { dok } = await this.anggaran.dokumen(year);
    const idAkun = [...new Set(perubahan.map((p) => p.accountId))];
    const daftarAkun = await this.prisma.akun.findMany({ where: { id: { in: idAkun } } });
    const peta = new Map(daftarAkun.map((a) => [a.id, a]));

    for (const p of perubahan) {
      const a = this.pastikanAkunAnggaran(peta.get(p.accountId), p.accountId);
      const kategori = p.category ?? null;
      if (
        !bolehSuntingBaris(aktor, {
          type: a.type as JenisAkun,
          location: a.location as KodeLokasiAkun,
        })
      ) {
        throw new ForbiddenException(
          galat('ERR-02', `Anda tidak berwenang mengisi akun ${a.code} ${a.name}.`),
        );
      }
      if (a.type === 'revenue') {
        // US-86: baris penjualan adalah proyeksi nilai proyek; tidak ada jalur ketik langsung.
        throw new UnprocessableEntityException(
          galat(
            'ERR-04',
            `Penjualan akun ${a.code} mengikuti nilai proyek; ubah nilainya di Proyek & Kategori.`,
          ),
        );
      }
      if (kategori !== null) {
        throw new UnprocessableEntityException(
          galat('ERR-04', `Akun ${a.code} bukan akun penjualan; kategori harus kosong.`),
        );
      }
    }

    return this.prisma.$transaction(async (trx) => {
      const sebelum: Record<string, string>[] = [];
      const sesudah: Record<string, string>[] = [];
      for (const p of perubahan) {
        const kategori = p.category ?? null;
        const baru = new Prisma.Decimal(p.amount);
        const lama = await trx.barisAnggaranTahunan.findFirst({
          where: {
            annualBudgetId: dok.id,
            accountId: p.accountId,
            category: kategori,
            month: p.month,
          },
        });
        // US-92: untuk sel HPP, `baru` = HPP umum; nilai efektif = umum + proyeksi proyek.
        const proyeksi = lama?.projectAmount ?? NOL;
        const umumLama = (lama?.amount ?? NOL).sub(proyeksi);
        if (umumLama.equals(baru) && lama) continue;
        if (lama) {
          await trx.barisAnggaranTahunan.update({
            where: { id: lama.id },
            data: { amount: baru.add(proyeksi), updatedBy: aktor.id },
          });
        } else {
          await trx.barisAnggaranTahunan.create({
            data: {
              annualBudgetId: dok.id,
              accountId: p.accountId,
              category: kategori,
              month: p.month,
              amount: baru,
              updatedBy: aktor.id,
            },
          });
        }
        const a = peta.get(p.accountId)!;
        const sel = {
          akun: a.code,
          ...(kategori ? { kategori } : {}),
          bulan: BULAN_PANJANG[p.month - 1]!,
        };
        sebelum.push({ ...sel, nilai: umumLama.toFixed(2) });
        sesudah.push({ ...sel, nilai: baru.toFixed(2) });
      }
      if (sesudah.length > 0) {
        const contoh = sesudah[0]!;
        const ringkas =
          sesudah.length === 1
            ? `${contoh.akun}${contoh.kategori ? ` ${NAMA_KATEGORI[contoh.kategori as KategoriPendapatan]}` : ''} ${contoh.bulan}`
            : `${sesudah.length} sel`;
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peranAktor,
            action:
              sumber === 'excel' ? 'anggaran_tahunan.impor_excel' : 'anggaran_tahunan.nilai_diubah',
            entity: 'annual_budget',
            entityId: dok.id,
            summary: `${sumber === 'excel' ? 'Impor Excel — mengubah' : 'Mengubah'} anggaran tahunan ${year} v${dok.version}: ${ringkas}${tandaBerlaku(dok.status)}`,
            before: { sel: sebelum },
            after: { sel: sesudah },
          },
          trx,
        );
      }
      return { diubah: sesudah.length };
    });
  }

  /** API-14 — menambah akun COA sebagai baris bernilai nol (FR-06a). */
  async tambahAkun(year: number, accountId: string, aktor: Aktor): Promise<BarisTab[]> {
    if (!penyusunUtama(aktor.peran, aktor.super)) {
      throw new ForbiddenException(
        galat('ERR-02', 'Hanya Asisten Manajer Finance yang dapat menambah baris akun.'),
      );
    }
    const { dok } = await this.anggaran.dokumen(year);
    const a = this.pastikanAkunAnggaran(
      await this.prisma.akun.findUnique({ where: { id: accountId } }),
      accountId,
    );
    if (a.type === 'revenue') {
      throw new UnprocessableEntityException(
        galat('ERR-04', 'Akun penjualan mengikuti proyek; tambahkan proyek di Proyek & Kategori.'),
      );
    }
    const sudah = await this.prisma.barisAnggaranTahunan.count({
      where: { annualBudgetId: dok.id, accountId },
    });
    if (sudah > 0) {
      throw new ConflictException(
        galat('ERR-03', `Akun ${a.code} sudah ada pada anggaran tahunan ${year}.`),
      );
    }
    await this.prisma.$transaction(async (trx) => {
      await trx.barisAnggaranTahunan.createMany({
        data: Array.from({ length: 12 }, (_, i) => ({
          annualBudgetId: dok.id,
          accountId,
          category: null,
          month: i + 1,
          amount: NOL,
          updatedBy: aktor.id,
        })),
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAktor,
          action: 'anggaran_tahunan.akun_ditambah',
          entity: 'annual_budget',
          entityId: dok.id,
          summary: `Menambah baris akun ${a.code} ${a.name} pada anggaran tahunan ${year} v${dok.version}${tandaBerlaku(dok.status)}`,
          after: { akun: a.code, nama: a.name },
        },
        trx,
      );
    });
    const bagian = (Object.keys(JENIS_PER_BAGIAN) as BagianAkun[]).find((b) =>
      JENIS_PER_BAGIAN[b].includes(a.type as JenisAkun),
    )!;
    const isi = await this.tab(year, bagian, aktor);
    return isi.baris.filter((b) => b.accountId === accountId);
  }
}
