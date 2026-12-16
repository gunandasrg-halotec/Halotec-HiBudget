/**
 * US-48 — sinkronisasi Jurnal (SRS-I03, SRS-I04, SRS-I05, FR-36, FR-37; API-32, API-33).
 *
 * Satu `sync_run` per sinkronisasi. Kegagalan sumber (MCP mati, galat di tengah jalan)
 * ditandai `gagal` tanpa menyentuh data lama dan tanpa melempar ke pemanggil, sehingga
 * aplikasi tetap berjalan dan layar menampilkan keadaannya (FR-37, ERR-05).
 */
import { ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma, type PemicuSinkronisasi, type SumberData } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import {
  JURNAL_GATEWAY,
  JurnalTidakTersedia,
  type JurnalGateway,
} from '../jurnal/gateway/antarmuka.js';
import { JurnalMcpGalat } from '../jurnal/gateway/galat-mcp.js';
import { SalinanRealisasiService } from '../realisasi/salinan.service.js';
import { PenjadwalSinkron } from './penjadwal.js';

/** Sinkron yang "berjalan" lebih lama dari ini dianggap macet (proses mati di tengah jalan). */
const BATAS_MACET_MS = 15 * 60_000;

export interface AktorSinkron {
  id: string;
  peranAudit: string | null;
}

export interface RunSinkron {
  id: string;
  pemicu: PemicuSinkronisasi;
  mulai: string;
  selesai: string | null;
  status: 'berjalan' | 'selesai' | 'gagal';
  periodeDari: string | null;
  periodeSampai: string | null;
  counts: Record<string, unknown> | null;
  galat: string | null;
  oleh: string | null;
}

export interface BarisDataSinkron {
  kode: string;
  nama: string;
  dipakaiUntuk: string;
  jumlah: number;
  satuan: string;
}

/** FR-36b — sumber data realisasi yang sedang dipakai, untuk penanda pada layar realisasi. */
export interface SumberAktif {
  sumber: 'mcp' | 'csv' | 'tidak_ada';
  mcpTersedia: boolean;
  diperbarui: string | null;
  periodeDari: string | null;
  periodeSampai: string | null;
  /** Nama berkas impor terakhir bila `sumber = csv`. */
  berkas: string | null;
  oleh: string | null;
}

export interface StatusSinkron {
  /** Sumber data realisasi aktif; `tidak_ada` bila MCP tidak tersedia dan belum pernah ada data. */
  sumber: 'mcp' | 'csv' | 'tidak_ada';
  gateway: 'mcp' | 'tiruan';
  tersedia: boolean;
  /** Penjelasan saat tidak tersedia (FR-37, ERR-05). */
  pesanTakTersedia: string | null;
  jadwal: string;
  sedangBerjalan: boolean;
  terakhirBerhasil: string | null;
  periodeDari: string | null;
  periodeSampai: string | null;
  data: BarisDataSinkron[];
  riwayat: RunSinkron[];
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);
const tgl = (d: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null);

@Injectable()
export class SinkronisasiService {
  private readonly log = new Logger(SinkronisasiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly salinan: SalinanRealisasiService,
    private readonly penjadwal: PenjadwalSinkron,
    @Inject(JURNAL_GATEWAY) private readonly gateway: JurnalGateway,
  ) {}

  /** Membuat baris `sync_run` berstatus berjalan; menolak bila masih ada yang berjalan (409). */
  async mulai(
    pemicu: PemicuSinkronisasi,
    penggunaId: string | null,
    sumber: SumberData = 'mcp',
  ): Promise<string> {
    const batas = new Date(Date.now() - BATAS_MACET_MS);
    await this.prisma.sinkronisasiRun.updateMany({
      where: { status: 'berjalan', startedAt: { lt: batas } },
      data: {
        status: 'gagal',
        finishedAt: new Date(),
        error: 'Sinkronisasi terhenti sebelum selesai (proses berhenti di tengah jalan).',
      },
    });
    const berjalan = await this.prisma.sinkronisasiRun.findFirst({
      where: { status: 'berjalan' },
      select: { id: true },
    });
    if (berjalan) {
      throw new ConflictException(
        galat('ERR-03', 'Sinkronisasi sedang berjalan; tunggu sampai selesai.'),
      );
    }
    const run = await this.prisma.sinkronisasiRun.create({
      data: { source: sumber, trigger: pemicu, triggeredBy: penggunaId },
      select: { id: true },
    });
    return run.id;
  }

