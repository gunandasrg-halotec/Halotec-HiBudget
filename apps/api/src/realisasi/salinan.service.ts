/**
 * US-49 — salinan realisasi dari Jurnal: akun per bulan, invoice, penerimaan, saldo bank,
 * CAPEX, dan umur piutang/hutang (SRS §4.7, SRS-I02, SRS-I04, SRS-I05, FR-31…FR-35a).
 *
 * Urutan kerja menjaga data lama (SRS-I05): **seluruh** data ditarik lewat `JurnalGateway`
 * lebih dulu tanpa menyentuh basis data; baru bila semuanya berhasil, satu transaksi
 * mengganti isi bulan yang datanya diterima (`DELETE` lalu `INSERT`, SRS-I04, SRS-I12, K-39, BR-28). Kegagalan di
 * tengah jalan tidak mengubah apa pun.
 *
 * Yang ditarik dibatasi gerbang RUL-25 (BR-22, BR-25): akrual/invoice/CAPEX hanya untuk tahun
 * berlaku/ditutup; penerimaan dan saldo bank hanya untuk bulan kas disetujui/ditutup.
 * Tabel `real_*` hanya ditulis di sini — tidak pernah oleh pengguna (BR-14).
 */
import { Injectable } from '@nestjs/common';
import { Prisma, SumberData } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GerbangRealisasi } from '@hibudget/shared';
import { GerbangRealisasiService } from './gerbang.service.js';
import type {
  InvoicePenjualan,
  JurnalGateway,
  PerolehanAset,
} from '../jurnal/gateway/antarmuka.js';
import type { PenerimaanJurnal, RealisasiBulanan, SaldoBankBulanan } from '../jurnal/tipe.js';
import type { PengeluaranKasHarian } from '../jurnal/pengeluaran-kas.js';
import { jenisAkun } from '../jurnal/pengurai-buku-besar.js';
import { tulisAktualProyek } from './aktual-proyek.js';
import type { TransaksiBertag } from '../jurnal/gateway/antarmuka.js';

export interface HasilTarik {
  periodeDari: Date | null;
  periodeSampai: Date | null;
  tahunDiproses: number[];
  tahunDilewati: { tahun: number; sebab: string }[];
  counts: Record<string, number>;
}

/** Pembatas penarikan: dipakai impor CSV (US-66), yang hanya mencakup satu tahun dan rentang bulan. */
export interface OpsiTarik {
  /** Sumber yang dicatat pada baris `real_*`; bawaan `mcp`. */
  sumber?: SumberData;
  tahun?: number;
  dariBulan?: number;
  sampaiBulan?: number;
  /** Lewati umur piutang/hutang (buku besar tidak memuatnya, BR-29). */
  tanpaUmur?: boolean;
}

interface RencanaTahun {
  id: string;
  year: number;
  dariBulan: number;
  sampaiBulan: number;
  gerbang: GerbangRealisasi;
}

interface BahanTahun {
  r: RencanaTahun;
  bulanKas: number[];
  dari: Date;
  sampai: Date;
  labaRugi: RealisasiBulanan[];
  bertag: TransaksiBertag[];
  invoice: InvoicePenjualan[];
  aset: PerolehanAset[];
  penerimaan: PenerimaanJurnal[];
  saldo: SaldoBankBulanan[];
  pengeluaranKas: PengeluaranKasHarian[];
}

const Desimal = Prisma.Decimal;

const awalBulan = (t: number, b: number) => new Date(Date.UTC(t, b - 1, 1, 0, 0, 0));
const akhirBulan = (t: number, b: number) => new Date(Date.UTC(t, b, 0, 23, 59, 59));
/** Bulan (1–12) yang muncul pada sekumpulan tanggal UTC. */
const bulanDariTanggal = (tanggal: Date[]): Set<number> =>
  new Set(tanggal.map((t) => t.getUTCMonth() + 1));

/**
 * Rentang tanggal tiap bulan dalam `bulan`, untuk klausa `OR` pada penghapusan (SRS-I12, K-39).
 * Kosong bila tidak ada bulan: pemanggil tidak boleh menghapus apa pun.
 */
const rentangBulan = (tahun: number, bulan: Iterable<number>) =>
  [...bulan]
    .sort((a, b) => a - b)
    .map((b) => ({ gte: awalBulan(tahun, b), lte: akhirBulan(tahun, b) }));

