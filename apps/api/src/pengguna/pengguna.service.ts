/**
 * Administrasi pengguna (US-09, API-04, FR-44, FR-44a–FR-44c).
 *
 * Yang dilakukan di sini: menambah pengguna, mengubah peran, mengubah cakupan,
 * serta menonaktifkan dan mengaktifkan kembali. Yang **tidak** dilakukan di sini:
 * menetapkan kata sandi. Pengguna baru lahir berstatus `menunggu_aktivasi` dan
 * menerima tautan undangan; kata sandinya ditetapkan pemiliknya sendiri (FR-44d, K-37).
 *
 * Setiap perubahan ditulis ke `audit_log` dalam transaksi yang sama (SRS-A05).
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type StatusPengguna } from '@prisma/client';
import { NAMA_CAKUPAN, NAMA_PERAN, type KodeCakupan, type KodePeran } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UndanganService, type HasilUndangan } from '../undangan/undangan.service.js';
import { menguncidiriSendiri, peranTanpaPenggunaAktif, samaPersis } from './peringatan.js';
import { galat } from '../galat.js';

/** Pelaku perubahan; diambil dari sesi pemanggil. */
export interface Aktor {
  id: string;
  /** Peran yang dicatat di `audit_log`; `null` bila pelaku tidak memegang peran. */
  peran: string | null;
}

export interface RingkasanPengguna {
  id: string;
  nama: string;
  email: string;
  peran: KodePeran[];
  cakupan: KodeCakupan;
  status: StatusPengguna;
  terakhirMasuk: string | null;
  /** Benar bila ada tautan undangan yang masih hidup (belum dipakai, belum kedaluwarsa). */
  undanganMenunggu: boolean;
}

export interface DaftarPengguna {
  pengguna: RingkasanPengguna[];
  /**
   * Peran yang tidak dipegang satu pun pengguna aktif. Dokumen tidak dapat berjalan
   * bila peran penyusun atau penyetuju kosong (FR-44b) — ini peringatan, bukan larangan.
   */
  peranTanpaPenggunaAktif: KodePeran[];
}

const PILIH_PENGGUNA = {
  id: true,
  name: true,
  email: true,
  scope: true,
  status: true,
  lastLoginAt: true,
  peran: { select: { peran: { select: { code: true, sort: true } } } },
  undangan: {
    where: { usedAt: null, revokedAt: null },
    select: { expiresAt: true },
  },
} satisfies Prisma.PenggunaSelect;

type BarisPengguna = Prisma.PenggunaGetPayload<{ select: typeof PILIH_PENGGUNA }>;

function keRingkasan(baris: BarisPengguna): RingkasanPengguna {
  const sekarang = Date.now();
  return {
    id: baris.id,
    nama: baris.name,
    email: baris.email,
    peran: [...baris.peran]
      .sort((a, b) => a.peran.sort - b.peran.sort)
      .map((p) => p.peran.code as KodePeran),
    cakupan: baris.scope as KodeCakupan,
    status: baris.status,
    terakhirMasuk: baris.lastLoginAt?.toISOString() ?? null,
    undanganMenunggu: baris.undangan.some((u) => u.expiresAt.getTime() > sekarang),
  };
}

function namaPeran(kode: KodePeran[]): string {
  return kode.map((k) => NAMA_PERAN[k]).join(', ');
}

