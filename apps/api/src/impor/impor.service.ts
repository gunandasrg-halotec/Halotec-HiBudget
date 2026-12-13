/**
 * US-64…US-66 — impor CSV buku besar sebagai jalur cadangan saat MCP tidak tersedia
 * (FR-36a, FR-36b, K-27, BR-27, BR-28, SRS-I07…SRS-I09; API-34, API-35).
 *
 * Alur: unggah (berkas disimpan sebagai lampiran impor, ENT-26) → pemetaan kolom (dapat
 * disimpan sebagai profil) → validasi/pratinjau → terapkan. Penerapan memakai jalur tulis
 * yang sama dengan sinkron MCP (`SalinanRealisasiService.tarik`) lewat `JurnalGatewayBerkas`,
 * dengan `source = csv`, sehingga mengganti isi periode yang sama dan tidak menyentuh anggaran.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, type ImporCsv, type StatusImpor } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { GerbangRealisasiService } from '../realisasi/gerbang.service.js';
import { SalinanRealisasiService } from '../realisasi/salinan.service.js';
import { SinkronisasiService } from '../sinkronisasi/sinkronisasi.service.js';
import { bacaCsvMentah, uraiBarisDenganPemetaan } from '../jurnal/pengurai-buku-besar.js';
import { JurnalGatewayBerkas } from './gateway-berkas.js';
import { deteksiPemetaan, periksaPemetaan, type PemetaanKolom } from './pemetaan.js';
import { validasiBukuBesar, type HasilValidasi, type PeriodeImpor } from './validasi.js';

export interface AktorImpor {
  id: string;
  peranAudit: string | null;
}

export interface DetailImpor {
  id: string;
  namaBerkas: string;
  ukuran: number;
  status: StatusImpor;
  diunggahOleh: string | null;
  diunggahPada: string;
  diterapkanPada: string | null;
  kolom: string[];
  contoh: string[][];
  jumlahBarisMentah: number;
  pemetaan: PemetaanKolom;
  masalahPemetaan: string[];
  profilDipakai: string | null;
  /** Periode pilihan pengguna; `null` = memakai hasil deteksi. */
  periodeDipilih: PeriodeImpor | null;
  validasi: HasilValidasi | null;
  hasilTerapan: Record<string, unknown> | null;
}

export interface RiwayatImpor {
  id: string;
  namaBerkas: string;
  status: StatusImpor;
  periode: PeriodeImpor | null;
  baris: number | null;
  diunggahOleh: string | null;
  diunggahPada: string;
  diterapkanPada: string | null;
  hasil: 'diterapkan' | 'menunggu';
  galat: number;
  peringatan: number;
}

export interface ProfilPemetaan {
  nama: string;
  pemetaan: PemetaanKolom;
  diperbarui: string;
}

const MAKS_UKURAN = 20 * 1024 * 1024;
const JUMLAH_CONTOH = 5;

/** Tanggal kalender Asia/Jakarta (UTC+7). */
function bulanJakarta(saat: Date): { tahun: number; bulan: number } {
  const g = new Date(saat.getTime() + 7 * 3_600_000);
  return { tahun: g.getUTCFullYear(), bulan: g.getUTCMonth() + 1 };
}

