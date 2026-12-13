/** API-15 `GET /annual/:year/income-statement` — laba rugi hasil hitung (US-23, FR-07, FR-14b). */
import { Injectable } from '@nestjs/common';
import { JENIS_LABA_RUGI, type JenisAkun } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { kodeIndukAkun } from '../baris-anggaran/baris-anggaran.service.js';
import { hitungLabaRugi, nolBulan, type IsiLabaRugi, type MasukanAkun } from './hitung.js';

export interface LabaRugi extends IsiLabaRugi {
  tahun: number;
  dokumen: { id: string; version: number; status: string };
}

/** Kepala bagian Lain-lain selalu tampil, seperti `one('8-00000')`/`one('9-00000')` mockup. */
const INDUK_LAIN = [
  { code: '8-00000', name: 'Pendapatan Lain' },
  { code: '9-00000', name: 'Beban Lain' },
];

@Injectable()
export class LabaRugiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  async hitung(year: number): Promise<LabaRugi> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const [baris, capex] = await Promise.all([
      this.prisma.barisAnggaranTahunan.findMany({
        where: { annualBudgetId: dok.id, akun: { type: { in: [...JENIS_LABA_RUGI] } } },
        include: { akun: { select: { code: true, name: true, type: true } } },
      }),
      this.prisma.barisCapex.findMany({ where: { annualBudgetId: dok.id } }),
    ]);

    const akun = new Map<string, MasukanAkun>();
    for (const b of baris) {
      const a = akun.get(b.accountId) ?? {
        code: b.akun.code,
        name: b.akun.name,
        type: b.akun.type as JenisAkun,
        induk: { code: kodeIndukAkun(b.akun.code), name: '' },
        bulan: nolBulan(),
      };
      // Akun pendapatan dijumlah atas seluruh kategori (RUL-01, BR-11).
      a.bulan[b.month - 1] = a.bulan[b.month - 1]!.add(b.amount);
      akun.set(b.accountId, a);
    }

    const kodeInduk = [
      ...new Set([
        ...[...akun.values()].map((a) => a.induk.code),
        ...INDUK_LAIN.map((i) => i.code),
      ]),
    ];
    const nama = new Map(
      (
        await this.prisma.akun.findMany({
          where: { code: { in: kodeInduk } },
          select: { code: true, name: true },
        })
      ).map((a) => [a.code, a.name]),
    );
    for (const a of akun.values()) a.induk.name = nama.get(a.induk.code) ?? a.induk.code;
    const indukLain = INDUK_LAIN.map((i) => ({ code: i.code, name: nama.get(i.code) ?? i.name }));

    const capexBulan = nolBulan();
    for (const c of capex) capexBulan[c.month - 1] = capexBulan[c.month - 1]!.add(c.amount);

    return {
      tahun: tahun.year,
      dokumen: { id: dok.id, version: dok.version, status: dok.status },
      ...hitungLabaRugi([...akun.values()], capexBulan, indukLain),
    };
  }
}