  /** API-33 — pemicu manual: mencatat audit, lalu memakai antrean pg-boss bila aktif. */
  async picu(aktor: AktorSinkron): Promise<RunSinkron> {
    const runId = await this.mulai('manual', aktor.id);
    await this.audit.catat({
      actorUserId: aktor.id,
      actorRole: aktor.peranAudit,
      action: 'sinkron.dipicu',
      entity: 'sync_run',
      entityId: runId,
      summary: 'Sinkronisasi Jurnal dipicu manual',
    });
    if (this.penjadwal.aktif) {
      await this.penjadwal.kirim(runId);
    } else {
      await this.jalankan(runId);
    }
    return this.bacaRun(runId);
  }

  /** Pekerjaan harian 06:00 WIB (SRS-I03). Dilewati bila sinkron lain sedang berjalan. */
  async terjadwal(): Promise<void> {
    let runId: string;
    try {
      runId = await this.mulai('terjadwal', null);
    } catch (e) {
      if (e instanceof ConflictException) {
        this.log.warn('Sinkron terjadwal dilewati: masih ada sinkronisasi yang berjalan.');
        return;
      }
      throw e;
    }
    await this.jalankan(runId);
  }

  /**
   * Menjalankan satu run. Tidak pernah melempar: kegagalan dicatat pada `sync_run` (SRS-I05).
   * `hariIni` hanya untuk uji.
   */
  async jalankan(runId: string, hariIni: Date = new Date()): Promise<void> {
    const run = await this.prisma.sinkronisasiRun.findUnique({ where: { id: runId } });
    if (!run || run.status !== 'berjalan') return; // pekerjaan ganda atau sudah selesai
    try {
      const hasil = await this.salinan.tarik(runId, this.gateway, hariIni);
      const counts = {
        ...hasil.counts,
        tahunDiproses: hasil.tahunDiproses,
        tahunDilewati: hasil.tahunDilewati,
      };
      await this.prisma.sinkronisasiRun.update({
        where: { id: runId },
        data: {
          status: 'selesai',
          finishedAt: new Date(),
          periodFrom: hasil.periodeDari,
          periodTo: hasil.periodeSampai,
          counts: counts as Prisma.InputJsonValue,
          note: hasil.tahunDiproses.length
            ? null
            : 'Tidak ada tahun anggaran berstatus Berlaku/Ditutup yang realisasinya dapat ditarik.',
        },
      });
      await this.audit.catat({
        actorUserId: run.triggeredBy,
        actorRole: run.triggeredBy ? null : 'sistem',
        action: 'sinkron.selesai',
        entity: 'sync_run',
        entityId: runId,
        summary: `Sinkronisasi Jurnal selesai (${run.trigger})`,
        after: counts as Prisma.InputJsonValue,
      });
    } catch (e) {
      const pesan =
        e instanceof JurnalTidakTersedia
          ? e.message
          : `Sinkronisasi gagal: ${e instanceof Error ? e.message : String(e)}`;
      this.log.error(this.rincianLog(e, pesan));
      await this.prisma.sinkronisasiRun.update({
        where: { id: runId },
        data: { status: 'gagal', finishedAt: new Date(), error: pesan },
      });
      await this.audit.catat({
        actorUserId: run.triggeredBy,
        actorRole: run.triggeredBy ? null : 'sistem',
        action: 'sinkron.gagal',
        entity: 'sync_run',
        entityId: runId,
        summary: `Sinkronisasi Jurnal gagal: ${pesan}`,
      });
    }
  }

