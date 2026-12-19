// Dokumen anggaran tahunan — ENT-14, FR-11, FR-14j, BR-01, K-24 (US-19).
import type { JenisAkun } from './akun.js';
import { bolehKemampuan, bolehSuntingAkun } from './hak.js';
import { PERAN_SUPER, type KodeCakupan, type KodeLokasiAkun, type KodePeran } from './peran.js';
import { bolehMemutuskanTahapTahunan, tahapTahunan, type TahapTahunan } from './persetujuan.js';
import type { StatusTahunAnggaran } from './tahun.js';

export const STATUS_ANGGARAN_TAHUNAN = ['draf', 'diajukan', 'berlaku', 'ditutup'] as const;
export type StatusAnggaranTahunan = (typeof STATUS_ANGGARAN_TAHUNAN)[number];

/** Tahun anggaran mengikuti dokumennya (FR-01, mockup `P.tahun`): `draf` = `penyusunan`. */
export function statusTahunDariDokumen(status: StatusAnggaranTahunan): StatusTahunAnggaran {
  return status === 'draf' ? 'penyusunan' : status;
}

/** Status yang tampil, termasuk tahap persetujuan (mockup `statusChip`). */
export type StatusTampilTahunan = Exclude<StatusAnggaranTahunan, 'diajukan'> | TahapTahunan;

export function statusTampilTahunan(
  status: StatusAnggaranTahunan,
  disetujuiGaf: boolean,
): StatusTampilTahunan {
  return tahapTahunan(status, { gaf: disetujuiGaf, dir: false }) ?? (status as StatusTampilTahunan);
}

export const NAMA_STATUS_TAMPIL: Record<StatusTampilTahunan, string> = {
  draf: 'Draf',
  menunggu_gaf: 'Menunggu GAF Manajer',
  menunggu_dir: 'Menunggu Direktur',
  berlaku: 'Berlaku',
  ditutup: 'Ditutup',
};

/** Hak pengguna atas dokumen anggaran tahunan (API-11 "hak pengguna atasnya"). */
export interface HakAnggaranTahunan {
  isi: boolean;
  /** US-85 — mengisi Target Penjualan (Direktur, selama dokumen draf atau berlaku). */
  isiTarget: boolean;
  ajukan: boolean;
  setujui: boolean;
  tutup: boolean;
  bukaKembali: boolean;
}

/**
 * Hak atas dokumen = peran × keadaan dokumen (SRS-S05, SRS-S06, SRS-S08). Cakupan akun
 * dihitung terpisah per baris (`bolehSuntingAkun`), karena dokumen mencakup semua lokasi.
 */
export function hakAnggaranTahunan(
  peran: readonly KodePeran[],
  superUser: boolean,
  status: StatusAnggaranTahunan,
  disetujuiGaf: boolean,
): HakAnggaranTahunan {
  const boleh = (k: Parameters<typeof bolehKemampuan>[2]) => bolehKemampuan(peran, superUser, k);
  return {
    isi: boleh('isi_anggaran_tahunan') && (status === 'draf' || status === 'berlaku'),
    isiTarget: boleh('isi_target_penjualan') && (status === 'draf' || status === 'berlaku'),
    ajukan: boleh('ajukan_dokumen') && status === 'draf',
    setujui: bolehMemutuskanTahapTahunan(
      peran,
      superUser,
      tahapTahunan(status, { gaf: disetujuiGaf, dir: false }),
    ),
    tutup: boleh('tutup_dokumen') && status === 'berlaku',
    bukaKembali: boleh('buka_kembali_dokumen') && status === 'ditutup',
  };
}

/** Pengguna yang menyunting baris anggaran (peran, Super User, cakupan). */
export interface PenyuntingBaris {
  peran: readonly KodePeran[];
  super: boolean;
  cakupan: KodeCakupan;
}

/**
 * Penyusun utama anggaran tahunan: Asisten Manajer Finance, atau Direktur lewat Super User.
 * Hanya penyusun utama yang mengisi pendapatan (mockup `canEditRev`), CAPEX, dan menambah
 * baris akun (mockup `okAdd`).
 */
export function penyusunUtama(peran: readonly KodePeran[], superUser: boolean): boolean {
  return peran.includes('amf') || (superUser && peran.includes(PERAN_SUPER));
}

/**
 * Hak menyunting satu baris akun pada anggaran tahunan (SRS-S05, mockup `canEditLeaf`):
 * peran pengisi, lalu — untuk akun penjualan — hanya penyusun utama; untuk akun lain,
 * cakupan pengguna harus mencakup lokasi akun (K-15, K-29). Keadaan dokumen diperiksa
 * terpisah (SRS-S06).
 */
export function bolehSuntingBaris(
  p: PenyuntingBaris,
  akun: { type: JenisAkun; location: KodeLokasiAkun },
): boolean {
  if (!bolehKemampuan(p.peran, p.super, 'isi_anggaran_tahunan')) return false;
  if (akun.type === 'revenue') return penyusunUtama(p.peran, p.super);
  return bolehSuntingAkun(p.cakupan, akun.location);
}
