// Dokumen anggaran kas bulanan — ENT-20, FR-15, FR-23a, FR-25, K-12, K-20 (US-30).
import { bolehKemampuan } from './hak.js';
import type { KodePeran } from './peran.js';
import { bolehMemutuskanKas, type PersetujuanTercatat } from './persetujuan.js';
import { BULAN_PANJANG } from './uang.js';

/** ENT-20 `status` — siklus Draf → Diajukan → Disetujui → Ditutup (FR-23a, K-20). */
export const STATUS_ANGGARAN_KAS = ['draf', 'diajukan', 'disetujui', 'ditutup'] as const;
export type StatusAnggaranKas = (typeof STATUS_ANGGARAN_KAS)[number];

/** Label status sebagaimana tampil di antarmuka (mockup v1.0 `statusChip`). */
export const NAMA_STATUS_KAS: Record<StatusAnggaranKas, string> = {
  draf: 'Draf',
  diajukan: 'Diajukan',
  disetujui: 'Disetujui',
  ditutup: 'Ditutup',
};

/** Sebutan dokumen untuk audit dan notifikasi, mis. "Anggaran Kas Januari 2027". */
export function sebutanAnggaranKas(tahun: number, bulan: number): string {
  return `Anggaran Kas ${BULAN_PANJANG[bulan - 1] ?? `bulan ${bulan}`} ${tahun}`;
}

/** Hak pengguna atas dokumen anggaran kas (API-22/API-25 "hak pengguna atasnya"). */
export interface HakAnggaranKas {
  ajukan: boolean;
  setujui: boolean;
  tutup: boolean;
  bukaKembali: boolean;
}

/**
 * Hak atas dokumen = peran × keadaan dokumen (SRS-S06, SRS-S08). `setujui` juga berarti
 * boleh menolak: tombol Tolak dan Setujui tampil bersama bagi penyetuju yang kursinya
 * belum terisi (mockup `P.kas`). `tutup` bagi GAF Manajer atau Direktur selama dokumen
 * disetujui (FR-23c, K-21, US-31); `bukaKembali` hanya bagi Direktur selama dokumen
 * ditutup (K-20, US-32).
 */
export function hakAnggaranKas(
  peran: readonly KodePeran[],
  superUser: boolean,
  status: StatusAnggaranKas,
  disetujui: PersetujuanTercatat,
): HakAnggaranKas {
  return {
    ajukan: bolehKemampuan(peran, superUser, 'ajukan_dokumen') && status === 'draf',
    setujui: bolehMemutuskanKas(peran, superUser, status, disetujui),
    tutup: bolehKemampuan(peran, superUser, 'tutup_dokumen') && status === 'disetujui',
    bukaKembali: bolehKemampuan(peran, superUser, 'buka_kembali_dokumen') && status === 'ditutup',
  };
}
