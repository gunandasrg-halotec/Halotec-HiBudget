/**
 * Uji penjaga penegakan hak akses (US-10, SRS-S05, SRS-S06, SRS-S08).
 *
 * Uji negatif yang diminta backlog ada di blok "PenjagaCakupan": pengguna bercakupan
 * Kantor Medan menyentuh akun Jakarta → 403, dan akun bersama → 403.
 */
import { describe, expect, it } from 'vitest';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Kemampuan } from '@hibudget/shared';
import { PenjagaKemampuan } from './penjaga-kemampuan.js';
import { PenjagaCakupan } from './penjaga-cakupan.js';
import { PenjagaKeadaanDokumen } from './penjaga-keadaan-dokumen.js';
import type { SumberNilai, SyaratKeadaan } from './dekorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

interface IsiPermintaan {
  pengguna?: MuatanAkses;
  params?: Record<string, unknown>;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
}

/** Konteks permintaan tiruan: hanya bagian yang dibaca penjaga. */
function konteks(isi: IsiPermintaan): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => isi }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

/** Reflector tiruan yang selalu menjawab satu nilai metadata. */
function reflector<T>(nilai: T): Reflector {
  return { getAllAndOverride: () => nilai } as unknown as Reflector;
}

function pengguna(sisa: Partial<MuatanAkses> = {}): MuatanAkses {
  return {
    sub: 'p-1',
    email: 'staf@halotec.co.id',
    nama: 'Staf Uji',
    peran: ['staff_mdn'],
    cakupan: 'medan',
    super: false,
    ...sisa,
  };
}

