/**
 * FR-06a — akun mana yang sudah punya baris pada anggaran tahunan **tahun aktif**.
 *
 * Dokumen yang dipakai: versi berlaku, selain itu versi terbaru (sama dengan API-11).
 * Mengembalikan `null` bila belum ada tahun atau dokumen: tanpa dokumen tidak ada yang dapat
 * dibandingkan, sehingga tidak satu akun pun ditandai "belum dianggarkan".
 */
import { Injectable } from '@nestjs/common';
import { tahunAktif } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AkunTeranggarkan {
  constructor(private readonly prisma: PrismaService) {}

  async kodeAkun(): Promise<Set<string> | null> {
    const semua = await this.prisma.tahunAnggaran.findMany({
      select: { id: true, year: true, status: true },
    });
    const aktif = tahunAktif(semua);
    const tahun = semua.find((t) => t.year === aktif);
    if (!tahun) return null;
    const dokumen = await this.prisma.anggaranTahunan.findMany({
      where: { fiscalYearId: tahun.id },
      orderBy: { version: 'desc' },
      select: { id: true, status: true },
    });
    const dok = dokumen.find((d) => d.status === 'berlaku') ?? dokumen[0];
    if (!dok) return null;
    const baris = await this.prisma.barisAnggaranTahunan.findMany({
      where: { annualBudgetId: dok.id },
      distinct: ['accountId'],
      select: { accountId: true },
    });
    return new Set(baris.map((b) => b.accountId));
  }
}
