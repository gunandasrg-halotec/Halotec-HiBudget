/**
 * Master proyek & kategori penjualan (US-15, API-07, ENT-07, ENT-08, FR-03, FR-04, K-26).
 *
 * Kategori melekat pada pasangan proyek × tahun anggaran (ENT-08), sehingga proyek yang
 * sama dapat berstatus Leads pada 2027 dan Berkontrak pada 2028. Proyek tanpa produk Jurnal
 * diperbolehkan (K-16); tautannya diisi setelah kontrak terbit (BR-10).
 */
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BULAN_PENDEK,
  KATEGORI_PENDAPATAN,
  akunHppProyek,
  hitungMargin,
  jumlahkanMarginRealisasi,
  type MarginRealisasi,
  type MarginProyek,
  NAMA_KATEGORI,
  JENIS_PROYEK,
  susunKodeProyek,
  tahunAktif,
  type KategoriPendapatan,
} from '@hibudget/shared';
import { BELUM_ADA_TRANSAKSI, muatMarginRealisasi } from '../realisasi/aktual-proyek.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { NOL, bulanDari, dokumenTahun } from './nilai-proyek.js';
import { bangunUlangProyeksi } from './proyeksi.js';
import { hitungPencapaian, type Pencapaian } from './pencapaian.js';
import { pastikanDapatDisunting, tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';

export interface Aktor {
  id: string;
  peran: string | null;
}

/** US-92 — HPP proyek satu akun HPP (ENT-09a). */
export interface HppAkunProyek {
  accountId: string;
  code: string;
  name: string;
  bulan: string[];
  total: string;
}

export interface RingkasanProyek {
  id: string;
  code: string;
  name: string;
  /** US-97 — bagian kode; kosong pada proyek lama bergaya `P-27-01`. */
  client: string | null;
  projectType: string | null;
  startYear: number;
  jurnalProductName: string | null;
  akun: { id: string; code: string; name: string };
  category: KategoriPendapatan;
  /** Nilai anggaran proyek Januari–Desember pada tahun itu (ENT-09, string desimal). */
  bulan: string[];
  nilai: string;
  /** US-92 — HPP proyek per akun HPP; kosong bila belum diisi. */
  hpp: HppAkunProyek[];
  hppBulan: string[];
  hppTotal: string;
  /** US-95 / RUL-36 — margin rencana (nilai proyek − HPP proyek). */
  margin: MarginProyek;
  /** US-99 / RUL-38 — margin realisasi dari transaksi Jurnal bertag kode proyek. */
  realisasi: MarginRealisasi;
}

/** Ringkasan per kategori (mockup `P.proyek`, FR-04a). */
export interface RingkasanKategori {
  category: KategoriPendapatan;
  jumlahProyek: number;
  /** Jumlah nilai proyek terdaftar (bukan target; US-89). */
  nilaiProyek: string;
  /** US-95 — jumlah HPP proyek kategori itu dan margin rencananya. */
  hppProyek: string;
  margin: MarginProyek;
  realisasi: MarginRealisasi;
}

export interface DaftarProyek {
  tahun: number | null;
  /** US-88 — Target Penjualan tahun itu (tanpa PPN); `null` = belum diisi. */
  target: string | null;
  /** US-88 A — pencapaian nilai proyek bertingkat terhadap target. */
  pencapaian: Pencapaian;
  proyek: RingkasanProyek[];
  ringkasan: RingkasanKategori[];
}

type Klien = Prisma.TransactionClient | PrismaService;

export interface BarisHppMasukan {
  accountId: string;
  bulan: string[];
}

@Injectable()
export class ProyekService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Tahun yang diminta, atau tahun aktif (US-13). */
  async tahunDari(year?: number): Promise<{ id: string; year: number } | null> {
    if (year !== undefined) {
      return this.prisma.tahunAnggaran.findUnique({
        where: { year },
        select: { id: true, year: true },
      });
    }
    const semua = await this.prisma.tahunAnggaran.findMany({
      select: { id: true, year: true, status: true },
    });
    const aktif = tahunAktif(semua);
    return semua.find((t) => t.year === aktif) ?? null;
  }

  async daftar(year?: number): Promise<DaftarProyek> {
    const tahun = await this.tahunDari(year);
    if (!tahun) {
      return {
        tahun: year ?? null,
        target: null,
        pencapaian: hitungPencapaian(null, {}),
        proyek: [],
        ringkasan: [],
      };
    }
    const baris = await this.prisma.proyekTahun.findMany({
      where: { fiscalYearId: tahun.id },
      include: {
        proyek: { include: { akunPendapatan: true } },
        anggaran: true,
        biaya: { include: { akun: true } },
      },
      orderBy: { proyek: { code: 'asc' } },
    });
    const dok = await dokumenTahun(this.prisma, tahun.id);
    const aktual = await muatMarginRealisasi(this.prisma, tahun.year);
    const realisasiProyek = (id: string) => aktual.get(id) ?? BELUM_ADA_TRANSAKSI;
    const nilaiKategori = Object.fromEntries(
      KATEGORI_PENDAPATAN.map((k) => [
        k,
        baris
          .filter((b) => b.category === k)
          .flatMap((b) => b.anggaran)
          .reduce((s, a) => s.add(a.amount), NOL),
      ]),
    ) as Record<KategoriPendapatan, Prisma.Decimal>;
    const pencapaian = hitungPencapaian(dok?.salesTarget ?? null, nilaiKategori);
    const ringkasan = KATEGORI_PENDAPATAN.map((k) => {
      const milik = baris.filter((b) => b.category === k);
      const nilaiProyek = milik.flatMap((b) => b.anggaran).reduce((s, a) => s.add(a.amount), NOL);
      const hppProyek = milik.flatMap((b) => b.biaya).reduce((s, a) => s.add(a.amount), NOL);
      return {
        category: k,
        jumlahProyek: milik.length,
        nilaiProyek: nilaiProyek.toFixed(2),
        hppProyek: hppProyek.toFixed(2),
        margin: hitungMargin(nilaiProyek.toFixed(2), hppProyek.toFixed(2)),
        realisasi: jumlahkanMarginRealisasi(milik.map((b) => realisasiProyek(b.projectId))),
      };
    });
    return {
      tahun: tahun.year,
      target: pencapaian.target,
      pencapaian,
      ringkasan,
      proyek: baris.map((b) => {
        const nilai = b.anggaran.reduce((t, a) => t.add(a.amount), NOL).toFixed(2);
        const perAkun = new Map<string, HppAkunProyek>();
        const hppBulan = Array.from({ length: 12 }, () => NOL);
        for (const c of [...b.biaya].sort((x, y) => x.akun.code.localeCompare(y.akun.code))) {
          const ada = perAkun.get(c.accountId) ?? {
            accountId: c.accountId,
            code: c.akun.code,
            name: c.akun.name,
            bulan: Array.from({ length: 12 }, () => '0.00'),
            total: '0.00',
          };
          ada.bulan[c.month - 1] = c.amount.toFixed(2);
          ada.total = new Prisma.Decimal(ada.total).add(c.amount).toFixed(2);
          perAkun.set(c.accountId, ada);
          hppBulan[c.month - 1] = hppBulan[c.month - 1]!.add(c.amount);
        }
        const hppTotal = hppBulan.reduce((t, v) => t.add(v), NOL).toFixed(2);
        return {
          id: b.proyek.id,
          code: b.proyek.code,
          name: b.proyek.name,
          client: b.proyek.client,
          projectType: b.proyek.projectType,
          startYear: b.proyek.startYear,
          jurnalProductName: b.proyek.jurnalProductName,
          akun: {
            id: b.proyek.akunPendapatan.id,
            code: b.proyek.akunPendapatan.code,
            name: b.proyek.akunPendapatan.name,
          },
          category: b.category,
          bulan: bulanDari(b.anggaran).map((v) => v.toFixed(2)),
          nilai,
          hpp: [...perAkun.values()],
          hppBulan: hppBulan.map((v) => v.toFixed(2)),
          hppTotal,
          margin: hitungMargin(nilai, hppTotal),
          realisasi: realisasiProyek(b.projectId),
        };
      }),
    };
  }

  private async pastikanAkunPendapatan(klien: Klien, id: string): Promise<void> {
    const akun = await klien.akun.findUnique({ where: { id } });
    if (!akun || akun.type !== 'revenue' || akun.isGroup) {
      throw new UnprocessableEntityException(
        galat('ERR-04', 'Akun proyek harus akun penjualan di COA (bukan kelompok).'),
      );
    }
  }

  /** Kode unik tanpa membedakan huruf besar-kecil (K-59); `kecuali` = proyek yang sedang diubah. */
  private async pastikanKodeBebas(klien: Klien, kode: string, kecuali?: string): Promise<void> {
    const ada = await klien.proyek.findFirst({
      where: {
        code: { equals: kode, mode: 'insensitive' },
        ...(kecuali ? { id: { not: kecuali } } : {}),
      },
      select: { code: true, name: true },
    });
    if (ada) {
      throw new ConflictException(
        galat('ERR-03', `Kode proyek ${ada.code} sudah dipakai oleh proyek "${ada.name}".`),
      );
    }
  }

  private async akunDariJenis(klien: Klien, jenis: string): Promise<string> {
    const peta = await klien.jenisProyekAkun.findUnique({ where: { projectType: jenis } });
    if (!peta) {
      throw new UnprocessableEntityException(
        galat(
          'ERR-04',
          `Akun penjualan untuk jenis proyek ${jenis} belum diatur; pilih akun penjualan atau atur pemetaan jenis proyek.`,
        ),
      );
    }
    return peta.revenueAccountId;
  }

  /** US-97 — pemetaan jenis proyek → akun penjualan (kosong bila belum diatur). */
  async petaJenis(): Promise<{
    jenis: { jenis: string; akun: { id: string; code: string; name: string } | null }[];
  }> {
    const peta = await this.prisma.jenisProyekAkun.findMany({ include: { akunPendapatan: true } });
    const per = new Map(peta.map((p) => [p.projectType, p.akunPendapatan]));
    return {
      jenis: JENIS_PROYEK.map((j) => {
        const a = per.get(j);
        return { jenis: j, akun: a ? { id: a.id, code: a.code, name: a.name } : null };
      }),
    };
  }

  async setPetaJenis(jenis: string, akunId: string | null, aktor: Aktor) {
    if (!(JENIS_PROYEK as readonly string[]).includes(jenis)) {
      throw new NotFoundException(galat('ERR-04', `Jenis proyek ${jenis} tidak dikenal.`));
    }
    await this.prisma.$transaction(async (trx) => {
      const lama = await trx.jenisProyekAkun.findUnique({
        where: { projectType: jenis },
        include: { akunPendapatan: true },
      });
      if (akunId) await this.pastikanAkunPendapatan(trx, akunId);
      const baru = akunId ? await trx.akun.findUniqueOrThrow({ where: { id: akunId } }) : null;
      if (akunId) {
        await trx.jenisProyekAkun.upsert({
          where: { projectType: jenis },
          create: { projectType: jenis, revenueAccountId: akunId, updatedBy: aktor.id },
          update: { revenueAccountId: akunId, updatedBy: aktor.id },
        });
      } else if (lama) {
        await trx.jenisProyekAkun.delete({ where: { projectType: jenis } });
      }
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.jenis_dipetakan',
          entity: 'project_type',
          entityId: jenis,
          summary: `Memetakan jenis proyek ${jenis} ke akun penjualan ${baru ? `${baru.code} ${baru.name}` : '(kosong)'}`,
          before: { akun: lama?.akunPendapatan.code ?? null },
          after: { akun: baru?.code ?? null },
        },
        trx,
      );
    });
    return this.petaJenis();
  }

  private async tahunWajib(klien: Klien, year: number) {
    const tahun = await klien.tahunAnggaran.findUnique({ where: { year } });
    if (!tahun) throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${year} tidak ada.`));
    return tahun;
  }

  async tambah(
    masukan: {
      year: number;
      /** US-97 — bagian kode proyek (K-59). */
      client: string;
      projectType: string;
      tahun?: number;
      name: string;
      category: KategoriPendapatan;
      /** Bawaan: akun dari pemetaan jenis proyek. */
      revenueAccountId?: string;
      jurnalProductName?: string | null;
      /** US-89 — nilai proyek per bulan; kosong = 0. */
      bulan?: string[];
      /** US-93 — HPP proyek awal per akun HPP × bulan; kosong = 0. */
      hpp?: BarisHppMasukan[];
    },
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const id = await this.prisma.$transaction(async (trx) => {
      const tahun = await this.tahunWajib(trx, masukan.year);
      const akunId =
        masukan.revenueAccountId ?? (await this.akunDariJenis(trx, masukan.projectType));
      await this.pastikanAkunPendapatan(trx, akunId);

      const startYear = masukan.tahun ?? masukan.year;
      const kode = susunKodeProyek({
        client: masukan.client,
        jenis: masukan.projectType,
        nama: masukan.name,
        tahun: startYear,
      });
      await this.pastikanKodeBebas(trx, kode);
      const proyek = await trx.proyek.create({
        data: {
          code: kode,
          name: masukan.name,
          client: masukan.client,
          projectType: masukan.projectType,
          startYear,
          jurnalProductName: masukan.jurnalProductName ?? null,
          revenueAccountId: akunId,
          createdBy: aktor.id,
          updatedBy: aktor.id,
          perTahun: {
            create: { fiscalYearId: tahun.id, category: masukan.category, updatedBy: aktor.id },
          },
        },
        include: { perTahun: true },
      });
      const nilaiAwal = (masukan.bulan ?? []).map((v) => new Prisma.Decimal(v));
      if (nilaiAwal.some((v) => !v.isZero())) {
        const pt = proyek.perTahun[0]!;
        await trx.barisAnggaranProyek.createMany({
          data: nilaiAwal.map((amount, i) => ({
            projectYearId: pt.id,
            month: i + 1,
            amount,
            updatedBy: aktor.id,
          })),
        });
      }
      const hppAwal = masukan.hpp?.length
        ? await this.tulisBiaya(trx, proyek.perTahun[0]!.id, masukan.hpp, aktor.id)
        : null;
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.ditambah',
          entity: 'project',
          entityId: proyek.id,
          summary: `Menambah proyek ${proyek.code} ${proyek.name} (${NAMA_KATEGORI[masukan.category]} ${masukan.year})`,
          after: {
            code: proyek.code,
            name: proyek.name,
            category: masukan.category,
            year: masukan.year,
            jurnalProductName: proyek.jurnalProductName,
            nilaiProyek: nilaiAwal.reduce((t, v) => t.add(v), NOL).toFixed(2),
            ...(hppAwal ? { hppProyek: hppAwal.totalBaru } : {}),
          },
        },
        trx,
      );
      await bangunUlangProyeksi(trx, tahun.id, aktor.id);
      return proyek.id;
    });
    return this.satu(id, masukan.year);
  }

  async ubah(
    id: string,
    perubahan: {
      name?: string;
      client?: string;
      projectType?: string;
      tahun?: number;
      revenueAccountId?: string;
      jurnalProductName?: string | null;
    },
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const lama = await this.prisma.proyek.findUnique({ where: { id } });
    if (!lama) throw new NotFoundException(galat('ERR-04', 'Proyek tidak ditemukan.'));

    await this.prisma.$transaction(async (trx) => {
      if (perubahan.revenueAccountId)
        await this.pastikanAkunPendapatan(trx, perubahan.revenueAccountId);
      // US-97: kode disusun ulang dari client, jenis, nama, dan tahun; proyek lama tanpa client/
      // jenis tetap berkode lama sampai keduanya dilengkapi.
      const client = perubahan.client ?? lama.client;
      const projectType = perubahan.projectType ?? lama.projectType;
      const nama = perubahan.name ?? lama.name;
      const tahunMulai = perubahan.tahun ?? lama.startYear;
      const kodeBaru =
        client && projectType
          ? susunKodeProyek({ client, jenis: projectType, nama, tahun: tahunMulai })
          : lama.code;
      if (kodeBaru !== lama.code) {
        // US-98: transaksi Jurnal sudah ditandai dengan kode lama; mengubahnya memutus realisasi.
        if ((await trx.aktualProyek.count({ where: { projectId: id } })) > 0) {
          throw new ConflictException(
            galat(
              'ERR-03',
              `Kode proyek ${lama.code} sudah dipakai sebagai tag transaksi di Jurnal sehingga tidak dapat diubah. Ubah tag di Jurnal lebih dulu atau buat proyek baru.`,
            ),
          );
        }
        await this.pastikanKodeBebas(trx, kodeBaru, id);
      }
      const baru = await trx.proyek.update({
        where: { id },
        data: {
          code: kodeBaru,
          ...(perubahan.client !== undefined ? { client: perubahan.client } : {}),
          ...(perubahan.projectType !== undefined ? { projectType: perubahan.projectType } : {}),
          ...(perubahan.tahun !== undefined ? { startYear: perubahan.tahun } : {}),
          ...(perubahan.name !== undefined ? { name: perubahan.name } : {}),
          ...(perubahan.revenueAccountId ? { revenueAccountId: perubahan.revenueAccountId } : {}),
          ...(perubahan.jurnalProductName !== undefined
            ? { jurnalProductName: perubahan.jurnalProductName }
            : {}),
          updatedBy: aktor.id,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.diubah',
          entity: 'project',
          entityId: id,
          summary: `Mengubah proyek ${baru.code} ${baru.name}`,
          before: {
            code: lama.code,
            name: lama.name,
            revenueAccountId: lama.revenueAccountId,
            jurnalProductName: lama.jurnalProductName,
          },
          after: {
            code: baru.code,
            name: baru.name,
            revenueAccountId: baru.revenueAccountId,
            jurnalProductName: baru.jurnalProductName,
          },
        },
        trx,
      );
      // US-86: akun baru memindahkan nilai proyek ke akun itu; hanya dokumen yang masih dapat
      // disunting yang ditulis ulang, versi terkunci tetap seperti saat dibuat.
      if (perubahan.revenueAccountId && perubahan.revenueAccountId !== lama.revenueAccountId) {
        const tahunProyek = await trx.proyekTahun.findMany({
          where: { projectId: id },
          select: { fiscalYearId: true },
        });
        for (const t of tahunProyek) await bangunUlangProyeksi(trx, t.fiscalYearId, aktor.id);
      }
    });
    return this.satu(id);
  }

  /**
   * Mengisi nilai proyek per bulan (ENT-09). Nilai ini sumber rencana penjualan bulanan
   * (US-86): proyeksinya ditulis ulang pada transaksi yang sama. Hanya selama dokumen tahunan
   * dapat disunting (BR-02).
   */
  async isiNilai(
    id: string,
    year: number,
    bulan: string[],
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const tahun = await this.tahunWajib(this.prisma, year);
    const pt = await this.prisma.proyekTahun.findUnique({
      where: { projectId_fiscalYearId: { projectId: id, fiscalYearId: tahun.id } },
      include: { proyek: true, anggaran: true },
    });
    if (!pt) {
      throw new NotFoundException(galat('ERR-04', `Proyek tidak terdaftar pada tahun ${year}.`));
    }
    const dok = await dokumenTahun(this.prisma, tahun.id);
    if (dok) pastikanDapatDisunting(dok, year);
    const lama = bulanDari(pt.anggaran);
    const baru = bulan.map((v) => new Prisma.Decimal(v));
    const total = (d: Prisma.Decimal[]) => d.reduce((s, v) => s.add(v), NOL).toFixed(2);
    await this.prisma.$transaction(async (trx) => {
      for (let i = 0; i < 12; i++) {
        await trx.barisAnggaranProyek.upsert({
          where: { projectYearId_month: { projectYearId: pt.id, month: i + 1 } },
          create: { projectYearId: pt.id, month: i + 1, amount: baru[i]!, updatedBy: aktor.id },
          update: { amount: baru[i]!, updatedBy: aktor.id },
        });
      }
      // US-86: rencana penjualan ditulis ulang dari nilai proyek (transaksi yang sama).
      await bangunUlangProyeksi(trx, tahun.id, aktor.id);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.nilai_diubah',
          entity: 'project',
          entityId: id,
          summary: `Mengubah nilai proyek ${pt.proyek.code} ${year}: ${total(lama)} → ${total(baru)}${dok ? tandaBerlaku(dok.status) : ''}`,
          before: Object.fromEntries(lama.map((v, i) => [BULAN_PENDEK[i]!, v.toFixed(2)])),
          after: Object.fromEntries(baru.map((v, i) => [BULAN_PENDEK[i]!, v.toFixed(2)])),
        },
        trx,
      );
    });
    return this.satu(id, year);
  }

  /**
   * Menimpa seluruh HPP proyek satu proyek-tahun (ENT-09a): baris akun yang sama dijumlahkan,
   * akun yang tidak disebut menjadi 0. Hanya akun HPP proyek (5-xxxxx selain 5-40000, K-58).
   * Mengembalikan ringkasan sebelum/sesudah per akun untuk Log Audit.
   */
  private async tulisBiaya(
    trx: Prisma.TransactionClient,
    projectYearId: string,
    masukan: BarisHppMasukan[],
    oleh: string,
  ): Promise<{
    sebelum: Record<string, string>;
    sesudah: Record<string, string>;
    totalLama: string;
    totalBaru: string;
  }> {
    const idAkun = [...new Set(masukan.map((m) => m.accountId))];
    const akun = await trx.akun.findMany({ where: { id: { in: idAkun } } });
    const peta = new Map(akun.map((a) => [a.id, a]));
    const baru = new Map<string, Prisma.Decimal[]>();
    for (const m of masukan) {
      const a = peta.get(m.accountId);
      if (!a || !akunHppProyek(a)) {
        throw new UnprocessableEntityException(
          galat(
            'ERR-04',
            a
              ? `Akun ${a.code} bukan akun HPP proyek (HPP proyek memakai akun 5-xxxxx selain kelompok 5-40000).`
              : `Akun ${m.accountId} tidak ditemukan.`,
          ),
        );
      }
      const bulan = baru.get(m.accountId) ?? Array.from({ length: 12 }, () => NOL);
      m.bulan.forEach((v, i) => (bulan[i] = bulan[i]!.add(new Prisma.Decimal(v))));
      baru.set(m.accountId, bulan);
    }
    const lama = await trx.barisBiayaProyek.findMany({
      where: { projectYearId },
      include: { akun: true },
    });
    const totalAkun = (daftar: Map<string, Prisma.Decimal[]>) =>
      Object.fromEntries(
        [...daftar].map(([id, b]) => [
          peta.get(id)?.code ?? id,
          b.reduce((t, v) => t.add(v), NOL).toFixed(2),
        ]),
      );
    const lamaPeta = new Map<string, Prisma.Decimal[]>();
    for (const l of lama) {
      const b = lamaPeta.get(l.accountId) ?? Array.from({ length: 12 }, () => NOL);
      b[l.month - 1] = l.amount;
      lamaPeta.set(l.accountId, b);
      peta.set(l.accountId, l.akun);
    }
    await trx.barisBiayaProyek.deleteMany({ where: { projectYearId } });
    const data = [...baru].flatMap(([accountId, bulan]) =>
      bulan
        .map((amount, i) => ({ projectYearId, accountId, month: i + 1, amount, updatedBy: oleh }))
        .filter((r) => !r.amount.isZero()),
    );
    if (data.length > 0) await trx.barisBiayaProyek.createMany({ data });
    const jumlah = (d: Map<string, Prisma.Decimal[]>) =>
      [...d.values()]
        .flat()
        .reduce((t, v) => t.add(v), NOL)
        .toFixed(2);
    return {
      sebelum: totalAkun(lamaPeta),
      sesudah: totalAkun(baru),
      totalLama: jumlah(lamaPeta),
      totalBaru: jumlah(baru),
    };
  }

  /**
   * API-48 — mengisi HPP proyek (US-92, K-58). HPP proyek adalah sumber proyeksi HPP dokumen
   * tahunan (RUL-35): proyeksi ditulis ulang pada transaksi yang sama. Hanya selama dokumen
   * tahunan dapat disunting (BR-02).
   */
  async isiHpp(
    id: string,
    year: number,
    baris: BarisHppMasukan[],
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const tahun = await this.tahunWajib(this.prisma, year);
    const pt = await this.prisma.proyekTahun.findUnique({
      where: { projectId_fiscalYearId: { projectId: id, fiscalYearId: tahun.id } },
      include: { proyek: true },
    });
    if (!pt) {
      throw new NotFoundException(galat('ERR-04', `Proyek tidak terdaftar pada tahun ${year}.`));
    }
    const dok = await dokumenTahun(this.prisma, tahun.id);
    if (dok) pastikanDapatDisunting(dok, year);
    await this.prisma.$transaction(async (trx) => {
      const r = await this.tulisBiaya(trx, pt.id, baris, aktor.id);
      await bangunUlangProyeksi(trx, tahun.id, aktor.id);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.hpp_diubah',
          entity: 'project',
          entityId: id,
          summary: `Mengubah HPP proyek ${pt.proyek.code} ${year}: ${r.totalLama} → ${r.totalBaru}${dok ? tandaBerlaku(dok.status) : ''}`,
          before: r.sebelum,
          after: r.sesudah,
        },
        trx,
      );
    });
    return this.satu(id, year);
  }

  /** Satu proyek pada tahun tertentu (bawaan: tahun aktif). */
  async satu(id: string, year?: number): Promise<RingkasanProyek> {
    const { proyek } = await this.daftar(year);
    const hasil = proyek.find((p) => p.id === id);
    if (!hasil)
      throw new NotFoundException(galat('ERR-04', 'Proyek tidak ditemukan pada tahun itu.'));
    return hasil;
  }
}
