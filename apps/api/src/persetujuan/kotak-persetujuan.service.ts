/**
 * Kotak Persetujuan — `GET /approvals/inbox` (US-33, FR-24…FR-27, BR-02, BR-07, SRS-S08).
 *
 * Mengikuti mockup v1.0 `docs()` dan `P.setuju`: anggaran tahunan setiap tahun anggaran yang
 * belum ditutup (versi berlaku, selain itu versi terbaru — sama dengan
 * `AnggaranTahunanService.dokumen`) bila sudah keluar dari draf, atau selalu bagi penyusunnya;
 * serta anggaran kas bulanan yang sudah diajukan (draf hanya bagi AMF). `menungguSaya` dihitung
 * dengan aturan yang sama dengan titik akhir keputusan (API-17, API-25), termasuk batas Super
 * User: Direktur tidak menunggu pada tahap `menunggu_gaf`.
 */
import { Injectable } from '@nestjs/common';
import {
  ALUR_KAS,
  ALUR_TAHUNAN,
  judulAnggaranKas,
  judulAnggaranTahunan,
  kasMenungguSaya,
  kasTampilDiKotak,
  statusTampilTahunan,
  tahunanMenungguSaya,
  tahunanTampilDiKotak,
  urutkanKotak,
  type ButirKotakPersetujuan,
  type JenisDokumenPersetujuan,
  type KodePeran,
  type KotakPersetujuan,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';

export interface PenontonKotak {
  peran: KodePeran[];
  super: boolean;
}

const iso = (d: Date | null) => d?.toISOString() ?? null;

@Injectable()
export class KotakPersetujuanService {
  constructor(private readonly prisma: PrismaService) {}

  async kotak(penonton: PenontonKotak): Promise<KotakPersetujuan> {
    const tahun = await this.prisma.tahunAnggaran.findMany({
      where: { status: { not: 'ditutup' } },
      orderBy: { year: 'asc' },
      include: {
        anggaran: { orderBy: { version: 'desc' } },
        anggaranKas: { orderBy: { month: 'asc' } },
      },
    });

    const butir: ButirKotakPersetujuan[] = [];
    const draf: { jenis: JenisDokumenPersetujuan; id: string; i: number }[] = [];

    for (const t of tahun) {
      const dok = t.anggaran.find((d) => d.status === 'berlaku') ?? t.anggaran[0];
      if (dok && tahunanTampilDiKotak(penonton.peran, dok.status)) {
        const disetujui = { gaf: dok.approvedGafAt !== null, dir: dok.approvedDirAt !== null };
        if (dok.status === 'draf') draf.push({ jenis: 'annual', id: dok.id, i: butir.length });
        butir.push({
          jenis: 'annual',
          year: t.year,
          month: null,
          id: dok.id,
          judul: judulAnggaranTahunan(t.year, dok.version),
          alur: ALUR_TAHUNAN,
          status: dok.status,
          statusTampil: statusTampilTahunan(dok.status, disetujui.gaf),
          menungguSaya: tahunanMenungguSaya(penonton.peran, penonton.super, dok.status, disetujui),
          persetujuan: { gaf: iso(dok.approvedGafAt), dir: iso(dok.approvedDirAt) },
          diajukan: dok.status === 'draf' ? null : iso(dok.submittedAt),
          catatanTolak: null,
        });
      }

      for (const kas of t.anggaranKas) {
        if (!kasTampilDiKotak(penonton.peran, kas.status)) continue;
        const disetujui = { gaf: kas.approvedGafAt !== null, dir: kas.approvedDirAt !== null };
        if (kas.status === 'draf')
          draf.push({ jenis: 'monthly_cash', id: kas.id, i: butir.length });
        butir.push({
          jenis: 'monthly_cash',
          year: t.year,
          month: kas.month,
          id: kas.id,
          judul: judulAnggaranKas(t.year, kas.month),
          alur: ALUR_KAS,
          status: kas.status,
          statusTampil: kas.status,
          menungguSaya: kasMenungguSaya(penonton.peran, penonton.super, kas.status, disetujui),
          persetujuan: { gaf: iso(kas.approvedGafAt), dir: iso(kas.approvedDirAt) },
          diajukan: kas.status === 'draf' ? null : iso(kas.submittedAt),
          catatanTolak: null,
        });
      }
    }

    // Alasan penolakan terakhir untuk dokumen yang kembali ke draf (FR-26, BR-07).
    if (draf.length > 0) {
      const tolak = await this.prisma.persetujuan.findMany({
        where: { decision: 'tolak', docId: { in: draf.map((d) => d.id) } },
        orderBy: { decidedAt: 'desc' },
        select: { docType: true, docId: true, reason: true },
      });
      for (const d of draf) {
        const terakhir = tolak.find((x) => x.docId === d.id && x.docType === d.jenis);
        butir[d.i]!.catatanTolak = terakhir?.reason ?? null;
      }
    }

    const dokumen = urutkanKotak(butir);
    return { jumlahMenungguSaya: dokumen.filter((b) => b.menungguSaya).length, dokumen };
  }
}
