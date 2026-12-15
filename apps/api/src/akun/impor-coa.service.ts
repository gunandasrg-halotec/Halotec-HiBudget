/**
 * Impor Daftar Akun (COA) dari berkas ekspor Mekari Jurnal — ENT-05, ENT-06, FR-02, BR-04.
 *
 * Akun tetap salinan COA Jurnal (BR-04): HiBudget tidak mengarang akun. Selama MCP Jurnal
 * belum terbit (RSK-01), berkas `.xlsx` hasil ekspor Daftar Akun dari Jurnal adalah satu-satunya
 * jalan mengisi COA di produksi; `seed:jurnal` hanya untuk pengembangan.
 *
 * Alurnya dua langkah seperti impor Excel anggaran (US-67): `terapkan: false` memeriksa berkas
 * dan mengembalikan pratinjau; `terapkan: true` menulis semuanya dalam satu transaksi beserta
 * satu baris audit. Impor tidak pernah menghapus akun dan tidak menyentuh kolom lokasi akun
 * yang sudah ada (FR-05a dipelihara Admin/AMF); akun yang tidak ada di berkas dibiarkan.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import type { JenisAkun as JenisAkunPrisma } from '@prisma/client';
import type { JenisAkun } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { BerkasCoaTidakSah, bacaCoa, tebakLokasi, type AkunCoa } from '../jurnal/pembaca-coa.js';
import type { Aktor } from './akun.service.js';

export interface AkunBaruCoa {
  kode: string;
  nama: string;
  jenis: JenisAkun;
  kelompok: boolean;
  lokasi: 'medan' | 'jakarta' | 'bersama';
}

export interface AkunBerubahCoa {
  kode: string;
  namaLama: string;
  namaBaru: string;
  /** Uraian singkat tiap perubahan, mis. "nama", "kelompok 5-00000 → 6-00000". */
  perubahan: string[];
}

export interface HasilImporCoa {
  diterapkan: boolean;
  /** Jumlah akun (termasuk baris kelompok) yang terbaca dari berkas. */
  jumlahAkun: number;
  jumlahKelompok: number;
  kelompokBaru: number;
  akunBaru: AkunBaruCoa[];
  akunBerubah: AkunBerubahCoa[];
  akunTetap: number;
  /** Akun di HiBudget yang tidak ada di berkas; dibiarkan apa adanya. */
  tidakDiBerkas: { kode: string; nama: string }[];
  galat: string[];
}

const POLA_KODE = /^\d-\d{4,6}$/;

@Injectable()
export class ImporCoaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async impor(base64: string, terapkan: boolean, aktor: Aktor): Promise<HasilImporCoa> {
    let bacaan: Awaited<ReturnType<typeof bacaCoa>>;
    try {
      bacaan = await bacaCoa(Buffer.from(base64, 'base64'));
    } catch (e) {
      throw new BadRequestException(
        galat(
          'ERR-01',
          e instanceof BerkasCoaTidakSah
            ? e.message
            : 'Berkas bukan Excel (.xlsx) yang dapat dibaca.',
        ),
      );
    }
    const { akun, kelompok } = bacaan;

    const galatDaftar = periksa(akun);
    const [adaAkun, adaKelompok] = await Promise.all([
      this.prisma.akun.findMany({
        select: { code: true, name: true, groupCode: true, isGroup: true, type: true },
      }),
      this.prisma.kelompokAkun.findMany({ select: { code: true } }),
    ]);
    const petaAkun = new Map(adaAkun.map((a) => [a.code, a]));
    const kodeKelompokAda = new Set(adaKelompok.map((k) => k.code));

