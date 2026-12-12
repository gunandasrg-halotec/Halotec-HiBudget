// Urutan persetujuan dokumen (US-11, SRS-S08, K-04, K-12, K-24, FR-14j).
//
// Super User membuka seluruh menu dan seluruh tindakan (K-31), tetapi **urutan
// persetujuan tetap berlaku**: tahap yang menjadi kewenangan GAF Manajer tetap hanya
// dapat diputuskan GAF Manajer. Aturan itu ditulis di sini sekali, lalu dipakai
// Kotak Persetujuan (US-33) dan titik akhir transisi status (API-17, API-25).
import { bolehKemampuan } from './hak.js';
import type { KodePeran } from './peran.js';

/**
 * Status dokumen anggaran, tahunan maupun kas (ENT-14, FR-14j, K-24).
 * `diajukan` mencakup dua tahap pada anggaran tahunan; tahapnya diturunkan dari
 * persetujuan yang sudah tercatat, bukan disimpan sebagai status tersendiri.
 */
export const STATUS_DOKUMEN = ['draf', 'diajukan', 'berlaku', 'disetujui', 'ditutup'] as const;

export type StatusDokumen = (typeof STATUS_DOKUMEN)[number];

/** Tahap persetujuan anggaran tahunan — berjenjang (K-04). */
export const TAHAP_TAHUNAN = ['menunggu_gaf', 'menunggu_dir'] as const;

export type TahapTahunan = (typeof TAHAP_TAHUNAN)[number];

/** Label tahap sebagaimana tampil di antarmuka (mockup v1.0 `statusChip`). */
export const NAMA_TAHAP_TAHUNAN: Record<TahapTahunan, string> = {
  menunggu_gaf: 'Menunggu GAF Manajer',
  menunggu_dir: 'Menunggu Direktur',
};

/** Persetujuan yang sudah tercatat pada sebuah dokumen (ENT-14). */
export interface PersetujuanTercatat {
  gaf: boolean;
  dir: boolean;
}

/**
 * Tahap anggaran tahunan yang sedang berjalan, atau `null` bila dokumen tidak sedang
 * menunggu keputusan siapa pun (masih draf, sudah berlaku, atau sudah ditutup).
 *
 * Berjenjang: GAF Manajer lebih dulu, Direktur sesudahnya (K-04).
 */
export function tahapTahunan(
  status: StatusDokumen,
  disetujui: PersetujuanTercatat,
): TahapTahunan | null {
  if (status !== 'diajukan') return null;
  return disetujui.gaf ? 'menunggu_dir' : 'menunggu_gaf';
}

/**
 * Apakah pengguna boleh memutuskan tahap anggaran tahunan yang sedang berjalan.
 *
 * Inilah pengecualian Super User pada SRS-S08: Direktur **tidak** dapat memutuskan
 * tahap `menunggu_gaf`, walau seluruh tindakan lain terbuka baginya (K-31). Tanpa
 * aturan ini, satu orang dapat menyelesaikan kedua tahap sekaligus.
 */
export function bolehMemutuskanTahapTahunan(
  peran: readonly KodePeran[],
  superUser: boolean,
  tahap: TahapTahunan | null,
): boolean {
  if (!tahap) return false;
  return bolehKemampuan(
    peran,
    superUser,
    tahap === 'menunggu_gaf' ? 'setujui_tahunan_tahap1' : 'setujui_tahunan_tahap2',
  );
}

/**
 * Anggaran kas disetujui **paralel** (K-12): GAF Manajer dan Direktur memutuskan
 * sendiri-sendiri, dalam urutan apa pun, dan dokumen disetujui bila keduanya setuju.
 *
 * Seorang penyetuju hanya memutuskan sekali; keputusan kedua dari peran yang sama
 * ditolak agar satu orang tidak mengisi dua kursi.
 */
export function bolehMemutuskanKas(
  peran: readonly KodePeran[],
  superUser: boolean,
  status: StatusDokumen,
  disetujui: PersetujuanTercatat,
): boolean {
  if (status !== 'diajukan') return false;
  if (!bolehKemampuan(peran, superUser, 'setujui_kas')) return false;

  // Kursi mana yang diisi pengguna ini. Direktur mengisi kursi Direktur walau ia
  // juga Super User; cakupan super tidak menambah kursi.
  if (peran.includes('gaf') && !disetujui.gaf) return true;
  if (peran.includes('dir') && !disetujui.dir) return true;
  return false;
}

/** Status anggaran kas setelah sebuah keputusan dicatat (K-12). */
export function statusKasSetelahPersetujuan(disetujui: PersetujuanTercatat): StatusDokumen {
  return disetujui.gaf && disetujui.dir ? 'disetujui' : 'diajukan';
}
