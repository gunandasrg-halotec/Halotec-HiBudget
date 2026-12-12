// Dokumen anggaran tahunan — ENT-14, FR-11, FR-14j, BR-01, K-24 (US-19).
import { bolehKemampuan } from './hak.js';
import type { KodePeran } from './peran.js';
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
