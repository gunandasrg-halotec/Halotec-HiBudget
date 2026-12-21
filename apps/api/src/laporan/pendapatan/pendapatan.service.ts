/**
 * US-58 / API-29 — laporan Pendapatan: Invoice vs Kas (FR-39, FR-55, BR-17, BR-30, K-35).
 *
 * `baca` dipakai layar dan ekspor (US-60). Realisasi tunduk pada gerbang RUL-25: invoice
 * mengikuti gerbang akrual dan ada-tidaknya data bulan itu, kas mengikuti gerbang kas bulan
 * (dokumen kas Disetujui/Ditutup). Bulan di luar itu bernilai `null` ("—").
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  KATEGORI_PENDAPATAN,
  hitungMargin,
  jumlahkanMarginRealisasi,
  type MarginProyek,
  type MarginRealisasi,
  hitungSerapan,
  type GerbangRealisasi,
  type KategoriPendapatan,
  type WarnaSerapan,
} from '@hibudget/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { galat } from '../../galat.js';
import { DataLaporanService, nolBulanLaporan } from '../data-laporan.service.js';
import { BELUM_ADA_TRANSAKSI, muatMarginRealisasi } from '../../realisasi/aktual-proyek.js';
import { muatPencapaian, type Pencapaian } from '../../proyek/pencapaian.js';
import {
  blokKategori,
  bulanPpnBelumTerisi,
  deretNilai,
  invoiceTerhadapProyek,
  jumlahDeret,
  jumlahRentang,
  rasio,
  type BlokKategori,
  type DeretNilai,
  type KunciKategori,
} from './hitung.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export interface BarisProyekPendapatan {
  id: string;
  kode: string;
  nama: string;
  kategori: KategoriPendapatan | null;
  /** Invoice terbit termasuk PPN (tahun ini). */
  invoice: string | null;
  kas: string | null;
  /** US-88 C — nilai proyek setahun (ENT-09, tanpa PPN). */
  nilaiProyek: string;
  /** Invoice tanpa PPN. */
  invoiceTanpaPpn: string | null;
  /**
   * Proyek tertaut ke produk Jurnal dan berkategori Carry Over/Berkontrak (keputusan 15); bila
   * `false`, layar menampilkan "belum tertaut ke Jurnal".
   */
  tertaut: boolean;
  /** Invoice tanpa PPN ÷ nilai proyek; `null` bila tidak tertaut, nilai nol, atau realisasi kosong. */
  rasioInvoice: number | null;
  /** US-99 — HPP rencana proyek (HPP proyek, ENT-09a) dan margin rencana (RUL-36). */
  hppRencana: string;
  marginRencana: MarginProyek;
  /** US-99 — HPP realisasi dan margin realisasi dari transaksi bertag (RUL-38). */
  realisasi: MarginRealisasi;
}

/** US-99 — margin rencana dan realisasi per kategori. */
export interface RingkasanMarginKategori {
  kategori: KategoriPendapatan;
  nilaiProyek: string;
  hppRencana: string;
  marginRencana: MarginProyek;
  realisasi: MarginRealisasi;
}

/** US-88 C — ringkasan invoice terhadap nilai proyek per kategori (Carry Over dan Berkontrak). */
export interface RingkasanInvoiceProyek {
  kategori: KategoriPendapatan;
  nilaiProyek: string;
  invoiceTanpaPpn: string | null;
  rasio: number | null;
  /** Jumlah proyek kategori itu yang belum tertaut ke Jurnal. */
  belumTertaut: number;
}

