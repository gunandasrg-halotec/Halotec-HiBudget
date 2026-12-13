/**
 * US-63 / FR-28 — hari kerja yang telah dilewati sebuah dokumen yang menunggu keputusan.
 * Fungsi murni (SRS-T01). Hari kerja = Senin–Jumat menurut zona Asia/Jakarta (UTC+7, tanpa
 * waktu musim panas); hari libur nasional belum dikenali (belum ada tabelnya).
 */

const MS_HARI = 86_400_000;
const GESER_WIB = 7 * 3_600_000;

/** Nomor hari (sejak epoch) pada kalender WIB. */
function hariWib(d: Date): number {
  return Math.floor((d.getTime() + GESER_WIB) / MS_HARI);
}

/** 0 = Minggu … 6 = Sabtu untuk nomor hari WIB (1 Jan 1970 adalah Kamis). */
function namaHari(hari: number): number {
  return (((hari + 4) % 7) + 7) % 7;
}

/**
 * Banyak hari kerja yang berlalu setelah hari `sejak` sampai hari `sekarang` (inklusif).
 * Diajukan Senin, sekarang Kamis → 3 (Selasa, Rabu, Kamis). Mengembalikan 0 bila `sekarang`
 * tidak setelah `sejak`.
 */
export function hariKerjaMenunggu(sejak: Date, sekarang: Date): number {
  const awal = hariWib(sejak);
  const akhir = hariWib(sekarang);
  let n = 0;
  for (let h = awal + 1; h <= akhir; h++) {
    const w = namaHari(h);
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

/** Ambang FR-28: pengingat dikirim bila menunggu lebih dari 2 hari kerja. */
export const BATAS_HARI_KERJA_PENGINGAT = 2;

export function perluDiingatkan(sejak: Date, sekarang: Date): boolean {
  return hariKerjaMenunggu(sejak, sekarang) > BATAS_HARI_KERJA_PENGINGAT;
}
