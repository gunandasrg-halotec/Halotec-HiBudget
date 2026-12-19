/**
 * US-67 — impor/ekspor Excel anggaran tahunan (FR-13, FR-42; backlog US-67).
 *
 * Ekspor: satu lembar per tab isian. Impor: berkas yang sama (disunting) diperiksa baris demi
 * baris — akun dikenal dan sesuai tab, kategori penjualan, angka, hak menyunting akun (SRS-S05) —
 * lalu, bila tanpa galat dan diminta, diterapkan lewat jalur penyuntingan biasa `ubah`
 * (semua atau tidak sama sekali, tercatat di log audit). Keadaan dokumen ditegakkan penjaga.
 */
import { BadRequestException, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BULAN_PANJANG,
  JENIS_PER_BAGIAN,
  NAMA_KATEGORI,
  bolehKemampuan,
  bolehSuntingBaris,
  penyusunUtama,
  type JenisAkun,
  type KategoriPendapatan,
  type KodeLokasiAkun,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { bangunUlangProyeksi } from '../proyek/proyeksi.js';
import { NOL, bulanDari } from '../proyek/nilai-proyek.js';
import { galat } from '../galat.js';
import {
  BarisAnggaranService,
  type Aktor,
  type PerubahanSel,
  type TabAnggaran,
} from './baris-anggaran.service.js';
import {
  LEMBAR_ANGGARAN,
  anggaranXlsx,
  bacaAnggaranXlsx,
  kategoriDariTeks,
  type ProyekExcel,
} from './excel.js';

export interface GalatExcel {
  lembar: string;
  /** Nomor baris pada lembar; `null` untuk masalah tingkat lembar/berkas. */
  baris: number | null;
  pesan: string;
}

export interface ContohPerubahan {
  lembar: string;
  akun: string;
  nama: string;
  kategori: string | null;
  bulan: string;
  lama: string;
  baru: string;
}

export interface HasilImporExcel {
  diterapkan: boolean;
  lembar: { nama: string; baris: number; selBerubah: number }[];
  totalSelBerubah: number;
  galat: GalatExcel[];
  peringatan: string[];
  contoh: ContohPerubahan[];
}

const MAKS_CONTOH = 15;

@Injectable()
export class ExcelAnggaranService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly baris: BarisAnggaranService,
    private readonly audit: AuditService,
  ) {}

  /** Proyek tahun itu beserta nilai proyek per bulan (ENT-09), urut kode. */
  private async proyekTahun(year: number) {
    const tahun = await this.prisma.tahunAnggaran.findUnique({ where: { year } });
    if (!tahun) return [];
    return this.prisma.proyekTahun.findMany({
      where: { fiscalYearId: tahun.id },
      include: { proyek: { include: { akunPendapatan: true } }, anggaran: true },
      orderBy: { proyek: { code: 'asc' } },
    });
  }

  async ekspor(year: number, aktor: Aktor): Promise<{ isi: Buffer; nama: string }> {
    const tab: TabAnggaran[] = [];
    for (const { bagian } of LEMBAR_ANGGARAN) tab.push(await this.baris.tab(year, bagian, aktor));
    const dok = tab[0]!.dokumen;
    const proyek: ProyekExcel[] = (await this.proyekTahun(year)).map((p) => ({
      kode: p.proyek.code,
      nama: p.proyek.name,
      akunKode: p.proyek.akunPendapatan.code,
      akunNama: p.proyek.akunPendapatan.name,
      kategori: p.category,
      bulan: bulanDari(p.anggaran).map((v) => v.toFixed(2)),
    }));
    return {
      isi: await anggaranXlsx(year, dok.version, dok.status, tab, proyek),
      nama: `Anggaran-Tahunan-${year}-v${dok.version}.xlsx`,
    };
  }

  async impor(
    year: number,
    base64: string,
    terapkan: boolean,
    aktor: Aktor,
  ): Promise<HasilImporExcel> {
    let isi: Buffer;
    let bacaan;
    try {
      isi = Buffer.from(base64, 'base64');
      bacaan = await bacaAnggaranXlsx(isi);
    } catch {
      throw new BadRequestException(
        galat('ERR-01', 'Berkas bukan Excel (.xlsx) yang dapat dibaca.'),
      );
    }

    const galatDaftar: GalatExcel[] = [];
    const peringatan: string[] = [];
    for (const l of bacaan.lembarTanpaKepala) {
      galatDaftar.push({
        lembar: l,
        baris: null,
        pesan: 'Baris kepala (kolom "Kode Akun") tidak ditemukan.',
      });
    }
    for (const l of bacaan.lembarTanpaKolomProyek) {
      galatDaftar.push({
        lembar: l,
        baris: null,
        pesan:
          'Lembar penjualan tidak memiliki kolom "Kode Proyek". Unduh berkas ekspor terbaru dan isi nilai di sana; seluruh lembar penjualan ditolak.',
      });
    }
    for (const l of bacaan.lembarTakDikenal) {
      peringatan.push(`Lembar "${l}" diabaikan: bukan salah satu tab anggaran.`);
    }
    if (bacaan.baris.length === 0 && galatDaftar.length === 0) {
      galatDaftar.push({
        lembar: '—',
        baris: null,
        pesan:
          'Tidak ada lembar anggaran (Target Penjualan, HPP, Beban Operasional, Lain-lain) yang terbaca.',
      });
    }

    // Nilai saat ini per akun × kategori, dan akun yang sudah punya baris pada dokumen.
    const sekarang = new Map<string, string[]>();
    const akunPunyaBaris = new Set<string>();
    for (const { bagian } of LEMBAR_ANGGARAN) {
      const t = await this.baris.tab(year, bagian, aktor);
      for (const b of t.baris) {
        sekarang.set(`${b.accountId}|${b.category ?? ''}`, b.bulan);
        akunPunyaBaris.add(b.accountId);
      }
    }

    const akunPerKode = new Map(
      (
        await this.prisma.akun.findMany({
          where: { code: { in: [...new Set(bacaan.baris.map((b) => b.kode))] } },
        })
      ).map((a) => [a.code, a]),
    );

    // US-90: lembar penjualan = nilai proyek per bulan (ENT-09), bukan baris akun.
    const proyekPerKode = new Map((await this.proyekTahun(year)).map((p) => [p.proyek.code, p]));
    const bolehNilai = bolehKemampuan(aktor.peran, aktor.super, 'ubah_nilai_proyek');
    const nilaiBaru: {
      pt: string;
      id: string;
      kode: string;
      bulan: number;
      baru: Prisma.Decimal;
    }[] = [];
    const proyekTerlihat = new Set<string>();

    const perubahan: PerubahanSel[] = [];
    const contoh: ContohPerubahan[] = [];
    const ringkas = new Map<string, { baris: number; selBerubah: number }>();
    const terlihat = new Set<string>();

    for (const r of bacaan.baris) {
      const rl = ringkas.get(r.lembar) ?? { baris: 0, selBerubah: 0 };
      rl.baris++;
      ringkas.set(r.lembar, rl);
      const g = (pesan: string) => galatDaftar.push({ lembar: r.lembar, baris: r.baris, pesan });

      if (r.bagian === 'pendapatan') {
        const kodeProyek = r.kodeProyek ?? '';
        if (kodeProyek === '') {
          g(
            `Kode Proyek kosong (akun ${r.kode || '—'}); setiap baris penjualan harus punya proyek.`,
          );
          continue;
        }
        const p = proyekPerKode.get(kodeProyek);
        if (!p) {
          g(`Kode Proyek ${kodeProyek} tidak dikenal pada tahun ${year}.`);
          continue;
        }
        if (proyekTerlihat.has(kodeProyek)) {
          g(`Kode Proyek ${kodeProyek} muncul lebih dari sekali.`);
          continue;
        }
        proyekTerlihat.add(kodeProyek);
        const kategori = kategoriDariTeks(r.kategoriMentah);
        if (kategori !== p.category) {
          g(
            `Kategori "${r.kategoriMentah}" untuk ${kodeProyek} berbeda dari kategori proyek (${NAMA_KATEGORI[p.category]}); kategori hanya diubah di Proyek & Kategori.`,
          );
          continue;
        }
        if (r.kode !== p.proyek.akunPendapatan.code) {
          g(
            `Akun ${r.kode || '—'} untuk ${kodeProyek} berbeda dari akun proyek (${p.proyek.akunPendapatan.code}).`,
          );
          continue;
        }
        if (r.galatSel.length > 0) {
          g(`Nilai tidak sah — ${r.galatSel.join('; ')}.`);
          continue;
        }
        const lamaProyek = bulanDari(p.anggaran);
        let ada = false;
        r.bulan.forEach((v, i) => {
          if (v === null || lamaProyek[i]!.equals(v)) return;
          ada = true;
          nilaiBaru.push({ pt: p.id, id: p.proyek.id, kode: kodeProyek, bulan: i + 1, baru: v });
          rl.selBerubah++;
          if (contoh.length < MAKS_CONTOH) {
            contoh.push({
              lembar: r.lembar,
              akun: kodeProyek,
              nama: p.proyek.name,
              kategori: NAMA_KATEGORI[p.category],
              bulan: BULAN_PANJANG[i]!,
              lama: lamaProyek[i]!.toFixed(2),
              baru: v.toFixed(2),
            });
          }
        });
        if (ada && !bolehNilai) {
          g(`Anda tidak berwenang mengubah nilai proyek ${kodeProyek}.`);
        }
        continue;
      }

      const a = akunPerKode.get(r.kode);
      if (!a) {
        g(`Akun ${r.kode} tidak ada pada daftar akun.`);
        continue;
      }
      if (a.isGroup || !a.isActive) {
        g(`Akun ${r.kode} ${a.isGroup ? 'adalah akun induk' : 'tidak aktif'}.`);
        continue;
      }
      if (!JENIS_PER_BAGIAN[r.bagian].includes(a.type as JenisAkun)) {
        g(`Akun ${r.kode} ${a.name} bukan akun lembar ${r.lembar}.`);
        continue;
      }
      let kategori: KategoriPendapatan | null = null;
      if (a.type === 'revenue') {
        kategori = kategoriDariTeks(r.kategoriMentah);
        if (!kategori) {
          g(`Kategori penjualan "${r.kategoriMentah}" untuk akun ${r.kode} tidak dikenal.`);
          continue;
        }
      } else if (r.kategoriMentah !== '') {
        g(`Akun ${r.kode} bukan akun penjualan; kolom Kategori harus kosong.`);
        continue;
      }
      const kunci = `${a.id}|${kategori ?? ''}`;
      if (terlihat.has(kunci)) {
        g(
          `Akun ${r.kode}${kategori ? ` kategori ${NAMA_KATEGORI[kategori]}` : ''} muncul lebih dari sekali.`,
        );
        continue;
      }
      terlihat.add(kunci);
      if (r.galatSel.length > 0) {
        g(`Nilai tidak sah — ${r.galatSel.join('; ')}.`);
        continue;
      }

      const lama = sekarang.get(kunci) ?? Array.from({ length: 12 }, () => '0.00');
      const berubah: { m: number; baru: Prisma.Decimal }[] = [];
      r.bulan.forEach((v, i) => {
        if (v === null) return;
        if (!new Prisma.Decimal(lama[i] ?? '0').equals(v)) berubah.push({ m: i + 1, baru: v });
      });
      if (berubah.length === 0) continue;

      const penyuntingBoleh = bolehSuntingBaris(aktor, {
        type: a.type as JenisAkun,
        location: a.location as KodeLokasiAkun,
      });
      if (!penyuntingBoleh) {
        g(`Anda tidak berwenang mengisi akun ${r.kode} ${a.name}.`);
        continue;
      }
      if (!akunPunyaBaris.has(a.id) && !penyusunUtama(aktor.peran, aktor.super)) {
        g(
          `Akun ${r.kode} belum ada pada anggaran; hanya Asisten Manajer Finance yang dapat menambahnya.`,
        );
        continue;
      }
      for (const { m, baru } of berubah) {
        perubahan.push({ accountId: a.id, category: kategori, month: m, amount: baru.toFixed(2) });
        rl.selBerubah++;
        if (contoh.length < MAKS_CONTOH) {
          contoh.push({
            lembar: r.lembar,
            akun: a.code,
            nama: a.name,
            kategori: kategori ? NAMA_KATEGORI[kategori] : null,
            bulan: BULAN_PANJANG[m - 1]!,
            lama: new Prisma.Decimal(lama[m - 1] ?? '0').toFixed(2),
            baru: baru.toFixed(2),
          });
        }
      }
    }

    const hasil: HasilImporExcel = {
      diterapkan: false,
      lembar: [...ringkas.entries()].map(([nama, v]) => ({ nama, ...v })),
      totalSelBerubah: perubahan.length + nilaiBaru.length,
      galat: galatDaftar,
      peringatan,
      contoh,
    };
    if (perubahan.length === 0 && nilaiBaru.length === 0 && galatDaftar.length === 0) {
      hasil.peringatan.push('Tidak ada nilai yang berbeda dari anggaran saat ini.');
    }

    if (terapkan) {
      if (galatDaftar.length > 0) {
        throw new UnprocessableEntityException(
          galat(
            'ERR-04',
            `Impor ditolak: ${galatDaftar.length} galat pada berkas. Perbaiki dan periksa ulang; tidak ada nilai yang berubah.`,
          ),
        );
      }
      if (perubahan.length > 0) await this.baris.ubah(year, perubahan, aktor, 'excel');
      if (nilaiBaru.length > 0) await this.terapkanNilaiProyek(year, nilaiBaru, aktor);
      hasil.diterapkan = true;
    }
    return hasil;
  }

  /**
   * US-90 — menulis nilai proyek dari lembar penjualan lalu membangun ulang proyeksi (US-86)
   * dalam satu transaksi; tiap proyek yang berubah dicatat di Log Audit.
   */
  private async terapkanNilaiProyek(
    year: number,
    nilai: { pt: string; id: string; kode: string; bulan: number; baru: Prisma.Decimal }[],
    aktor: Aktor,
  ): Promise<void> {
    const tahun = await this.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year } });
    await this.prisma.$transaction(async (trx) => {
      const perProyek = new Map<string, typeof nilai>();
      for (const n of nilai) perProyek.set(n.id, [...(perProyek.get(n.id) ?? []), n]);
      for (const [id, daftar] of perProyek) {
        const pt = daftar[0]!.pt;
        const lama = bulanDari(
          await trx.barisAnggaranProyek.findMany({ where: { projectYearId: pt } }),
        );
        const baru = lama.slice();
        for (const n of daftar) {
          baru[n.bulan - 1] = n.baru;
          await trx.barisAnggaranProyek.upsert({
            where: { projectYearId_month: { projectYearId: pt, month: n.bulan } },
            create: { projectYearId: pt, month: n.bulan, amount: n.baru, updatedBy: aktor.id },
            update: { amount: n.baru, updatedBy: aktor.id },
          });
        }
        const jumlah = (d: Prisma.Decimal[]) => d.reduce((t, v) => t.add(v), NOL).toFixed(2);
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peranAktor,
            action: 'proyek.nilai_diubah',
            entity: 'project',
            entityId: id,
            summary: `Mengubah nilai proyek ${daftar[0]!.kode} ${year} lewat impor Excel: ${jumlah(lama)} → ${jumlah(baru)}`,
            before: Object.fromEntries(lama.map((v, i) => [BULAN_PANJANG[i]!, v.toFixed(2)])),
            after: Object.fromEntries(baru.map((v, i) => [BULAN_PANJANG[i]!, v.toFixed(2)])),
          },
          trx,
        );
      }
      await bangunUlangProyeksi(trx, tahun.id, aktor.id);
    });
  }
}