export interface LaporanPendapatan {
  tahun: number;
  dari: number;
  sampai: number;
  dokumen: { id: string; version: number; status: string };
  gerbang: GerbangRealisasi;
  /** Indeks 0 = Januari. */
  tersedia: { invoice: boolean[]; kas: boolean[] };
  /** Pemberitahuan gerbang/ketersediaan untuk layar; kosong bila semua terbuka. */
  catatan: string[];
  /** US-88 B — Target Penjualan tahunan (tanpa PPN); `null` = belum diisi. */
  target: string | null;
  /** US-88 B — serapan tahunan: penjualan tanpa PPN year-to-date (sampai bulan akhir rentang) ÷ target. */
  serapan: {
    penjualanTanpaPpnYtd: string | null;
    rasio: number | null;
    warna: WarnaSerapan | null;
    peringatan: boolean;
  };
  /** US-88 A — pencapaian nilai proyek bertingkat terhadap target. */
  pencapaian: Pencapaian;
  /** US-88 C — invoice terhadap nilai proyek per kategori (Carry Over dan Berkontrak). */
  invoiceTerhadapProyek: RingkasanInvoiceProyek[];
  kategori: BlokKategori[];
  /** Invoice dan kas yang belum dapat dikaitkan ke kategori (proyek belum terpetakan). */
  takTerpetakan: { invoice: DeretNilai; kas: DeretNilai; jumlahInvoice: number };
  total: {
    anggaran: DeretNilai;
    /** Penjualan menurut invoice, termasuk PPN (K-53). */
    invoice: DeretNilai;
    /** Porsi PPN dalam penjualan invoice. */
    pajak: DeretNilai;
    /** Penjualan tanpa PPN: dasar serapan (K-54). */
    tanpaPpn: DeretNilai;
    /** Bulan (1–12) pada rentang yang punya invoice tetapi tanpa nilai PPN. */
    bulanPpnBelumTerisi: number[];
    /** Seluruh penerimaan kas. */
    kas: DeretNilai;
    kasTahunIni: DeretNilai;
    kasTahunLalu: DeretNilai;
    /** RUL-21: piutang awal (potret ar_open ≤ 1 Jan) + invoice − kas kumulatif; `piutangAwal` null bila tak ada potret. */
    piutang: DeretNilai;
    piutangAwal: string | null;
  };
  omzet: {
    tahunLalu: DeretNilai;
    tahunIni: DeretNilai;
    total: DeretNilai;
    /** Pendapatan diakui = invoice terbit tahun ini (pembanding, tidak dijumlah dengan omzet). */
    pendapatanDiakui: DeretNilai;
    /** Pembayaran tahun ini ÷ invoice tahun ini. */
    rasioKasTerhadapInvoice: number | null;
    /** Σ pembayaran yang tahun invoicenya tidak dapat ditentukan (sudah termasuk tahun ini). */
    takDikenal: string | null;
  };
  proyek: {
    /** Sebab tabel kosong; `null` bila ada isi. */
    kosongSebab: string | null;
    baris: BarisProyekPendapatan[];
    /** US-99 — ringkasan margin per kategori. */
    margin: RingkasanMarginKategori[];
    invoiceTakTerpetakan: string | null;
    jumlahInvoiceTakTerpetakan: number;
  };
}

const nol12 = nolBulanLaporan;