    const akunBaru: AkunBaruCoa[] = [];
    const akunBerubah: AkunBerubahCoa[] = [];
    let akunTetap = 0;
    for (const a of akun) {
      const lama = petaAkun.get(a.kode);
      if (!lama) {
        akunBaru.push({
          kode: a.kode,
          nama: a.nama,
          jenis: a.jenis as JenisAkun,
          kelompok: a.kelompok,
          lokasi: tebakLokasi(a.nama),
        });
        continue;
      }
      const perubahan: string[] = [];
      if (lama.name !== a.nama) perubahan.push('nama');
      if ((lama.groupCode ?? '') !== a.kodeKelompok) {
        perubahan.push(`kelompok ${lama.groupCode ?? '—'} → ${a.kodeKelompok}`);
      }
      if (lama.isGroup !== a.kelompok) {
        perubahan.push(a.kelompok ? 'menjadi baris kelompok' : 'menjadi akun rinci');
      }
      if (lama.type !== a.jenis) perubahan.push(`jenis ${lama.type} → ${a.jenis}`);
      if (perubahan.length > 0) {
        akunBerubah.push({ kode: a.kode, namaLama: lama.name, namaBaru: a.nama, perubahan });
      } else {
        akunTetap++;
      }
    }
    const kodeBerkas = new Set(akun.map((a) => a.kode));
    const tidakDiBerkas = adaAkun
      .filter((a) => !kodeBerkas.has(a.code))
      .map((a) => ({ kode: a.code, nama: a.name }))
      .sort((x, y) => x.kode.localeCompare(y.kode));

    const hasil: HasilImporCoa = {
      diterapkan: false,
      jumlahAkun: akun.length,
      jumlahKelompok: kelompok.length,
      kelompokBaru: kelompok.filter((k) => !kodeKelompokAda.has(k.kode)).length,
      akunBaru,
      akunBerubah,
      akunTetap,
      tidakDiBerkas,
      galat: galatDaftar,
    };
    if (!terapkan) return hasil;

    if (galatDaftar.length > 0) {
      throw new BadRequestException(
        galat('ERR-01', `Berkas memuat ${galatDaftar.length} galat; COA tidak diimpor.`),
      );
    }

    const sekarang = new Date();
    await this.prisma.$transaction(
      async (trx) => {
        for (const k of kelompok) {
          await trx.kelompokAkun.upsert({
            where: { code: k.kode },
            create: {
              code: k.kode,
              name: k.nama,
              categoryNo: k.nomorKategori,
              categoryName: k.namaKategori,
              sort: k.urut,
            },
            update: {
              name: k.nama,
              categoryNo: k.nomorKategori,
              categoryName: k.namaKategori,
              sort: k.urut,
            },
          });
        }
        for (const a of akun) {
          const data = {
            name: a.nama,
            type: a.jenis as JenisAkunPrisma,
            groupCode: a.kodeKelompok,
            isGroup: a.kelompok,
            jurnalId: a.kode,
            syncedAt: sekarang,
            updatedBy: aktor.id,
          };
          if (petaAkun.has(a.kode)) {
            await trx.akun.update({ where: { code: a.kode }, data });
          } else {
            await trx.akun.create({
              data: { ...data, code: a.kode, location: tebakLokasi(a.nama) },
            });
          }
        }
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peran,
            action: 'akun.coa_diimpor',
            entity: 'account',
            summary:
              `Mengimpor Daftar Akun dari Jurnal: ${akun.length} akun dibaca, ` +
              `${akunBaru.length} baru, ${akunBerubah.length} diperbarui, ${akunTetap} tetap` +
              (tidakDiBerkas.length ? `, ${tidakDiBerkas.length} tidak ada di berkas` : ''),
            after: {
              akunBaru: akunBaru.map((a) => a.kode),
              akunBerubah: akunBerubah.map((a) => ({ kode: a.kode, perubahan: a.perubahan })),
              tidakDiBerkas: tidakDiBerkas.map((a) => a.kode),
            },
          },
          trx,
        );
      },
      { timeout: 60_000 },
    );

    return { ...hasil, diterapkan: true };
  }
}

/** Galat isi berkas: kode ganda, kode tak lazim, nama kosong. */
function periksa(akun: AkunCoa[]): string[] {
  const galatDaftar: string[] = [];
  if (akun.length === 0) galatDaftar.push('Berkas tidak memuat satu akun pun.');
  const dilihat = new Set<string>();
  for (const a of akun) {
    if (dilihat.has(a.kode)) galatDaftar.push(`Kode akun ${a.kode} muncul lebih dari sekali.`);
    dilihat.add(a.kode);
    if (!POLA_KODE.test(a.kode)) {
      galatDaftar.push(`Kode akun "${a.kode}" tidak berpola Jurnal (mis. 6-60101).`);
    }
    if (!a.nama) galatDaftar.push(`Akun ${a.kode} tidak bernama.`);
  }
  return galatDaftar;
}
