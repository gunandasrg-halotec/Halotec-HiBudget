/**
 * Penjaga keadaan dokumen (DocumentStateGuard — US-10, SRS-S06, ERR-03).
 *
 * Menyunting hanya diizinkan pada keadaan tertentu (mis. `draf`/`berlaku`, K-24).
 * Pemeriksaannya terpusat di sini agar setiap titik akhir cukup menyebut dokumen dan
 * keadaan yang diizinkan lewat `@ButuhKeadaan(...)`.
 *
 * Super User **tidak** melewati pemeriksaan ini (SRS-S08): dokumen yang sudah ditutup
 * tetap terkunci sampai dibuka kembali lewat jalurnya sendiri.
 *
 * Dokumen anggaran tahunan dan kas menyusul pada ceritanya masing-masing (US-19, US-42);
 * cukup tambahkan pencarinya di `PENCARI_KEADAAN` di bawah ini.
 */
import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { bolehSuntingPadaKeadaan, KEADAAN_DAPAT_DISUNTING } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PermintaanBersesi } from '../auth/penjaga-sesi.js';
import { KUNCI_KEADAAN_DOKUMEN, type JenisDokumen, type SyaratKeadaan } from './dekorator.js';
import { nilaiDariPermintaan } from './nilai-permintaan.js';
import { galat } from '../galat.js';

export interface KeadaanDokumen {
  keadaan: string;
  /** Sebutan dokumen untuk pesan galat, mis. "Tahun anggaran 2027". */
  sebutan: string;
}

type PencariKeadaan = (prisma: PrismaService, pengenal: string) => Promise<KeadaanDokumen | null>;

/** Satu pencari per jenis dokumen (ENT-04 untuk sekarang). */
export const PENCARI_KEADAAN: Record<JenisDokumen, PencariKeadaan> = {
  tahun_anggaran: async (prisma, pengenal) => {
    // Tahun anggaran dapat disebut lewat id maupun tahunnya (ENT-04).
    const tahun = Number.parseInt(pengenal, 10);
    const baris = await prisma.tahunAnggaran.findFirst({
      where:
        Number.isInteger(tahun) && String(tahun) === pengenal ? { year: tahun } : { id: pengenal },
      select: { year: true, status: true },
    });
    return baris ? { keadaan: baris.status, sebutan: `Tahun anggaran ${baris.year}` } : null;
  },
  // US-19: dokumen anggaran tahunan disebut lewat tahunnya; yang diperiksa versi yang
  // sedang dipakai (berlaku bila ada, selain itu versi terbaru).
  anggaran_tahunan: async (prisma, pengenal) => {
    const tahun = Number.parseInt(pengenal, 10);
    if (!Number.isInteger(tahun)) return null;
    const semua = await prisma.anggaranTahunan.findMany({
      where: { tahun: { year: tahun } },
      orderBy: { version: 'desc' },
      select: { version: true, status: true },
    });
    const dok = semua.find((d) => d.status === 'berlaku') ?? semua[0];
    return dok
      ? { keadaan: dok.status, sebutan: `Anggaran Tahunan ${tahun} versi ${dok.version}` }
      : null;
  },
};

@Injectable()
export class PenjagaKeadaanDokumen implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(konteks: ExecutionContext): Promise<boolean> {
    const syarat = this.reflector.getAllAndOverride<SyaratKeadaan | undefined>(
      KUNCI_KEADAAN_DOKUMEN,
      [konteks.getHandler(), konteks.getClass()],
    );
    if (!syarat) return true;

    const permintaan = konteks.switchToHttp().getRequest<PermintaanBersesi>();
    const pengenal = nilaiDariPermintaan(permintaan, syarat.sumber);
    if (!pengenal) {
      throw new NotFoundException(galat('ERR-04', 'Dokumen yang dimaksud tidak disebutkan.'));
    }

    const dokumen = await PENCARI_KEADAAN[syarat.dokumen](this.prisma, pengenal);
    if (!dokumen) throw new NotFoundException(galat('ERR-04', 'Dokumen tidak ditemukan.'));

    const diizinkan = syarat.keadaan ?? KEADAAN_DAPAT_DISUNTING;
    if (bolehSuntingPadaKeadaan(dokumen.keadaan, diizinkan)) return true;

    throw new ConflictException(
      galat(
        'ERR-03',
        `${dokumen.sebutan} berstatus ${dokumen.keadaan}, sehingga tindakan ini tidak dapat dilakukan.`,
      ),
    );
  }
}