@Injectable()
export class PendapatanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly data: DataLaporanService,
  ) {}

  static periode(dari?: number, sampai?: number): { dari: number; sampai: number } {
    const a = dari ?? 1;
    const b = sampai ?? 12;
    const sah = (n: number) => Number.isInteger(n) && n >= 1 && n <= 12;
    if (!sah(a) || !sah(b) || a > b) {
      throw new BadRequestException(
        galat('ERR-01', 'Rentang bulan tidak sah (1–12, dari ≤ sampai).'),
      );
    }
    return { dari: a, sampai: b };
  }

  async baca(year: number, dariBulan?: number, sampaiBulan?: number): Promise<LaporanPendapatan> {
    const { dari, sampai } = PendapatanService.periode(dariBulan, sampaiBulan);
    const dasar = await this.data.muat(year);
    const { gerbang, dokumen } = dasar;
    const awal = new Date(Date.UTC(year, 0, 1));
    const akhir = new Date(Date.UTC(year + 1, 0, 1));
    const tahun = await this.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year } });

    const tersedia = {
      invoice: dasar.bulanTerealisasi.slice(),
      kas: gerbang.bulan.map((b) => b.kas.terbuka),
    };
    // Invoice juga tersedia bila gerbang akrual terbuka dan ada invoice di bulan itu.
    const [anggaranBaris, invoice, bayar, proyekTahun, ar] = await Promise.all([
      this.prisma.barisAnggaranTahunan.findMany({
        where: { annualBudgetId: dokumen.id, akun: { type: 'revenue' }, category: { not: null } },
        select: { category: true, month: true, amount: true },
      }),
      gerbang.akrual.terbuka
        ? this.prisma.realisasiInvoice.findMany({
            where: { issueDate: { gte: awal, lt: akhir } },
            select: {
              number: true,
              issueDate: true,
              amount: true,
              taxAmount: true,
              projectId: true,
            },
          })
        : Promise.resolve([]),
      this.prisma.realisasiPenerimaan.findMany({
        where: { paidDate: { gte: awal, lt: akhir } },
        select: { paidDate: true, invoiceNumber: true, amount: true },
      }),
      this.prisma.proyekTahun.findMany({
        where: { fiscalYearId: tahun.id },
        select: {
          projectId: true,
          category: true,
          proyek: { select: { code: true, name: true, jurnalProductName: true } },
          anggaran: { select: { amount: true } },
          biaya: { select: { amount: true } },
        },
      }),
      this.prisma.piutangTerbuka.findMany({
        where: { snapshotDate: { lte: awal } },
        orderBy: { snapshotDate: 'desc' },
        select: { snapshotDate: true, outstanding: true },
      }),
    ]);

    for (const i of invoice) tersedia.invoice[i.issueDate.getUTCMonth()] = true;

    const kategoriProyek = new Map(proyekTahun.map((p) => [p.projectId, p.category]));
    const kunciInvoice = (projectId: string | null): KunciKategori =>
      (projectId ? kategoriProyek.get(projectId) : undefined) ?? 'tak_terpetakan';

    // Peta nomor invoice terbit tahun ini → proyek (kas atas invoice tahun ini mengikutinya).
    const proyekInvoice = new Map(invoice.map((i) => [i.number, i.projectId]));

    const masuk = new Map<KunciKategori, { anggaran: D[]; invoice: D[]; pajak: D[]; kas: D[] }>();
    const ambil = (k: KunciKategori) => {
      let m = masuk.get(k);
      if (!m)
        masuk.set(k, (m = { anggaran: nol12(), invoice: nol12(), pajak: nol12(), kas: nol12() }));
      return m;
    };
    for (const k of [...KATEGORI_PENDAPATAN, 'tak_terpetakan' as const]) ambil(k);
    for (const b of anggaranBaris) {
      const m = ambil(b.category as KategoriPendapatan);
      m.anggaran[b.month - 1] = m.anggaran[b.month - 1]!.add(b.amount);
    }
    const perProyek = new Map<string, { invoice: D; pajak: D; kas: D }>();
    let takInvoice = NOL;
    let jumlahTak = 0;
    for (const i of invoice) {
      const k = kunciInvoice(i.projectId);
      const m = ambil(k);
      const b = i.issueDate.getUTCMonth();
      m.invoice[b] = m.invoice[b]!.add(i.amount);
      m.pajak[b] = m.pajak[b]!.add(i.taxAmount);
      if (i.projectId) {
        const p = perProyek.get(i.projectId) ?? { invoice: NOL, pajak: NOL, kas: NOL };
        p.invoice = p.invoice.add(i.amount);
        p.pajak = p.pajak.add(i.taxAmount);
        perProyek.set(i.projectId, p);
      }
      if (k === 'tak_terpetakan') {
        takInvoice = takInvoice.add(i.amount);
        jumlahTak++;
      }
    }
    const kasMasuk = (k: KunciKategori, b: number, jml: D) => {
      const m = ambil(k);
      m.kas[b] = m.kas[b]!.add(jml);
    };
    for (const p of bayar) {
      const b = p.paidDate.getUTCMonth();
      if (!tersedia.kas[b]) continue;
      if (!proyekInvoice.has(p.invoiceNumber)) continue; // tahun lalu / tak dikenal → hanya omzet
      const pid = proyekInvoice.get(p.invoiceNumber) ?? null;
      kasMasuk(kunciInvoice(pid), b, p.amount);
      if (pid) {
        const pr = perProyek.get(pid) ?? { invoice: NOL, pajak: NOL, kas: NOL };
        pr.kas = pr.kas.add(p.amount);
        perProyek.set(pid, pr);
      }
    }

    const kategori = [...KATEGORI_PENDAPATAN, 'tak_terpetakan' as const]
      .filter((k) => k !== 'tak_terpetakan')
      .map((k) => blokKategori(k, masuk.get(k)!, tersedia, dari, sampai));
    const tak = blokKategori(
      'tak_terpetakan',
      masuk.get('tak_terpetakan')!,
      tersedia,
      dari,
      sampai,
    );

    const omzet = await this.data.omzet(year, gerbang);
    const kasAda = tersedia.kas;
    const tahunIni = omzet?.tahunIni ?? nol12();
    const tahunLalu = omzet?.tahunLalu ?? nol12();
    const kasTotal = jumlahDeret([tahunIni, tahunLalu]);
    const invoiceTotal = jumlahDeret([...masuk.values()].map((m) => m.invoice));
    const pajakTotal = jumlahDeret([...masuk.values()].map((m) => m.pajak));
    const anggaranTotal = jumlahDeret([...masuk.values()].map((m) => m.anggaran));
    const awalPiutang = ar.length
      ? ar
          .filter((r) => r.snapshotDate.getTime() === ar[0]!.snapshotDate.getTime())
          .reduce((s, r) => s.add(r.outstanding), NOL)
      : null;
    const piutang: D[] = [];
    let p = awalPiutang ?? NOL;
    for (let i = 0; i < 12; i++) {
      p = p.add(invoiceTotal[i]!).sub(kasTotal[i]!);
      piutang.push(p);
    }
    const adaPiutang = tersedia.invoice.map((v, i) => v && kasAda[i]!);
    const dPiutang = deretNilai(piutang, adaPiutang, dari, sampai);
    const akhirP = Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i)
      .filter((b) => adaPiutang[b - 1])
      .at(-1);
    dPiutang.total = akhirP ? piutang[akhirP - 1]!.toFixed(2) : null;

    const dKas = deretNilai(kasTotal, kasAda, dari, sampai);
    const dIni = deretNilai(tahunIni, kasAda, dari, sampai);
    const dInvoice = deretNilai(invoiceTotal, tersedia.invoice, dari, sampai);
    const tanpaPpnTotal = invoiceTotal.map((v, i) => v.sub(pajakTotal[i]!));
    const dPajak = deretNilai(pajakTotal, tersedia.invoice, dari, sampai);
    const dTanpaPpn = deretNilai(tanpaPpnTotal, tersedia.invoice, dari, sampai);
    const bagi = (a: string | null, b: string | null) =>
      a === null || b === null || Number(b) === 0 ? null : Number(a) / Number(b);

    const takDikenal = omzet ? jumlahRentang(omzet.takDikenal, dari, sampai) : null;

    const aktualProyek = await muatMarginRealisasi(this.prisma, tahun.year);
    const baris: BarisProyekPendapatan[] = proyekTahun
      .map((pt) => {
        const v = perProyek.get(pt.projectId);
        const nilaiProyek = pt.anggaran.reduce((s, a) => s.add(a.amount), NOL);
        const tanpaPpn = gerbang.akrual.terbuka ? (v ? v.invoice.sub(v.pajak) : NOL) : null;
        const terhadap = invoiceTerhadapProyek({
          kategori: pt.category,
          jurnalProductName: pt.proyek.jurnalProductName,
          nilaiProyek,
          invoiceTanpaPpn: tanpaPpn,
        });
        const hppRencana = pt.biaya.reduce((t, c) => t.add(c.amount), NOL);
        return {
          id: pt.projectId,
          hppRencana: hppRencana.toFixed(2),
          marginRencana: hitungMargin(nilaiProyek.toFixed(2), hppRencana.toFixed(2)),
          realisasi: aktualProyek.get(pt.projectId) ?? BELUM_ADA_TRANSAKSI,
          kode: pt.proyek.code,
          nama: pt.proyek.name,
          kategori: pt.category,
          invoice: gerbang.akrual.terbuka && v ? v.invoice.toFixed(2) : null,
          kas: gerbang.akrual.terbuka && v ? v.kas.toFixed(2) : null,
          nilaiProyek: nilaiProyek.toFixed(2),
          invoiceTanpaPpn: tanpaPpn?.toFixed(2) ?? null,
          tertaut: terhadap.tertaut,
          rasioInvoice: terhadap.rasio,
        };
      })
      .sort((a, b) => a.kode.localeCompare(b.kode));
    let kosongSebab: string | null = null;
    if (!gerbang.akrual.terbuka) kosongSebab = gerbang.akrual.sebab;
    else if (invoice.length === 0)
      kosongSebab = 'Belum ada invoice yang ditarik dari Jurnal untuk tahun ini.';
    else if (invoice.every((i) => !i.projectId)) {
      kosongSebab =
        'Invoice dari Jurnal belum terpetakan ke proyek (ekspor tanpa kolom produk atau produk belum dipetakan). Petakan produk pada layar Sinkronisasi Jurnal; invoice tetap tersimpan dan terhitung pada total.';
    }

    // US-99 — margin rencana dan realisasi per kategori (semua kategori).
    const marginKategori: RingkasanMarginKategori[] = KATEGORI_PENDAPATAN.map((k) => {
      const milik = baris.filter((b) => b.kategori === k);
      const nilai = milik.reduce((t, b) => t.add(b.nilaiProyek), NOL);
      const hpp = milik.reduce((t, b) => t.add(b.hppRencana), NOL);
      return {
        kategori: k,
        nilaiProyek: nilai.toFixed(2),
        hppRencana: hpp.toFixed(2),
        marginRencana: hitungMargin(nilai.toFixed(2), hpp.toFixed(2)),
        realisasi: jumlahkanMarginRealisasi(milik.map((b) => b.realisasi)),
      };
    });

    // US-88 C — ringkasan per kategori (Carry Over dan Berkontrak).
    const invoiceProyek: RingkasanInvoiceProyek[] = (['carry_over', 'contracted'] as const).map(
      (kategoriProyekRingkas) => {
        const milik = baris.filter((b) => b.kategori === kategoriProyekRingkas);
        const tertaut = milik.filter((b) => b.tertaut);
        const nilai = tertaut.reduce((s, b) => s.add(b.nilaiProyek), NOL);
        const inv = gerbang.akrual.terbuka
          ? tertaut.reduce((s, b) => s.add(b.invoiceTanpaPpn ?? '0'), NOL)
          : null;
        return {
          kategori: kategoriProyekRingkas,
          nilaiProyek: nilai.toFixed(2),
          invoiceTanpaPpn: inv?.toFixed(2) ?? null,
          rasio: rasio(inv, nilai),
          belumTertaut: milik.length - tertaut.length,
        };
      },
    );

    // US-88 B — serapan tahunan: penjualan tanpa PPN year-to-date ÷ target tahunan.
    const targetPenjualan = dasar.target;
    const bulanYtd = Array.from({ length: sampai }, (_, i) => i + 1).filter(
      (b) => tersedia.invoice[b - 1],
    );
    const ytd = bulanYtd.length
      ? bulanYtd.reduce((s, b) => s.add(tanpaPpnTotal[b - 1]!), NOL)
      : null;
    const hasilSerapan = hitungSerapan(
      ytd?.toNumber() ?? null,
      targetPenjualan?.toNumber() ?? null,
    );
    const pencapaian = await muatPencapaian(this.prisma, tahun.id, targetPenjualan);

    const catatan: string[] = [];
    if (!gerbang.akrual.terbuka && gerbang.akrual.sebab) catatan.push(gerbang.akrual.sebab);
    else {
      const sebabKas = gerbang.bulan
        .filter((b) => b.bulan >= dari && b.bulan <= sampai && !b.kas.terbuka)
        .map((b) => b.kas.sebab)
        .filter((s): s is string => !!s);
      if (sebabKas.length)
        catatan.push(
          `Realisasi kas belum tersedia untuk ${sebabKas.length} bulan pada rentang ini. ${sebabKas[0]}`,
        );
    }

    return {
      tahun: year,
      dari,
      sampai,
      dokumen,
      gerbang,
      tersedia,
      catatan,
      target: targetPenjualan?.toFixed(2) ?? null,
      serapan: {
        penjualanTanpaPpnYtd: ytd?.toFixed(2) ?? null,
        rasio: hasilSerapan.rasio,
        warna: hasilSerapan.warna,
        peringatan: hasilSerapan.peringatan,
      },
      pencapaian,
      invoiceTerhadapProyek: invoiceProyek,
      kategori,
      takTerpetakan: { invoice: tak.invoice, kas: tak.kas, jumlahInvoice: jumlahTak },
      total: {
        anggaran: deretNilai(
          anggaranTotal,
          Array.from({ length: 12 }, () => true),
          dari,
          sampai,
        ),
        invoice: dInvoice,
        pajak: dPajak,
        tanpaPpn: dTanpaPpn,
        bulanPpnBelumTerisi: bulanPpnBelumTerisi(invoiceTotal, pajakTotal).filter(
          (b) => b >= dari && b <= sampai && tersedia.invoice[b - 1],
        ),
        kas: dKas,
        kasTahunIni: dIni,
        kasTahunLalu: deretNilai(tahunLalu, kasAda, dari, sampai),
        piutang: dPiutang,
        piutangAwal: awalPiutang ? awalPiutang.toFixed(2) : null,
      },
      omzet: {
        tahunLalu: deretNilai(tahunLalu, kasAda, dari, sampai),
        tahunIni: dIni,
        total: dKas,
        pendapatanDiakui: dInvoice,
        rasioKasTerhadapInvoice: bagi(dIni.total, dInvoice.total),
        takDikenal: takDikenal ? takDikenal.toFixed(2) : null,
      },
      proyek: {
        kosongSebab,
        baris,
        margin: marginKategori,
        invoiceTakTerpetakan: gerbang.akrual.terbuka ? takInvoice.toFixed(2) : null,
        jumlahInvoiceTakTerpetakan: jumlahTak,
      },
    };
  }
}
