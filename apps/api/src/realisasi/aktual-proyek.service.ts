/** API-49 (US-98) — laporan tag proyek hasil sinkron: tag, proyek HiBudget, jumlah transaksi. */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface BarisTagProyek {
  tag: string;
  /** Kosong bila tag belum terdaftar sebagai kode proyek HiBudget. */
  proyek: { id: string; code: string; name: string } | null;
  jumlahPenjualan: number;
  jumlahBiaya: number;
  nilaiPenjualan: string;
  nilaiBiaya: string;
}

export interface LaporanTagProyek {
  year: number;
  baris: BarisTagProyek[];
  /** Tag yang belum terdaftar: perlu dibuatkan proyek atau diabaikan bila bukan tag proyek. */
  belumTerdaftar: number;
}

@Injectable()
export class AktualProyekService {
  constructor(private readonly prisma: PrismaService) {}

  async laporanTag(year: number): Promise<LaporanTagProyek> {
    const baris = await this.prisma.tagJurnalTerlihat.findMany({
      where: { year },
      include: { proyek: { select: { id: true, code: true, name: true } } },
      orderBy: [{ tag: 'asc' }, { month: 'asc' }],
    });
    const peta = new Map<string, BarisTagProyek & { _p: number; _b: number }>();
    for (const b of baris) {
      const kunci = b.tag.toLowerCase();
      const ada = peta.get(kunci) ?? {
        tag: b.tag,
        proyek: b.proyek,
        jumlahPenjualan: 0,
        jumlahBiaya: 0,
        nilaiPenjualan: '0',
        nilaiBiaya: '0',
        _p: 0,
        _b: 0,
      };
      if (b.kind === 'penjualan') {
        ada.jumlahPenjualan += b.txCount;
        ada._p += Number(b.amount);
      } else {
        ada.jumlahBiaya += b.txCount;
        ada._b += Number(b.amount);
      }
      peta.set(kunci, ada);
    }
    const hasil = [...peta.values()].map(({ _p, _b, ...x }) => ({
      ...x,
      nilaiPenjualan: String(_p),
      nilaiBiaya: String(_b),
    }));
    // Proyek terdaftar lebih dulu, lalu tag yang belum terdaftar (perlu perhatian).
    hasil.sort((a, b) => Number(!!b.proyek) - Number(!!a.proyek) || a.tag.localeCompare(b.tag));
    return { year, baris: hasil, belumTerdaftar: hasil.filter((x) => !x.proyek).length };
  }
}