  /** Log server memuat sebab teknis (token salah, tidak terjangkau, …); layar hanya pesan pengguna. */
  private rincianLog(e: unknown, pesan: string): string {
    return e instanceof JurnalMcpGalat ? `[${e.sebab}] ${e.detail}` : pesan;
  }

  private sebabTerakhirDicatat: string | null = null;

  /** Mencatat ke log hanya saat keadaan ketersediaan berubah, agar polling layar tidak membanjiri log. */
  private catatKetersediaan(e: unknown | null): void {
    const sebab = e === null ? null : e instanceof JurnalMcpGalat ? e.sebab : 'tidak_tersedia';
    if (sebab === this.sebabTerakhirDicatat) return;
    this.sebabTerakhirDicatat = sebab;
    if (e === null) this.log.log('MCP Jurnal tersedia.');
    else
      this.log.warn(
        `MCP Jurnal tidak tersedia ${this.rincianLog(e, e instanceof Error ? e.message : String(e))}`,
      );
  }

  private async bacaRun(id: string): Promise<RunSinkron> {
    const r = await this.prisma.sinkronisasiRun.findUniqueOrThrow({ where: { id } });
    return (await this.petakan([r]))[0]!;
  }

  private async petakan(baris: Prisma.SinkronisasiRunGetPayload<object>[]): Promise<RunSinkron[]> {
    const ids = [...new Set(baris.map((r) => r.triggeredBy).filter((x): x is string => !!x))];
    const nama = new Map(
      (
        await this.prisma.pengguna.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        })
      ).map((p) => [p.id, p.name]),
    );
    return baris.map((r) => ({
      id: r.id,
      pemicu: r.trigger,
      mulai: r.startedAt.toISOString(),
      selesai: iso(r.finishedAt),
      status: r.status,
      periodeDari: tgl(r.periodFrom),
      periodeSampai: tgl(r.periodTo),
      counts: (r.counts as Record<string, unknown> | null) ?? null,
      galat: r.error,
      oleh: r.triggeredBy ? (nama.get(r.triggeredBy) ?? null) : null,
    }));
  }

  /**
   * FR-36b — sumber aktif = sumber sinkron/impor terakhir yang berhasil (impor CSV menjadi
   * riwayat begitu sinkron MCP berikutnya berhasil mengambil alih).
   */
  async sumberAktif(): Promise<SumberAktif> {
    let tersedia = true;
    try {
      await this.gateway.periksaKetersediaan();
    } catch {
      tersedia = false;
    }
    const terakhir = await this.prisma.sinkronisasiRun.findFirst({
      where: { status: 'selesai' },
      orderBy: { startedAt: 'desc' },
      include: { impor: { select: { fileName: true } } },
    });
    const sumberAda = await this.prisma.realisasiAkunBulan.count();
    const dariCsv = terakhir?.source === 'csv';
    const nama = terakhir?.triggeredBy
      ? (
          await this.prisma.pengguna.findUnique({
            where: { id: terakhir.triggeredBy },
            select: { name: true },
          })
        )?.name
      : null;
    return {
      sumber: dariCsv ? 'csv' : tersedia || terakhir || sumberAda > 0 ? 'mcp' : 'tidak_ada',
      mcpTersedia: tersedia,
      diperbarui: iso(terakhir?.finishedAt ?? null),
      periodeDari: tgl(terakhir?.periodFrom ?? null),
      periodeSampai: tgl(terakhir?.periodTo ?? null),
      berkas: dariCsv ? (terakhir?.impor?.fileName ?? null) : null,
      oleh: dariCsv ? (nama ?? null) : null,
    };
  }

  /** API-32 — sumber data aktif, waktu sinkron, periode tercakup, hasil terakhir (FR-36). */
  async status(): Promise<StatusSinkron> {
    let tersedia = true;
    let pesan: string | null = null;
    try {
      await this.gateway.periksaKetersediaan();
      this.catatKetersediaan(null);
    } catch (e) {
      tersedia = false;
      pesan = e instanceof Error ? e.message : 'MCP Jurnal tidak tersedia.';
      this.catatKetersediaan(e);
    }
    const [runs, berhasil, berjalan] = await Promise.all([
      this.prisma.sinkronisasiRun.findMany({
        where: { source: 'mcp' },
        orderBy: { startedAt: 'desc' },
        take: 20,
      }),
      this.prisma.sinkronisasiRun.findFirst({
        where: { status: 'selesai' },
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.sinkronisasiRun.count({ where: { status: 'berjalan' } }),
    ]);
    const sumberAda = await this.prisma.realisasiAkunBulan.count();
    return {
      sumber:
        berhasil?.source === 'csv'
          ? 'csv'
          : tersedia || berhasil || sumberAda > 0
            ? 'mcp'
            : 'tidak_ada',
      gateway: this.gateway.nama,
      tersedia,
      pesanTakTersedia: pesan,
      jadwal: 'Harian 06:00 WIB',
      sedangBerjalan: berjalan > 0,
      terakhirBerhasil: iso(berhasil?.finishedAt ?? null),
      periodeDari: tgl(berhasil?.periodFrom ?? null),
      periodeSampai: tgl(berhasil?.periodTo ?? null),
      data: await this.ringkasData(),
      riwayat: await this.petakan(runs),
    };
  }

  /** Baris tabel "Data yang dipakai HiBudget" (mockup `P.sync`). */
  private async ringkasData(): Promise<BarisDataSinkron[]> {
    const p = this.prisma;
    const [akun, lr, inv, pay, bank, capex, piutang, hutang] = await Promise.all([
      p.akun.count(),
      p.realisasiAkunBulan.count(),
      p.realisasiInvoice.count(),
      p.realisasiPenerimaan.count(),
      p.realisasiSaldoBank.count(),
      p.realisasiCapex.count(),
      p.piutangTerbuka.count(),
      p.hutangTerbuka.count({ where: { sourceKind: 'aging' } }),
    ]);
    return [
      {
        kode: 'akun',
        nama: 'Daftar akun (COA)',
        dipakaiUntuk: 'Akun, kelompok, jenis',
        jumlah: akun,
        satuan: 'akun',
      },
      {
        kode: 'laba_rugi',
        nama: 'Laba rugi per akun per bulan',
        dipakaiUntuk: 'Realisasi akrual',
        jumlah: lr,
        satuan: 'baris',
      },
      {
        kode: 'invoice',
        nama: 'Invoice penjualan',
        dipakaiUntuk: 'Realisasi pendapatan basis invoice + produk/proyek',
        jumlah: inv,
        satuan: 'invoice',
      },
      {
        kode: 'penerimaan',
        nama: 'Penerimaan pembayaran',
        dipakaiUntuk: 'Realisasi pendapatan basis kas',
        jumlah: pay,
        satuan: 'penerimaan',
      },
      {
        kode: 'saldo_bank',
        nama: 'Saldo bank',
        dipakaiUntuk: 'Realisasi saldo kas mingguan',
        jumlah: bank,
        satuan: 'saldo',
      },
      {
        kode: 'capex',
        nama: 'Perolehan aset (CAPEX)',
        dipakaiUntuk: 'Realisasi CAPEX',
        jumlah: capex,
        satuan: 'aset',
      },
      {
        kode: 'piutang',
        nama: 'Piutang terbuka (aging)',
        dipakaiUntuk: 'Saldo awal anggaran kas tahunan & piutang terbuka',
        jumlah: piutang,
        satuan: 'baris',
      },
      {
        kode: 'hutang',
        nama: 'Hutang terbuka (aging)',
        dipakaiUntuk: 'Pembayaran kewajiban awal tahun',
        jumlah: hutang,
        satuan: 'tagihan',
      },
    ];
  }
}
