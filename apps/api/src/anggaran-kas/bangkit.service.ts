/**
 * API-23 `POST /cash/:year/:month/generate` — membangkitkan baris anggaran kas bulanan dari
 * anggaran kas tahunan (US-43, RUL-14, FR-17, FR-18, FR-14h).
 *
 * - Hanya dokumen `draf` (ERR-03); dokumen dibuat bila belum ada (US-42).
 * - Baris turunan lama (bersumber anggaran/jurnal atau manual tahunan) diganti; baris manual
 *   yang ditambah pengguna pada dokumen ini dipertahankan.
 * - Nilai disalin; sesudahnya dokumen berdiri sendiri (ENT-21 "baris turunan tetap disimpan").
 *
 * Asumsi pemetaan minggu (dicatat di DOCS/issues): B1 menurut tanggal jatuh tempo piutang
 * (di luar bulan itu → minggu 1); B2 menurut aturan penagihan kategori invoice; B3 bunga bank
 * minggu 4; D1, D4 dan baris manual B3 pada minggu 2, 3, dan 2; D2/D3 menurut Aturan Waktu Kas.
 */
import { Injectable, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  NAMA_WAKTU_KAS,
  WAKTU_TAGIH_BAWAAN,
  sebutanAnggaranKas,
  type KodePeran,
  type WaktuKas,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { KasTahunanService } from '../kas-tahunan/kas-tahunan.service.js';
import { hitungBiayaKas } from '../kas-tahunan/waktu-kas.js';
import { muatMasukanBiaya } from '../kas-tahunan/biaya.js';
import type { BagianKas, BarisKas } from '../kas-tahunan/tipe.js';
import { galat } from '../galat.js';
import { AnggaranKasService, pastikanBulan } from './anggaran-kas.service.js';
import {
  bagiKeMinggu,
  layakDibangkitkan,
  mingguDariTanggal,
  type BarisBangkit,
} from './bangkit.js';

type D = Prisma.Decimal;

export interface AktorBangkit {
  id: string;
  peranAudit: KodePeran | null;
}

const ke = (n: string | number | D) => new Prisma.Decimal(n);
const kenaMinggu = (m: number): WaktuKas => `ini_w${m}` as WaktuKas;

@Injectable()
export class BangkitKasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaranTahunan: AnggaranTahunanService,
    private readonly kasTahunan: KasTahunanService,
    private readonly anggaranKas: AnggaranKasService,
  ) {}

  /** Menyusun baris turunan bulan `month` (RUL-14) tanpa menyimpannya. */
  async susun(year: number, month: number): Promise<BarisBangkit[]> {
    const { tahun, dok } = await this.anggaranTahunan.dokumen(year);
    const kas = await this.kasTahunan.baca(year, { peran: [], super: false });
    const hasil: BarisBangkit[] = [];
    const i = month - 1;
    const nilaiBulan = (b: BarisKas) => ke(b.bulan[i] ?? '0');

    const aturanTagih = new Map(
      (await this.prisma.aturanTagih.findMany({ where: { fiscalYearId: tahun.id } })).map((a) => [
        a.category,
        a.timing,
      ]),
    );
    const invoice = new Map(
      (await this.prisma.rencanaInvoice.findMany({ where: { annualBudgetId: dok.id } })).map(
        (x) => [x.id, x],
      ),
    );
    const piutang = new Map(
      (
        await this.prisma.piutangTerbuka.findMany({
          where: {
            id: {
              in: (kas.bagian.find((b) => b.kode === 'B1')?.baris ?? []).flatMap((x) =>
                x.refId ? [x.refId] : [],
              ),
            },
          },
        })
      ).map((p) => [p.id, p]),
    );

    const bagian = (kode: string): BagianKas | undefined => kas.bagian.find((b) => b.kode === kode);
    const semuaBaris = (kode: string): BarisKas[] => {
      const b = bagian(kode);
      return b ? [...b.kelompok.flatMap((g) => g.baris), ...b.baris] : [];
    };

    // B1 — piutang awal tahun menurut tanggal jatuh tempo.
    for (const b of semuaBaris('B1')) {
      const v = nilaiBulan(b);
      const p = b.refId ? piutang.get(b.refId) : undefined;
      const jt = p?.dueDate;
      const sebulan = jt && jt.getUTCFullYear() === year && jt.getUTCMonth() === i;
      const minggu = sebulan ? mingguDariTanggal(jt.getUTCDate()) : 1;
      hasil.push({
        jenis: 'penerimaan',
        sumber: 'jurnal',
        label: b.label,
        keterangan: 'Invoice terbuka (Jurnal)',
        cashRuleId: null,
        invoiceRef: p?.invoiceNumber ?? null,
        total: v,
        minggu: bagiKeMinggu(v, kenaMinggu(minggu)),
      });
    }

    // B2 — rencana invoice menurut aturan penagihan kategorinya (FR-18).
    for (const b of semuaBaris('B2')) {
      const v = nilaiBulan(b);
      const inv = b.refId ? invoice.get(b.refId) : undefined;
      const waktu =
        (inv && aturanTagih.get(inv.category)) ??
        (inv ? WAKTU_TAGIH_BAWAAN[inv.category] : 'ini_w2');
      hasil.push({
        jenis: 'penerimaan',
        sumber: 'anggaran',
        label: `Rencana invoice — ${b.label}`,
        keterangan: `Anggaran tahunan · ${NAMA_WAKTU_KAS[waktu]}`,
        cashRuleId: null,
        invoiceRef: inv?.number ?? null,
        total: v,
        minggu: bagiKeMinggu(v, waktu === 'nonkas' ? 'ini_w2' : waktu),
      });
    }

    // B3 — bunga bank (hasil hitung) dan baris manual kas tahunan.
    for (const b of semuaBaris('B3')) {
      const v = nilaiBulan(b);
      const manual = b.sumber === 'manual';
      hasil.push({
        jenis: 'penerimaan',
        sumber: manual ? 'manual' : 'anggaran',
        label: b.label,
        keterangan: manual ? `Manual — ${b.label}` : 'Anggaran tahunan · minggu 4',
        cashRuleId: null,
        invoiceRef: null,
        total: v,
        minggu: bagiKeMinggu(v, manual ? 'ini_w2' : 'ini_w4'),
      });
    }

    // D1 — hutang & kewajiban awal tahun; D4 — pajak & setoran lain.
    for (const [kode, minggu] of [
      ['D1', 2],
      ['D4', 3],
    ] as const) {
      for (const b of semuaBaris(kode)) {
        const v = nilaiBulan(b);
        hasil.push({
          jenis: 'pengeluaran',
          sumber: kode === 'D1' ? 'jurnal' : 'manual',
          label: b.label,
          keterangan: kode === 'D1' ? 'Hutang & kewajiban terbuka (Jurnal)' : `Manual — ${b.label}`,
          cashRuleId: null,
          invoiceRef: null,
          total: v,
          minggu: bagiKeMinggu(v, kenaMinggu(minggu)),
        });
      }
    }

    // D2 dan D3 — biaya menurut Aturan Waktu Kas (RUL-05) dan CAPEX.
    const masukan = await muatMasukanBiaya(this.prisma, year, dok.id);
    const biaya = hitungBiayaKas(masukan);
    for (const x of biaya.d2) {
      const v = x.bulan[i] ?? ke(0);
      hasil.push({
        jenis: 'pengeluaran',
        sumber: 'anggaran',
        label: x.aturan.label.replace(/ \(.*\)$/, ''),
        keterangan: `Anggaran tahunan · ${NAMA_WAKTU_KAS[x.aturan.timing]}`,
        cashRuleId: x.aturan.id,
        invoiceRef: null,
        total: v,
        minggu: bagiKeMinggu(v, x.aturan.timing),
      });
    }
    const capex = masukan.aturan.find((r) => r.isCapex);
    const vCapex = biaya.d3[i] ?? ke(0);
    const waktuCapex: WaktuKas = capex?.timing ?? 'ini_w2';
    hasil.push({
      jenis: 'pengeluaran',
      sumber: 'anggaran',
      label: 'CAPEX — perolehan aset',
      keterangan: `Anggaran tahunan · ${NAMA_WAKTU_KAS[waktuCapex]}`,
      cashRuleId: capex?.id ?? null,
      invoiceRef: null,
      total: vCapex,
      minggu: bagiKeMinggu(vCapex, waktuCapex),
    });

    return hasil.filter(layakDibangkitkan);
  }

  /** API-23 — membangkitkan (atau membangkitkan ulang) baris turunan dokumen draf. */
  async bangkitkan(year: number, month: number, aktor: AktorBangkit): Promise<void> {
    pastikanBulan(month);
    const ada = await this.prisma.anggaranKasBulanan.findFirst({
      where: { month, tahun: { year } },
    });
    if (!ada) await this.anggaranKas.buat(year, month, aktor);
    const dok = await this.anggaranKas.dokumen(year, month);
    const sebutan = sebutanAnggaranKas(year, month);
    if (dok.status !== 'draf') {
      throw new ConflictException(
        galat(
          'ERR-03',
          `${sebutan} berstatus ${dok.status}; baris hanya dapat dibangkitkan pada dokumen draf.`,
        ),
      );
    }
    const baris = await this.susun(year, month);
    const tahun = await this.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year } });

    await this.prisma.$transaction(async (tx) => {
      const sah = await tx.anggaranKasBulanan.updateMany({
        where: { id: dok.id, status: 'draf' },
        data: { updatedBy: aktor.id },
      });
      if (sah.count === 0) {
        throw new ConflictException(
          galat('ERR-03', `${sebutan} baru saja berubah status; muat ulang dokumennya.`),
        );
      }
      // Baris turunan (punya nilai pembanding) diganti; baris manual buatan pengguna tetap.
      const hapus = await tx.barisKasBulanan.deleteMany({
        where: { dokumenId: dok.id, derivedTotal: { not: null } },
      });
      let urut = 0;
      for (const b of baris) {
        const buat = await tx.barisKasBulanan.create({
          data: {
            dokumenId: dok.id,
            kind: b.jenis,
            source: b.sumber,
            label: b.label,
            basisNote: b.keterangan,
            cashRuleId: b.cashRuleId,
            invoiceRef: b.invoiceRef,
            derivedTotal: b.total,
            isOutOfBudget: false,
            sort: urut++,
            createdBy: aktor.id,
            updatedBy: aktor.id,
          },
        });
        await tx.nilaiKasBulanan.createMany({
          data: b.minggu.map((amount, w) => ({
            barisId: buat.id,
            week: w + 1,
            amount,
            updatedBy: aktor.id,
          })),
        });
      }
      await this.anggaranKas.segarkanSaldoAwal(tx, tahun, month);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.bangkitkan',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Membangkitkan baris ${sebutan} dari kas tahunan: ${baris.length} baris`,
          before: { barisTurunanDihapus: hapus.count },
          after: { baris: baris.length },
        },
        tx,
      );
    });
  }
}
