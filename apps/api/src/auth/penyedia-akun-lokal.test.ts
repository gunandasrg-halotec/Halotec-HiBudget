/**
 * Uji penguncian akun dan keadaan pengguna (SRS-S04, SRS-S09).
 * Prisma dan log audit digantikan tiruan agar uji ini cepat dan tanpa basis data.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BATAS_GAGAL, LAMA_KUNCI_MENIT, PenyediaAkunLokal } from './penyedia-akun-lokal.js';
import { sandikanKataSandi } from './kata-sandi.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AuditService } from '../audit/audit.service.js';

const SANDI = 'KataSandiUjiCoba2026';

interface PenggunaTiruan {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  status: 'menunggu_aktivasi' | 'aktif' | 'nonaktif';
  failedLoginCount: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
}

let pengguna: PenggunaTiruan | null;
let barisAudit: { action: string; summary: string }[];
let penyedia: PenyediaAkunLokal;

function buatPenyedia() {
  const prisma = {
    pengguna: {
      findUnique: vi.fn(async ({ where }: { where: { email: string } }) =>
        pengguna && pengguna.email === where.email ? { ...pengguna } : null,
      ),
      update: vi.fn(async ({ data }: { data: Partial<PenggunaTiruan> }) => {
        pengguna = { ...pengguna!, ...data } as PenggunaTiruan;
        return pengguna;
      }),
    },
  } as unknown as PrismaService;

  const audit = {
    catat: vi.fn(async (baris: { action: string; summary: string }) => {
      barisAudit.push(baris);
    }),
  } as unknown as AuditService;

  return new PenyediaAkunLokal(prisma, audit);
}

beforeEach(async () => {
  barisAudit = [];
  pengguna = {
    id: 'p-1',
    email: 'amf@halotec.co.id',
    name: 'Asisten Manajer Finance',
    passwordHash: await sandikanKataSandi(SANDI),
    status: 'aktif',
    failedLoginCount: 0,
    lockedUntil: null,
    lastLoginAt: null,
  };
  penyedia = buatPenyedia();
});

describe('PenyediaAkunLokal', () => {
  it('menerima kredensial yang benar dan mencatat waktu masuk', async () => {
    const hasil = await penyedia.verifikasi('amf@halotec.co.id', SANDI);
    expect(hasil.hasil).toBe('berhasil');
    expect(pengguna?.lastLoginAt).toBeInstanceOf(Date);
  });

  it('menerima surel dengan huruf besar dan spasi', async () => {
    const hasil = await penyedia.verifikasi('  AMF@Halotec.co.id ', SANDI);
    expect(hasil.hasil).toBe('berhasil');
  });

  it('menolak kata sandi salah dan menambah hitungan gagal', async () => {
    const hasil = await penyedia.verifikasi('amf@halotec.co.id', 'SalahSekaliIni2026');
    expect(hasil.hasil).toBe('kredensial-salah');
    expect(pengguna?.failedLoginCount).toBe(1);
  });

  it('memberi jawaban sama untuk surel tak dikenal', async () => {
    const hasil = await penyedia.verifikasi('tidak@ada.id', SANDI);
    expect(hasil.hasil).toBe('kredensial-salah');
    expect(barisAudit.at(-1)?.action).toBe('masuk.gagal');
  });

  it(`mengunci akun ${LAMA_KUNCI_MENIT} menit setelah ${BATAS_GAGAL} kegagalan berturut-turut`, async () => {
    for (let i = 1; i < BATAS_GAGAL; i++) {
      const hasil = await penyedia.verifikasi('amf@halotec.co.id', 'SalahSekaliIni2026');
      expect(hasil.hasil).toBe('kredensial-salah');
    }

    const terakhir = await penyedia.verifikasi('amf@halotec.co.id', 'SalahSekaliIni2026');
    expect(terakhir.hasil).toBe('terkunci');
    expect(pengguna?.lockedUntil).toBeInstanceOf(Date);

    const selisihMenit = (pengguna!.lockedUntil!.getTime() - Date.now()) / 60_000;
    expect(selisihMenit).toBeGreaterThan(LAMA_KUNCI_MENIT - 1);
    expect(selisihMenit).toBeLessThanOrEqual(LAMA_KUNCI_MENIT);
    expect(barisAudit.at(-1)?.action).toBe('masuk.dikunci');
  });

  it('menolak kata sandi benar selama akun terkunci', async () => {
    pengguna!.lockedUntil = new Date(Date.now() + 60_000);
    const hasil = await penyedia.verifikasi('amf@halotec.co.id', SANDI);
    expect(hasil.hasil).toBe('terkunci');
    expect(barisAudit.at(-1)?.action).toBe('masuk.terkunci');
  });

  it('menerima kembali setelah kunci lewat', async () => {
    pengguna!.lockedUntil = new Date(Date.now() - 1_000);
    const hasil = await penyedia.verifikasi('amf@halotec.co.id', SANDI);
    expect(hasil.hasil).toBe('berhasil');
  });

  it('mengenolkan hitungan gagal setelah berhasil masuk', async () => {
    await penyedia.verifikasi('amf@halotec.co.id', 'SalahSekaliIni2026');
    expect(pengguna?.failedLoginCount).toBe(1);
    await penyedia.verifikasi('amf@halotec.co.id', SANDI);
    expect(pengguna?.failedLoginCount).toBe(0);
  });

  it('menolak pengguna yang belum aktivasi (SRS-S09)', async () => {
    pengguna!.status = 'menunggu_aktivasi';
    pengguna!.passwordHash = null;
    const hasil = await penyedia.verifikasi('amf@halotec.co.id', SANDI);
    expect(hasil.hasil).toBe('belum-aktif');
  });

  it('menolak pengguna nonaktif', async () => {
    pengguna!.status = 'nonaktif';
    const hasil = await penyedia.verifikasi('amf@halotec.co.id', SANDI);
    expect(hasil.hasil).toBe('nonaktif');
  });
});