@Injectable()
export class PenggunaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly undangan: UndanganService,
  ) {}

  /** API-04 `GET /users` — seluruh pengguna beserta peringatan peran kosong. */
  async daftar(): Promise<DaftarPengguna> {
    const baris = await this.prisma.pengguna.findMany({
      select: PILIH_PENGGUNA,
      orderBy: [{ name: 'asc' }],
    });

    const pengguna = baris.map(keRingkasan);
    return { pengguna, peranTanpaPenggunaAktif: peranTanpaPenggunaAktif(pengguna) };
  }

  /** Satu pengguna; dipakai sesudah setiap perubahan agar layar tidak perlu menebak. */
  async satu(id: string): Promise<RingkasanPengguna> {
    const baris = await this.prisma.pengguna.findUnique({ where: { id }, select: PILIH_PENGGUNA });
    if (!baris) throw new NotFoundException(galat('ERR-04', 'Pengguna tidak ditemukan.'));
    return keRingkasan(baris);
  }

  private async idPeran(kode: KodePeran[]): Promise<string[]> {
    const baris = await this.prisma.peran.findMany({ where: { code: { in: kode } } });
    if (baris.length !== kode.length) {
      throw new BadRequestException(galat('ERR-04', 'Ada kode peran yang tidak dikenal.'));
    }
    return baris.map((p) => p.id);
  }

  /**
   * API-04 `POST /users` — menambah pengguna dan langsung mengirim tautan undangan,
   * seperti pada mockup: "Pengguna ditambahkan — tautan undangan dikirim" (FR-44b, FR-44d).
   */
  async tambah(
    data: { nama: string; email: string; peran: KodePeran[]; cakupan: KodeCakupan },
    aktor: Aktor,
  ): Promise<{ pengguna: RingkasanPengguna; undangan: HasilUndangan }> {
    const kembar = await this.prisma.pengguna.findUnique({ where: { email: data.email } });
    if (kembar) {
      throw new BadRequestException(galat('ERR-04', 'Surel itu sudah terdaftar.'));
    }

    const peranId = await this.idPeran(data.peran);

    let id: string;
    try {
      id = await this.prisma.$transaction(async (trx) => {
        const dibuat = await trx.pengguna.create({
          data: {
            email: data.email,
            name: data.nama,
            scope: data.cakupan,
            status: 'menunggu_aktivasi',
            createdBy: aktor.id,
            updatedBy: aktor.id,
            peran: { create: peranId.map((peranId) => ({ peranId, createdBy: aktor.id })) },
          },
        });

        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peran,
            action: 'pengguna.ditambahkan',
            entity: 'user',
            entityId: dibuat.id,
            summary:
              `Menambah pengguna ${data.nama} (${data.email}) dengan peran ` +
              `${namaPeran(data.peran)}, cakupan ${NAMA_CAKUPAN[data.cakupan]}.`,
            after: { nama: data.nama, email: data.email, peran: data.peran, cakupan: data.cakupan },
          },
          trx,
        );

        return dibuat.id;
      });
    } catch (e) {
      // Dua permintaan bersamaan dengan surel yang sama: yang kalah tetap ditolak rapi.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException(galat('ERR-04', 'Surel itu sudah terdaftar.'));
      }
      throw e;
    }

    const undangan = await this.undangan.kirim(id, 'undangan', aktor);
    return { pengguna: await this.satu(id), undangan };
  }

  /** API-04 `PATCH /users/:id/roles` — mengubah peran (FR-44b). */
  async ubahPeran(id: string, peran: KodePeran[], aktor: Aktor): Promise<RingkasanPengguna> {
    const sebelum = await this.satu(id);

    // Admin tidak boleh mencabut kewenangannya sendiri mengelola pengguna: bila itu
    // terjadi, tidak ada jalan kembali lewat layar mana pun (keputusan US-09).
    if (menguncidiriSendiri(id, aktor.id, peran)) {
      throw new ForbiddenException(
        galat(
          'ERR-02',
          'Anda tidak dapat mencabut peran Admin atau Direktur dari akun Anda sendiri. ' +
            'Mintalah Admin lain melakukannya.',
        ),
      );
    }

    if (samaPersis(sebelum.peran, peran)) return sebelum;

    const peranId = await this.idPeran(peran);

    await this.prisma.$transaction(async (trx) => {
      await trx.penggunaPeran.deleteMany({ where: { penggunaId: id } });
      await trx.penggunaPeran.createMany({
        data: peranId.map((peranId) => ({ penggunaId: id, peranId, createdBy: aktor.id })),
      });
      await trx.pengguna.update({ where: { id }, data: { updatedBy: aktor.id } });

      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'pengguna.peran-diubah',
          entity: 'user',
          entityId: id,
          summary:
            `Mengubah peran ${sebelum.nama} dari ${namaPeran(sebelum.peran)} ` +
            `menjadi ${namaPeran(peran)}.`,
          before: { peran: sebelum.peran },
          after: { peran },
        },
        trx,
      );
    });

    return this.satu(id);
  }

  /** API-04 `PATCH /users/:id/scope` — mengubah cakupan (FR-44a, K-30). */
  async ubahCakupan(id: string, cakupan: KodeCakupan, aktor: Aktor): Promise<RingkasanPengguna> {
    const sebelum = await this.satu(id);
    if (sebelum.cakupan === cakupan) return sebelum;

    await this.prisma.$transaction(async (trx) => {
      await trx.pengguna.update({ where: { id }, data: { scope: cakupan, updatedBy: aktor.id } });

      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'pengguna.cakupan-diubah',
          entity: 'user',
          entityId: id,
          summary:
            `Mengubah cakupan ${sebelum.nama} dari ${NAMA_CAKUPAN[sebelum.cakupan]} ` +
            `menjadi ${NAMA_CAKUPAN[cakupan]}.`,
          before: { cakupan: sebelum.cakupan },
          after: { cakupan },
        },
        trx,
      );
    });

    return this.satu(id);
  }

  /**
   * API-04 `PATCH /users/:id/status` — menonaktifkan dan mengaktifkan kembali (FR-44b).
   *
   * Menonaktifkan mencabut seluruh sesi dan tautan undangan yang masih hidup, sehingga
   * akses berhenti saat itu juga. Mengaktifkan kembali pengguna yang belum pernah
   * menetapkan kata sandi mengembalikannya ke `menunggu_aktivasi`, bukan `aktif` —
   * tanpa kata sandi ia memang belum dapat masuk (keputusan US-09).
   */
  async ubahStatus(
    id: string,
    status: 'aktif' | 'nonaktif',
    aktor: Aktor,
  ): Promise<RingkasanPengguna> {
    if (id === aktor.id && status === 'nonaktif') {
      throw new ForbiddenException(
        galat('ERR-02', 'Anda tidak dapat menonaktifkan akun Anda sendiri.'),
      );
    }

    const sebelum = await this.satu(id);
    const baris = await this.prisma.pengguna.findUniqueOrThrow({
      where: { id },
      select: { passwordHash: true },
    });

    const tujuan: StatusPengguna =
      status === 'aktif' && !baris.passwordHash ? 'menunggu_aktivasi' : status;

    if (sebelum.status === tujuan) return sebelum;

    await this.prisma.$transaction(async (trx) => {
      await trx.pengguna.update({
        where: { id },
        data: {
          status: tujuan,
          updatedBy: aktor.id,
          // Akun yang diaktifkan kembali tidak boleh mewarisi penguncian lama (SRS-S04).
          ...(status === 'aktif' ? { failedLoginCount: 0, lockedUntil: null } : {}),
        },
      });

      if (status === 'nonaktif') {
        const saat = new Date();
        await trx.sesi.updateMany({
          where: { penggunaId: id, revokedAt: null },
          data: { revokedAt: saat },
        });
        await trx.undangan.updateMany({
          where: { penggunaId: id, usedAt: null, revokedAt: null },
          data: { revokedAt: saat },
        });
      }

      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: status === 'aktif' ? 'pengguna.diaktifkan' : 'pengguna.dinonaktifkan',
          entity: 'user',
          entityId: id,
          summary:
            status === 'aktif'
              ? `Mengaktifkan pengguna ${sebelum.nama} (${namaPeran(sebelum.peran)}).` +
                (tujuan === 'menunggu_aktivasi'
                  ? ' Pengguna belum pernah menetapkan kata sandi, jadi statusnya menunggu aktivasi.'
                  : '')
              : `Menonaktifkan pengguna ${sebelum.nama} (${namaPeran(sebelum.peran)}); ` +
                'seluruh sesi dan tautan undangannya dicabut.',
          before: { status: sebelum.status },
          after: { status: tujuan },
        },
        trx,
      );
    });

    return this.satu(id);
  }
}
