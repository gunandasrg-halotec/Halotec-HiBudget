/**
 * Penyusunan surel notifikasi status dokumen (US-61, FR-28). Fungsi murni agar mudah diuji.
 */
import type { PemberitahuanStatus, PeristiwaDokumen } from './pemberitahu.js';

export interface PenerimaNotifikasi {
  id: string;
  email: string;
  name: string;
}

export interface IsiSurel {
  perihal: string;
  isi: string;
  /** Jalur layar tanpa `#/`, disimpan pada ENT-34 `link`. */
  jalur: string;
}

/**
 * Daftar id penerima tanpa duplikat, tanpa nilai kosong, dan tanpa pelaku sendiri.
 * Status aktif diperiksa terpisah terhadap basis data.
 */
export function saringPenerima(kepada: readonly string[], oleh: string | null): string[] {
  const hasil = new Set<string>();
  for (const id of kepada) {
    if (id && id !== oleh) hasil.add(id);
  }
  return [...hasil];
}

const PERIHAL: Record<PeristiwaDokumen, (sebutan: string) => string> = {
  diajukan: (s) => `${s} diajukan — menunggu persetujuan Anda`,
  disetujui: (s) => `${s} disetujui`,
  ditolak: (s) => `${s} ditolak`,
  ditutup: (s) => `${s} ditutup`,
  dibuka: (s) => `${s} dibuka kembali`,
  pengingat: (s) => `Pengingat: ${s} masih menunggu persetujuan Anda`,
};

function kalimatUtama(p: PemberitahuanStatus, pelaku: string | null): string {
  const olehSiapa = pelaku ? ` oleh ${pelaku}` : '';
  switch (p.peristiwa) {
    case 'diajukan':
      return `${p.sebutan} diajukan${olehSiapa} dan menunggu persetujuan Anda.`;
    case 'disetujui':
      return `${p.sebutan} disetujui${olehSiapa}.`;
    case 'ditolak':
      return `${p.sebutan} ditolak${olehSiapa}. Silakan perbaiki lalu ajukan kembali.`;
    case 'ditutup':
      return `${p.sebutan} ditutup${olehSiapa} dan tidak dapat diubah lagi.`;
    case 'dibuka':
      return `${p.sebutan} dibuka kembali${olehSiapa} dan dapat diubah lagi.`;
    case 'pengingat':
      return `${p.sebutan} masih menunggu persetujuan Anda.`;
  }
}

/** Jalur layar tanpa awalan `#/` atau `/`. */
export function rapikanJalur(tautan: string): string {
  return tautan.replace(/^#?\/*/, '');
}

export function susunSurel(
  p: PemberitahuanStatus,
  penerima: PenerimaNotifikasi,
  alamatAplikasi: string,
  pelaku: string | null,
): IsiSurel {
  const jalur = rapikanJalur(p.tautan);
  const alamat = alamatAplikasi.replace(/\/+$/, '');
  const baris = [`Halo ${penerima.name},`, '', kalimatUtama(p, pelaku)];
  const keterangan = p.keterangan?.trim();
  if (keterangan) {
    baris.push('', `${p.peristiwa === 'ditolak' ? 'Alasan' : 'Keterangan'}: ${keterangan}`);
  }
  baris.push(
    '',
    `Buka di HiBudget: ${alamat}/#/${jalur}`,
    '',
    'Surel ini dikirim otomatis oleh HiBudget; tidak perlu dibalas.',
  );
  return { perihal: PERIHAL[p.peristiwa](p.sebutan), isi: baris.join('\n'), jalur };
}