describe('PenjagaKemampuan (SRS §6.2, ERR-02)', () => {
  function penjaga(dibutuhkan: Kemampuan[] | undefined) {
    return new PenjagaKemampuan(reflector(dibutuhkan));
  }

  it('membiarkan titik akhir tanpa dekorator lewat', () => {
    expect(penjaga(undefined).canActivate(konteks({ pengguna: pengguna() }))).toBe(true);
    expect(penjaga([]).canActivate(konteks({ pengguna: pengguna() }))).toBe(true);
  });

  it('mengizinkan pemegang kemampuan', () => {
    const ctx = konteks({ pengguna: pengguna({ peran: ['admin'], cakupan: 'all' }) });
    expect(penjaga(['kelola_pengguna']).canActivate(ctx)).toBe(true);
  });

  it('menolak peran tanpa kemampuan dengan ERR-02', () => {
    const ctx = konteks({ pengguna: pengguna() });
    expect(() => penjaga(['kelola_pengguna']).canActivate(ctx)).toThrow(ForbiddenException);
    try {
      penjaga(['kelola_pengguna']).canActivate(ctx);
    } catch (e) {
      expect((e as ForbiddenException).getResponse()).toMatchObject({ kode: 'ERR-02' });
    }
  });

  it('cukup memegang salah satu kemampuan yang disebut', () => {
    const ctx = konteks({ pengguna: pengguna({ peran: ['gaf'], cakupan: 'all' }) });
    expect(penjaga(['kelola_pengguna', 'lihat_log_audit']).canActivate(ctx)).toBe(true);
  });

  it('Super User melewati pemeriksaan peran (K-31)', () => {
    const ctx = konteks({ pengguna: pengguna({ peran: ['dir'], cakupan: 'all', super: true }) });
    expect(penjaga(['kelola_pengguna']).canActivate(ctx)).toBe(true);
    expect(penjaga(['isi_anggaran_tahunan']).canActivate(ctx)).toBe(true);
  });

  it('Super User tetap ditolak pada tahap persetujuan GAF Manajer (SRS-S08)', () => {
    const ctx = konteks({ pengguna: pengguna({ peran: ['dir'], cakupan: 'all', super: true }) });
    expect(() => penjaga(['setujui_tahunan_tahap1']).canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('menolak permintaan tanpa profil pengguna', () => {
    expect(() => penjaga(['kelola_pengguna']).canActivate(konteks({}))).toThrow(ForbiddenException);
  });
});

describe('PenjagaCakupan — ScopeGuard (SRS-S05, K-29, K-30, ERR-02)', () => {
  const AKUN = {
    'akun-medan': { code: '6-10100', name: 'Gaji Medan', location: 'medan' },
    'akun-jakarta': { code: '6-10200', name: 'Gaji Jakarta', location: 'jakarta' },
    'akun-bersama': { code: '6-20100', name: 'Marketing', location: 'bersama' },
  } as const;

  const prisma = {
    akun: {
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(AKUN[where.id as keyof typeof AKUN] ?? null),
    },
  } as unknown as PrismaService;

  const SUMBER: SumberNilai = { dari: 'param', kunci: 'accountId' };

  function penjaga(sumber: SumberNilai = SUMBER) {
    return new PenjagaCakupan(reflector(sumber), prisma);
  }

  function ctx(akunId: string, cakupan: string, sisa: Partial<MuatanAkses> = {}) {
    return konteks({ pengguna: pengguna({ cakupan, ...sisa }), params: { accountId: akunId } });
  }

  it('membiarkan titik akhir tanpa dekorator lewat', async () => {
    const tanpaDekorator = new PenjagaCakupan(reflector(undefined), prisma);
    await expect(tanpaDekorator.canActivate(ctx('akun-jakarta', 'medan'))).resolves.toBe(true);
  });

  it('menolak cakupan Kantor Medan menyentuh akun Jakarta (uji negatif backlog)', async () => {
    await expect(penjaga().canActivate(ctx('akun-jakarta', 'medan'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('menolak cakupan Kantor Medan menyentuh akun bersama (uji negatif backlog)', async () => {
    await expect(penjaga().canActivate(ctx('akun-bersama', 'medan'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('pesan penolakan menyebut akun, lokasinya, dan cakupan pengguna', async () => {
    try {
      await penjaga().canActivate(ctx('akun-bersama', 'medan'));
      expect.unreachable('seharusnya ditolak');
    } catch (e) {
      const badan = (e as ForbiddenException).getResponse() as { kode: string; pesan: string };
      expect(badan.kode).toBe('ERR-02');
      expect(badan.pesan).toContain('6-20100');
      expect(badan.pesan).toContain('Bersama');
      expect(badan.pesan).toContain('Kantor Medan');
    }
  });

  it('mengizinkan akun berlokasi sama', async () => {
    await expect(penjaga().canActivate(ctx('akun-medan', 'medan'))).resolves.toBe(true);
  });

  it('mengizinkan cakupan Semua unit pada seluruh akun, termasuk akun bersama', async () => {
    await expect(penjaga().canActivate(ctx('akun-medan', 'all'))).resolves.toBe(true);
    await expect(penjaga().canActivate(ctx('akun-jakarta', 'all'))).resolves.toBe(true);
    await expect(penjaga().canActivate(ctx('akun-bersama', 'all'))).resolves.toBe(true);
  });

  it('menolak cakupan Kantor Jakarta menyentuh akun Medan', async () => {
    await expect(penjaga().canActivate(ctx('akun-medan', 'jakarta'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('peran tidak menolong: Asisten Manajer Finance bercakupan Medan tetap ditolak di akun Jakarta (K-30)', async () => {
    const konteksAmf = ctx('akun-jakarta', 'medan', { peran: ['amf'] });
    await expect(penjaga().canActivate(konteksAmf)).rejects.toThrow(ForbiddenException);
  });

  it('akun yang tidak ada menghasilkan 404 ERR-04, bukan 403', async () => {
    await expect(penjaga().canActivate(ctx('tidak-ada', 'all'))).rejects.toThrow(NotFoundException);
  });

  it('permintaan tanpa pengenal akun ditolak 404', async () => {
    const tanpa = konteks({ pengguna: pengguna({ cakupan: 'all' }), params: {} });
    await expect(penjaga().canActivate(tanpa)).rejects.toThrow(NotFoundException);
  });

  it('dapat membaca pengenal akun dari badan permintaan', async () => {
    const dariBadan = konteks({
      pengguna: pengguna({ cakupan: 'medan' }),
      body: { accountId: 'akun-jakarta' },
    });
    const penjagaBadan = new PenjagaCakupan(
      reflector<SumberNilai>({ dari: 'body', kunci: 'accountId' }),
      prisma,
    );
    await expect(penjagaBadan.canActivate(dariBadan)).rejects.toThrow(ForbiddenException);
  });
});

describe('PenjagaKeadaanDokumen — DocumentStateGuard (SRS-S06, SRS-S08, ERR-03)', () => {
  const TAHUN = {
    2027: { year: 2027, status: 'berlaku' },
    2026: { year: 2026, status: 'ditutup' },
    2028: { year: 2028, status: 'diajukan' },
  } as const;

  const prisma = {
    tahunAnggaran: {
      findFirst: ({ where }: { where: { year?: number; id?: string } }) =>
        Promise.resolve(where.year ? (TAHUN[where.year as keyof typeof TAHUN] ?? null) : null),
    },
  } as unknown as PrismaService;

  const SYARAT: SyaratKeadaan = {
    dokumen: 'tahun_anggaran',
    sumber: { dari: 'param', kunci: 'year' },
  };

  function penjaga(syarat: SyaratKeadaan = SYARAT) {
    return new PenjagaKeadaanDokumen(reflector(syarat), prisma);
  }

  function ctx(tahun: string, sisa: Partial<MuatanAkses> = {}) {
    return konteks({ pengguna: pengguna({ cakupan: 'all', ...sisa }), params: { year: tahun } });
  }

  it('membiarkan titik akhir tanpa dekorator lewat', async () => {
    const tanpaDekorator = new PenjagaKeadaanDokumen(reflector(undefined), prisma);
    await expect(tanpaDekorator.canActivate(ctx('2026'))).resolves.toBe(true);
  });

  it('mengizinkan dokumen berstatus berlaku', async () => {
    await expect(penjaga().canActivate(ctx('2027'))).resolves.toBe(true);
  });

  it('menolak dokumen yang sudah ditutup dengan ERR-03', async () => {
    try {
      await penjaga().canActivate(ctx('2026'));
      expect.unreachable('seharusnya ditolak');
    } catch (e) {
      expect(e).toBeInstanceOf(ConflictException);
      const badan = (e as ConflictException).getResponse() as { kode: string; pesan: string };
      expect(badan.kode).toBe('ERR-03');
      expect(badan.pesan).toContain('Tahun anggaran 2026');
      expect(badan.pesan).toContain('ditutup');
    }
  });

  it('menolak dokumen yang sudah diajukan', async () => {
    await expect(penjaga().canActivate(ctx('2028'))).rejects.toThrow(ConflictException);
  });

  it('Super User pun tidak melewati pemeriksaan keadaan dokumen (SRS-S08)', async () => {
    const konteksDir = ctx('2026', { peran: ['dir'], super: true });
    await expect(penjaga().canActivate(konteksDir)).rejects.toThrow(ConflictException);
  });

  it('titik akhir dapat menentukan sendiri keadaan yang diizinkannya', async () => {
    const hanyaDitutup = penjaga({ ...SYARAT, keadaan: ['ditutup'] });
    await expect(hanyaDitutup.canActivate(ctx('2026'))).resolves.toBe(true);
    await expect(hanyaDitutup.canActivate(ctx('2027'))).rejects.toThrow(ConflictException);
  });

  it('dokumen yang tidak ada menghasilkan 404 ERR-04', async () => {
    await expect(penjaga().canActivate(ctx('2030'))).rejects.toThrow(NotFoundException);
  });
});