/** Tanggal kalender Asia/Jakarta (UTC+7) dari sebuah saat. */
function tanggalJakarta(saat: Date): { tahun: number; bulan: number; hari: number } {
  const g = new Date(saat.getTime() + 7 * 3_600_000);
  return { tahun: g.getUTCFullYear(), bulan: g.getUTCMonth() + 1, hari: g.getUTCDate() };
}

@Injectable()
export class SalinanRealisasiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gerbang: GerbangRealisasiService,
  ) {}

  async tarik(
    runId: string,
    gateway: JurnalGateway,
    hariIni: Date = new Date(),
    opsi: OpsiTarik = {},
  ): Promise<HasilTarik> {
    const sumber = opsi.sumber ?? SumberData.mcp;
    const { tahun: tahunIni, bulan: bulanIni } = tanggalJakarta(hariIni);
    const tanggalPotret = new Date(
      Date.UTC(tahunIni, bulanIni - 1, tanggalJakarta(hariIni).hari, 12),
    );

    // ── 1. Rencana: tahun dan bulan yang boleh ditarik (RUL-25) ────────────────
    const tahunAda = await this.prisma.tahunAnggaran.findMany({
      select: { id: true, year: true },
      orderBy: { year: 'asc' },
    });
    const rencana: RencanaTahun[] = [];
    const tahunDilewati: { tahun: number; sebab: string }[] = [];
    for (const t of tahunAda) {
      if (opsi.tahun !== undefined && t.year !== opsi.tahun) continue;
      const g = await this.gerbang.baca(t.year);
      if (!g.akrual.terbuka) {
        tahunDilewati.push({
          tahun: t.year,
          sebab: g.akrual.sebab ?? 'Gerbang realisasi tertutup.',
        });
        continue;
      }
      const sampaiBerjalan = t.year < tahunIni ? 12 : t.year === tahunIni ? bulanIni : 0;
      const sampaiBulan = Math.min(sampaiBerjalan, opsi.sampaiBulan ?? 12);
      const dariBulan = opsi.dariBulan ?? 1;
      if (sampaiBulan === 0 || dariBulan > sampaiBulan) {
        tahunDilewati.push({ tahun: t.year, sebab: `Tahun ${t.year} belum dimulai.` });
        continue;
      }
      rencana.push({ id: t.id, year: t.year, dariBulan, sampaiBulan, gerbang: g });
    }

    // ── 2. Tarik semuanya dulu (tanpa menulis apa pun) ─────────────────────────
    await gateway.periksaKetersediaan();
    const akunJurnal = await gateway.daftarAkun();
    const perTahun: BahanTahun[] = [];
    for (const r of rencana) {
      const bulanKas = r.gerbang.bulan
        .filter((b) => b.bulan >= r.dariBulan && b.bulan <= r.sampaiBulan && b.kas.terbuka)
        .map((b) => b.bulan);
      const dari = awalBulan(r.year, r.dariBulan);
      const sampai = akhirBulan(r.year, r.sampaiBulan);
      const labaRugi = await gateway.labaRugiBulanan(r.year, r.dariBulan, r.sampaiBulan);
      const invoice = await gateway.invoicePenjualan(dari, sampai);
      const aset = await gateway.perolehanAset(dari, sampai);
      // Tag proyek hanya ada pada sumber MCP; ekspor CSV tidak membawanya (US-98).
      const bertag = sumber === SumberData.mcp ? await gateway.transaksiBertag(dari, sampai) : [];
      const semuaPenerimaan = bulanKas.length
        ? await gateway.penerimaanPembayaran(dari, sampai)
        : [];
      const semuaSaldo = bulanKas.length
        ? await gateway.saldoBank(r.year, r.dariBulan, r.sampaiBulan)
        : [];
      const semuaPengeluaran = bulanKas.length ? await gateway.pengeluaranKas(dari, sampai) : [];
      perTahun.push({
        r,
        bulanKas,
        dari,
        sampai,
        labaRugi,
        bertag,
        invoice,
        aset,
        penerimaan: semuaPenerimaan.filter((p) =>
          bulanKas.includes(p.tanggalBayar.getUTCMonth() + 1),
        ),
        saldo: semuaSaldo.filter((s) => bulanKas.includes(s.bulan)),
        pengeluaranKas: semuaPengeluaran.filter((p) =>
          bulanKas.includes(p.tanggal.getUTCMonth() + 1),
        ),
      });
    }
    const piutang = opsi.tanpaUmur ? [] : await gateway.umurPiutang(tanggalPotret);
    const hutang = opsi.tanpaUmur ? [] : await gateway.umurHutang(tanggalPotret);

    // ── 3. Tulis dalam satu transaksi (SRS-I04) ────────────────────────────────
    const counts: Record<string, number> = {
      akunBaru: 0,
      akunDiperbarui: 0,
      akunTakDikenal: 0,
      labaRugi: 0,
      invoice: 0,
      invoiceTakTerpetakan: 0,
      penerimaan: 0,
      saldoBank: 0,
      pengeluaranKas: 0,
      aktualProyek: 0,
      tagTakDikenal: 0,
      tagGanda: 0,
      capex: 0,
      piutang: 0,
      hutang: 0,
    };
    await this.prisma.$transaction(
      async (trx) => {
        await this.perbaruiAkun(trx, akunJurnal, counts);
        const akun = new Map(
          (await trx.akun.findMany({ select: { id: true, code: true } })).map((a) => [
            a.code,
            a.id,
          ]),
        );
        const proyekAda = await trx.proyek.findMany({
          select: { id: true, jurnalProductId: true, jurnalProductName: true },
        });
        const proyekPerProduk = new Map(
          proyekAda.filter((p) => p.jurnalProductId).map((p) => [p.jurnalProductId!, p.id]),
        );
        // Proyek lama hanya menyimpan nama produk (US-15): cocokkan nama bila id belum terisi.
        const proyekPerNama = new Map(
          proyekAda
            .filter((p) => !p.jurnalProductId && p.jurnalProductName)
            .map((p) => [p.jurnalProductName!.trim().toLowerCase(), p.id]),
        );
        const itemCapex = new Map(
          (await trx.itemCapex.findMany({ select: { id: true, name: true } })).map((i) => [
            i.name.toLowerCase(),
            i.id,
          ]),
        );

        for (const x of perTahun) {
          const { r } = x;
          // Akrual per akun per bulan (FR-31)
          // SRS-I12/K-39: hanya bulan yang benar-benar dikembalikan sumber yang diganti.
          const bulanLr = [...new Set(x.labaRugi.map((lr) => lr.bulan))];
          if (bulanLr.length > 0) {
            await trx.realisasiAkunBulan.deleteMany({
              where: { fiscalYearId: r.id, month: { in: bulanLr } },
            });
          }
          const barisLr: Prisma.RealisasiAkunBulanCreateManyInput[] = [];
          for (const lr of x.labaRugi) {
            const accountId = akun.get(lr.kodeAkun);
            if (!accountId) {
              counts.akunTakDikenal!++;
              continue;
            }
            barisLr.push({
              fiscalYearId: r.id,
              accountId,
              month: lr.bulan,
              amount: lr.jumlah,
              source: sumber,
              syncRunId: runId,
            });
          }
          await trx.realisasiAkunBulan.createMany({ data: barisLr });
          counts.labaRugi! += barisLr.length;

          // Realisasi per proyek dari tag Jurnal (US-98, ENT-29).
          if (sumber === SumberData.mcp) {
            const a = await tulisAktualProyek(
              trx,
              runId,
              r.year,
              r.dariBulan,
              r.sampaiBulan,
              x.bertag,
            );
            counts.aktualProyek! += a.aktual.length;
            counts.tagGanda! += a.tagGanda;
            counts.tagTakDikenal! += new Set(
              a.tag.filter((t) => !t.projectId).map((t) => t.tag.toLowerCase()),
            ).size;
          }

          // Invoice (FR-32) — pemetaan produk → proyek (SRS-I06, K-16). Buku besar tidak memuat
          // produk, maka pemetaan invoice yang sudah ada dipertahankan menurut nomornya.
          const pemetaanLama = new Map<
            string,
            {
              projectId: string | null;
              customer: string | null;
              produkId: string | null;
              produkNama: string | null;
            }
          >();
          const rentangInvoice = rentangBulan(
            r.year,
            bulanDariTanggal(x.invoice.map((i) => i.tanggalTerbit)),
          );
          if (sumber === SumberData.csv && rentangInvoice.length > 0) {
            for (const i of await trx.realisasiInvoice.findMany({
              where: { OR: rentangInvoice.map((issueDate) => ({ issueDate })) },
              select: {
                number: true,
                projectId: true,
                customer: true,
                jurnalProductId: true,
                jurnalProductName: true,
              },
            })) {
              pemetaanLama.set(i.number, {
                projectId: i.projectId,
                customer: i.customer,
                produkId: i.jurnalProductId,
                produkNama: i.jurnalProductName,
              });
            }
          }
          if (rentangInvoice.length > 0) {
            await trx.realisasiInvoice.deleteMany({
              where: { OR: rentangInvoice.map((issueDate) => ({ issueDate })) },
            });
          }
          const unik = new Map<string, Prisma.RealisasiInvoiceCreateManyInput>();
          for (const i of x.invoice) {
            const kunci = `${i.nomor}|${i.tanggalTerbit.toISOString().slice(0, 10)}`;
            const lama = pemetaanLama.get(i.nomor);
            const projectId =
              (i.produkId ? proyekPerProduk.get(i.produkId) : undefined) ??
              (i.produkNama ? proyekPerNama.get(i.produkNama.trim().toLowerCase()) : undefined) ??
              lama?.projectId ??
              null;
            const ada = unik.get(kunci);
            if (ada) {
              ada.amount = new Desimal(ada.amount as Prisma.Decimal).plus(i.jumlah);
              ada.taxAmount = new Desimal(ada.taxAmount as Prisma.Decimal).plus(i.pajak);
              ada.paidAmount = new Desimal(ada.paidAmount as Prisma.Decimal).plus(i.terbayar);
              continue;
            }
            unik.set(kunci, {
              number: i.nomor,
              issueDate: i.tanggalTerbit,
              customer: i.pelanggan ?? lama?.customer ?? null,
              amount: i.jumlah,
              taxAmount: i.pajak,
              paidAmount: i.terbayar,
              accountId: i.kodeAkun ? (akun.get(i.kodeAkun) ?? null) : null,
              jurnalProductId: i.produkId ?? lama?.produkId ?? null,
              jurnalProductName: i.produkNama ?? lama?.produkNama ?? null,
              projectId,
              source: sumber,
              syncRunId: runId,
            });
            if (!projectId) counts.invoiceTakTerpetakan!++;
          }
          await trx.realisasiInvoice.createMany({ data: [...unik.values()] });
          counts.invoice! += unik.size;

          // CAPEX (FR-35)
          const rentangCapex = rentangBulan(
            r.year,
            bulanDariTanggal(x.aset.map((a) => a.tanggalPerolehan)),
          );
          if (rentangCapex.length > 0) {
            await trx.realisasiCapex.deleteMany({
              where: { OR: rentangCapex.map((acquiredAt) => ({ acquiredAt })) },
            });
          }
          await trx.realisasiCapex.createMany({
            data: x.aset.map((a) => ({
              assetName: a.nama,
              acquiredAt: a.tanggalPerolehan,
              amount: a.jumlah,
              capexItemId: itemCapex.get(a.nama.toLowerCase()) ?? null,
              source: sumber,
              syncRunId: runId,
            })),
          });
          counts.capex! += x.aset.length;

          // Kas per bulan yang gerbangnya terbuka (BR-22)
          // Bulan tanpa data dari sumber tidak dikosongkan (SRS-I12).
          const rentangPenerimaan = rentangBulan(
            r.year,
            bulanDariTanggal(x.penerimaan.map((p) => p.tanggalBayar)),
          );
          if (rentangPenerimaan.length > 0) {
            await trx.realisasiPenerimaan.deleteMany({
              where: { OR: rentangPenerimaan.map((paidDate) => ({ paidDate })) },
            });
          }
          const rentangSaldo = rentangBulan(
            r.year,
            bulanDariTanggal(x.saldo.map((sd) => sd.tanggal)),
          );
          if (rentangSaldo.length > 0) {
            await trx.realisasiSaldoBank.deleteMany({
              where: { OR: rentangSaldo.map((asOfDate) => ({ asOfDate })) },
            });
          }
          await trx.realisasiPenerimaan.createMany({
            data: x.penerimaan.map((p) => ({
              paidDate: p.tanggalBayar,
              invoiceNumber: p.nomorInvoice,
              amount: p.jumlah,
              bankAccount: p.rekening,
              source: sumber,
              syncRunId: runId,
            })),
          });
          counts.penerimaan! += x.penerimaan.length;
          // Pengeluaran kas harian (RUL-32): hanya bulan yang datanya diterima diganti.
          const rentangKeluar = rentangBulan(
            r.year,
            bulanDariTanggal(x.pengeluaranKas.map((p) => p.tanggal)),
          );
          if (rentangKeluar.length > 0) {
            await trx.realisasiPengeluaranKas.deleteMany({
              where: { OR: rentangKeluar.map((paidDate) => ({ paidDate })) },
            });
          }
          await trx.realisasiPengeluaranKas.createMany({
            data: x.pengeluaranKas.map((p) => ({
              paidDate: p.tanggal,
              refNumber: p.nomor,
              amount: p.jumlah,
              source: sumber,
              syncRunId: runId,
            })),
          });
          counts.pengeluaranKas! += x.pengeluaranKas.length;
          const saldoUnik = new Map<string, Prisma.RealisasiSaldoBankCreateManyInput>();
          for (const s of x.saldo) {
            const accountId = akun.get(s.kodeAkun);
            if (!accountId) {
              counts.akunTakDikenal!++;
              continue;
            }
            saldoUnik.set(`${accountId}|${s.tanggal.toISOString().slice(0, 10)}`, {
              accountId,
              asOfDate: s.tanggal,
              balance: s.saldo,
              source: sumber,
              syncRunId: runId,
            });
          }
          await trx.realisasiSaldoBank.createMany({ data: [...saldoUnik.values()] });
          counts.saldoBank! += saldoUnik.size;
        }

        if (opsi.tanpaUmur) return;

        // Umur piutang dan hutang: potret hari ini, diganti bila disinkron ulang pada hari yang sama
        await trx.piutangTerbuka.deleteMany({
          where: { snapshotDate: tanggalPotret, source: sumber },
        });
        await trx.piutangTerbuka.createMany({
          data: piutang.map((p) => ({
            snapshotDate: tanggalPotret,
            granularity: 'invoice' as const,
            invoiceNumber: p.nomorInvoice,
            invoiceDate: p.tanggalInvoice,
            dueDate: p.jatuhTempo,
            customer: p.pelanggan,
            amount: p.jumlah,
            outstanding: p.sisa,
            source: sumber,
            syncRunId: runId,
          })),
        });
        counts.piutang = piutang.length;
        await trx.hutangTerbuka.deleteMany({
          where: { snapshotDate: tanggalPotret, source: sumber, sourceKind: 'aging' },
        });
        await trx.hutangTerbuka.createMany({
          data: hutang.map((h) => ({
            snapshotDate: tanggalPotret,
            sourceKind: 'aging' as const,
            billNumber: h.nomorTagihan,
            supplier: h.pemasok,
            dueDate: h.jatuhTempo,
            amount: h.jumlah,
            outstanding: h.sisa,
            source: sumber,
            syncRunId: runId,
          })),
        });
        counts.hutang = hutang.length;
      },
      { timeout: 60_000, maxWait: 10_000 },
    );

    return {
      periodeDari: perTahun.length ? perTahun[0]!.dari : null,
      periodeSampai: perTahun.length ? perTahun[perTahun.length - 1]!.sampai : null,
      tahunDiproses: rencana.map((r) => r.year),
      tahunDilewati,
      counts,
    };
  }

  /** COA (ENT-05): nama diperbarui, akun baru dibuat; lokasi yang dipelihara HiBudget tidak disentuh. */
  private async perbaruiAkun(
    trx: Prisma.TransactionClient,
    daftar: { kode: string; nama: string }[],
    counts: Record<string, number>,
  ): Promise<void> {
    const ada = new Map(
      (await trx.akun.findMany({ select: { code: true, name: true } })).map((a) => [
        a.code,
        a.name,
      ]),
    );
    const sekarang = new Date();
    for (const a of daftar) {
      if (!ada.has(a.kode)) {
        await trx.akun.create({
          data: {
            code: a.kode,
            name: a.nama,
            type: jenisAkun(a.kode) as never,
            jurnalId: a.kode,
            syncedAt: sekarang,
          },
        });
        counts.akunBaru!++;
      } else {
        await trx.akun.update({
          where: { code: a.kode },
          data: { name: a.nama, syncedAt: sekarang },
        });
        if (ada.get(a.kode) !== a.nama) counts.akunDiperbarui!++;
      }
    }
  }
}