@Injectable()
export class ImporService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly gerbang: GerbangRealisasiService,
    private readonly salinan: SalinanRealisasiService,
    private readonly sinkron: SinkronisasiService,
  ) {}

  // ── US-64: unggah + pemetaan ─────────────────────────────────────────────────

  /** API-34 — mengunggah berkas, memetakan kolom, dan mengembalikan hasil validasi. */
  async unggah(
    masukan: { namaBerkas: string; isi: string; pemetaan?: PemetaanKolom; namaProfil?: string },
    aktor: AktorImpor,
    hariIni: Date = new Date(),
  ): Promise<DetailImpor> {
    const ukuran = Buffer.byteLength(masukan.isi, 'utf8');
    if (ukuran > MAKS_UKURAN) {
      throw new BadRequestException(galat('ERR-01', 'Berkas terlalu besar (maksimum 20 MB).'));
    }
    let mentah;
    try {
      mentah = bacaCsvMentah(masukan.isi);
    } catch {
      throw new BadRequestException(galat('ERR-01', 'Berkas bukan CSV yang dapat dibaca.'));
    }
    if (mentah.kolom.length < 3 || mentah.rekaman.length === 0) {
      throw new BadRequestException(
        galat('ERR-01', 'Berkas kosong atau tidak berisi kepala kolom dan baris data.'),
      );
    }

    let pemetaan = masukan.pemetaan;
    let profilDipakai: string | null = null;
    if (!pemetaan && masukan.namaProfil) {
      const profil = await this.prisma.profilImporCsv.findUnique({
        where: { name: masukan.namaProfil },
      });
      if (!profil) {
        throw new NotFoundException(galat('ERR-04', `Profil "${masukan.namaProfil}" tidak ada.`));
      }
      pemetaan = profil.columnMap as unknown as PemetaanKolom;
      profilDipakai = profil.name;
    }
    if (!pemetaan) {
      // Profil tersimpan yang cocok dengan kepala kolom berkas dipakai lebih dulu.
      const profil = (
        await this.prisma.profilImporCsv.findMany({ orderBy: { updatedAt: 'desc' } })
      ).find(
        (p) => periksaPemetaan(p.columnMap as unknown as PemetaanKolom, mentah.kolom).length === 0,
      );
      if (profil) {
        pemetaan = profil.columnMap as unknown as PemetaanKolom;
        profilDipakai = profil.name;
      } else {
        pemetaan = deteksiPemetaan(mentah.kolom, mentah.rekaman.slice(0, 20));
      }
    }

    const dibuat = await this.prisma.imporCsv.create({
      data: {
        fileName: masukan.namaBerkas,
        fileContent: masukan.isi,
        fileSize: ukuran,
        columnMap: pemetaan as unknown as Prisma.InputJsonValue,
        uploadedBy: aktor.id,
      },
    });
    await this.audit.catat({
      actorUserId: aktor.id,
      actorRole: aktor.peranAudit,
      action: 'impor_csv.diunggah',
      entity: 'csv_import',
      entityId: dibuat.id,
      summary: `Mengunggah berkas buku besar ${masukan.namaBerkas} (${mentah.rekaman.length} baris)`,
    });
    if (masukan.namaProfil && !profilDipakai) {
      await this.simpanProfil(masukan.namaProfil, pemetaan, mentah.kolom, aktor.id);
    }
    return this.detail(dibuat.id, hariIni, profilDipakai);
  }

  /** Mengubah pemetaan dan/atau periode, lalu memvalidasi ulang; opsional menyimpan profil. */
  async ubah(
    id: string,
    masukan: {
      pemetaan?: PemetaanKolom;
      periode?: PeriodeImpor | null;
      simpanProfil?: string;
    },
    aktor: AktorImpor,
    hariIni: Date = new Date(),
  ): Promise<DetailImpor> {
    const imp = await this.ambilPratinjau(id);
    const data: Prisma.ImporCsvUpdateInput = {};
    if (masukan.pemetaan) data.columnMap = masukan.pemetaan as unknown as Prisma.InputJsonValue;
    if (masukan.periode !== undefined) {
      data.periodYear = masukan.periode?.tahun ?? null;
      data.periodFrom = masukan.periode?.dariBulan ?? null;
      data.periodTo = masukan.periode?.sampaiBulan ?? null;
    }
    if (Object.keys(data).length > 0) await this.prisma.imporCsv.update({ where: { id }, data });
    if (masukan.simpanProfil) {
      const peta = masukan.pemetaan ?? (imp.columnMap as unknown as PemetaanKolom);
      const { kolom } = bacaCsvMentah(imp.fileContent);
      const masalah = periksaPemetaan(peta, kolom);
      if (masalah.length > 0) {
        throw new UnprocessableEntityException(
          galat('ERR-04', `Profil tidak dapat disimpan: ${masalah[0]}`),
        );
      }
      await this.simpanProfil(masukan.simpanProfil, peta, kolom, aktor.id);
    }
    return this.detail(id, hariIni);
  }

  async profil(): Promise<ProfilPemetaan[]> {
    const daftar = await this.prisma.profilImporCsv.findMany({ orderBy: { name: 'asc' } });
    return daftar.map((p) => ({
      nama: p.name,
      pemetaan: p.columnMap as unknown as PemetaanKolom,
      diperbarui: p.updatedAt.toISOString(),
    }));
  }

  private async simpanProfil(
    nama: string,
    pemetaan: PemetaanKolom,
    kolom: string[],
    penggunaId: string,
  ): Promise<void> {
    const data = {
      columnMap: pemetaan as unknown as Prisma.InputJsonValue,
      headers: kolom as unknown as Prisma.InputJsonValue,
    };
    await this.prisma.profilImporCsv.upsert({
      where: { name: nama },
      create: { name: nama, createdBy: penggunaId, ...data },
      update: data,
    });
  }

  // ── Pembacaan ────────────────────────────────────────────────────────────────

  async detail(
    id: string,
    hariIni: Date = new Date(),
    profilDipakai: string | null = null,
  ): Promise<DetailImpor> {
    const imp = await this.prisma.imporCsv.findUnique({
      where: { id },
      include: { sinkron: { select: { counts: true } } },
    });
    if (!imp) throw new NotFoundException(galat('ERR-04', 'Impor tidak ditemukan.'));
    const mentah = bacaCsvMentah(imp.fileContent);
    const pemetaan = imp.columnMap as unknown as PemetaanKolom;
    const masalah = periksaPemetaan(pemetaan, mentah.kolom);
    const periodeDipilih =
      imp.periodYear && imp.periodFrom && imp.periodTo
        ? { tahun: imp.periodYear, dariBulan: imp.periodFrom, sampaiBulan: imp.periodTo }
        : null;

    let validasi: HasilValidasi | null = null;
    if (imp.status === 'diterapkan') {
      validasi = (imp.validation as unknown as HasilValidasi | null) ?? null;
    } else if (masalah.length === 0) {
      validasi = await this.hitungValidasi(imp.fileContent, pemetaan, periodeDipilih, hariIni);
      await this.prisma.imporCsv.update({
        where: { id },
        data: {
          validation: validasi as unknown as Prisma.InputJsonValue,
          rows: validasi.jumlahBaris,
          debitTotal: new Prisma.Decimal(validasi.totalDebit),
          creditTotal: new Prisma.Decimal(validasi.totalKredit),
        },
      });
    }

    const nama = await this.namaPengguna([imp.uploadedBy]);
    return {
      id: imp.id,
      namaBerkas: imp.fileName,
      ukuran: imp.fileSize,
      status: imp.status,
      diunggahOleh: nama.get(imp.uploadedBy) ?? null,
      diunggahPada: imp.uploadedAt.toISOString(),
      diterapkanPada: imp.appliedAt?.toISOString() ?? null,
      kolom: mentah.kolom,
      contoh: mentah.rekaman.slice(0, JUMLAH_CONTOH),
      jumlahBarisMentah: mentah.rekaman.length,
      pemetaan,
      masalahPemetaan: masalah,
      profilDipakai,
      periodeDipilih,
      validasi,
      hasilTerapan: (imp.sinkron?.counts as Record<string, unknown> | null) ?? null,
    };
  }

  /** Riwayat impor (terbaru dulu), tanpa isi berkas. */
  async riwayat(): Promise<RiwayatImpor[]> {
    const daftar = await this.prisma.imporCsv.findMany({
      orderBy: { uploadedAt: 'desc' },
      take: 20,
      select: {
        id: true,
        fileName: true,
        status: true,
        periodYear: true,
        periodFrom: true,
        periodTo: true,
        rows: true,
        validation: true,
        uploadedBy: true,
        uploadedAt: true,
        appliedAt: true,
      },
    });
    const nama = await this.namaPengguna(daftar.map((d) => d.uploadedBy));
    return daftar.map((d) => {
      const v = d.validation as unknown as HasilValidasi | null;
      const periode = v?.periode ?? null;
      return {
        id: d.id,
        namaBerkas: d.fileName,
        status: d.status,
        periode,
        baris: d.rows,
        diunggahOleh: nama.get(d.uploadedBy) ?? null,
        diunggahPada: d.uploadedAt.toISOString(),
        diterapkanPada: d.appliedAt?.toISOString() ?? null,
        hasil: d.status === 'diterapkan' ? ('diterapkan' as const) : ('menunggu' as const),
        galat: v?.temuan.filter((t) => t.tingkat === 'galat').length ?? 0,
        peringatan: v?.temuan.filter((t) => t.tingkat === 'peringatan').length ?? 0,
      };
    });
  }

  async batal(id: string, aktor: AktorImpor): Promise<void> {
    const imp = await this.ambilPratinjau(id);
    if (imp.uploadedBy !== aktor.id) {
      throw new ForbiddenException(
        galat('ERR-02', 'Hanya pengunggah yang dapat membatalkan pratinjau impor.'),
      );
    }
    await this.prisma.imporCsv.delete({ where: { id } });
  }

  // ── US-66: terapkan ──────────────────────────────────────────────────────────

  /** API-35 — menerapkan impor: mengganti realisasi periode, bukan menambah (BR-28). */
  async terapkan(id: string, aktor: AktorImpor, hariIni: Date = new Date()): Promise<DetailImpor> {
    const imp = await this.ambilPratinjau(id);
    const pemetaan = imp.columnMap as unknown as PemetaanKolom;
    const { kolom } = bacaCsvMentah(imp.fileContent);
    const masalah = periksaPemetaan(pemetaan, kolom);
    if (masalah.length > 0) {
      throw new UnprocessableEntityException(galat('ERR-04', masalah[0]!));
    }
    const dipilih =
      imp.periodYear && imp.periodFrom && imp.periodTo
        ? { tahun: imp.periodYear, dariBulan: imp.periodFrom, sampaiBulan: imp.periodTo }
        : null;
    const hasil = await this.hitungValidasi(imp.fileContent, pemetaan, dipilih, hariIni);
    if (!hasil.bisaDiterapkan || !hasil.periode) {
      const pertama = hasil.temuan.find((t) => t.tingkat === 'galat');
      throw new UnprocessableEntityException(
        galat('ERR-04', `Impor tidak dapat diterapkan: ${pertama?.pesan ?? 'validasi gagal.'}`),
      );
    }

    const runId = await this.sinkron.mulai('manual', aktor.id, 'csv');
    try {
      const urai = uraiBarisDenganPemetaan(imp.fileContent, pemetaan);
      const gateway = new JurnalGatewayBerkas(
        urai.baris,
        pemetaan.saldo !== null && hasil.jumlahSaldoAwal > 0,
      );
      const hasilTarik = await this.salinan.tarik(runId, gateway, hariIni, {
        sumber: 'csv',
        tahun: hasil.periode.tahun,
        dariBulan: hasil.periode.dariBulan,
        sampaiBulan: hasil.periode.sampaiBulan,
        tanpaUmur: true,
      });
      const counts = {
        ...hasilTarik.counts,
        tahunDiproses: hasilTarik.tahunDiproses,
        tahunDilewati: hasilTarik.tahunDilewati,
        bulanAkrual: hasil.bulanAkrual,
        bulanKas: hasil.bulanKas,
        berkas: imp.fileName,
      };
      await this.prisma.$transaction(async (trx) => {
        await trx.sinkronisasiRun.update({
          where: { id: runId },
          data: {
            status: 'selesai',
            finishedAt: new Date(),
            periodFrom: hasilTarik.periodeDari,
            periodTo: hasilTarik.periodeSampai,
            counts: counts as Prisma.InputJsonValue,
            note: `Impor CSV buku besar: ${imp.fileName}`,
          },
        });
        await trx.imporCsv.update({
          where: { id },
          data: {
            status: 'diterapkan',
            appliedAt: new Date(),
            syncRunId: runId,
            validation: hasil as unknown as Prisma.InputJsonValue,
            rows: hasil.jumlahBaris,
            debitTotal: new Prisma.Decimal(hasil.totalDebit),
            creditTotal: new Prisma.Decimal(hasil.totalKredit),
          },
        });
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peranAudit,
            action: 'impor_csv.diterapkan',
            entity: 'csv_import',
            entityId: id,
            summary: `Menerapkan impor buku besar ${imp.fileName} (${hasil.jumlahBaris} baris, bulan ${hasil.bulanAkrual.join(', ')} ${hasil.periode!.tahun})`,
            after: counts as Prisma.InputJsonValue,
          },
          trx,
        );
      });
    } catch (e) {
      const pesan = `Impor gagal: ${e instanceof Error ? e.message : String(e)}`;
      await this.prisma.sinkronisasiRun.update({
        where: { id: runId },
        data: { status: 'gagal', finishedAt: new Date(), error: pesan },
      });
      await this.audit.catat({
        actorUserId: aktor.id,
        actorRole: aktor.peranAudit,
        action: 'impor_csv.gagal',
        entity: 'csv_import',
        entityId: id,
        summary: pesan,
      });
      throw new UnprocessableEntityException(galat('ERR-05', `${pesan} Data lama tidak berubah.`));
    }
    return this.detail(id, hariIni);
  }

  // ── Pembantu ─────────────────────────────────────────────────────────────────

  private async ambilPratinjau(id: string): Promise<ImporCsv> {
    const imp = await this.prisma.imporCsv.findUnique({ where: { id } });
    if (!imp) throw new NotFoundException(galat('ERR-04', 'Impor tidak ditemukan.'));
    if (imp.status !== 'pratinjau') {
      throw new ConflictException(galat('ERR-03', 'Impor ini sudah diterapkan.'));
    }
    return imp;
  }

  private async hitungValidasi(
    isi: string,
    pemetaan: PemetaanKolom,
    dipilih: PeriodeImpor | null,
    hariIni: Date,
  ): Promise<HasilValidasi> {
    const urai = uraiBarisDenganPemetaan(isi, pemetaan);
    const akun = new Set(
      (await this.prisma.akun.findMany({ select: { code: true } })).map((a) => a.code),
    );
    // Periode untuk gerbang: pilihan pengguna, atau tahun hasil deteksi (dihitung sekali dulu).
    const awal = validasiBukuBesar({
      baris: urai.baris,
      galatUrai: urai.galat,
      dilewati: urai.dilewati,
      periode: dipilih,
      akunDikenal: akun,
      gerbang: null,
      bulanBerjalan: 0,
      adaKolomTransaksi: pemetaan.transaksi !== null,
      adaKolomSaldo: pemetaan.saldo !== null,
    });
    const tahun = awal.periode?.tahun;
    if (tahun === undefined) return awal;
    const { tahun: tahunIni, bulan } = bulanJakarta(hariIni);
    const bulanBerjalan = tahun < tahunIni ? 12 : tahun === tahunIni ? bulan : 0;
    return validasiBukuBesar({
      baris: urai.baris,
      galatUrai: urai.galat,
      dilewati: urai.dilewati,
      periode: dipilih,
      akunDikenal: akun,
      gerbang: await this.gerbang.baca(tahun),
      bulanBerjalan,
      adaKolomTransaksi: pemetaan.transaksi !== null,
      adaKolomSaldo: pemetaan.saldo !== null,
    });
  }

  private async namaPengguna(ids: string[]): Promise<Map<string, string>> {
    const unik = [...new Set(ids)];
    return new Map(
      (
        await this.prisma.pengguna.findMany({
          where: { id: { in: unik } },
          select: { id: true, name: true },
        })
      ).map((p) => [p.id, p.name]),
    );
  }
}
