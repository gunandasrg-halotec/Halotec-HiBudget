// Gerbang realisasi — RUL-25, BR-22, BR-25, FR-53 (US-50).
//
// Realisasi dari Jurnal hanya boleh tampil bila dokumen anggarannya sudah mengikat:
//  - akrual (laba rugi, invoice, CAPEX): tahun anggaran `berlaku` atau `ditutup` (BR-25);
//  - kas bulanan (penerimaan, saldo bank): tahun yang sama **dan** dokumen kas bulan itu
//    `disetujui` atau `ditutup` (BR-22).
// Di luar itu layar menampilkan "—" beserta sebabnya, bukan angka.
import { BULAN_PANJANG } from './uang.js';

export const STATUS_TAHUN_REALISASI = ['berlaku', 'ditutup'] as const;
export const STATUS_KAS_REALISASI = ['disetujui', 'ditutup'] as const;

export interface PintuRealisasi {
  terbuka: boolean;
  /** Alasan ditutup, dalam bahasa antarmuka; kosong bila terbuka. */
  sebab: string | null;
}

export interface GerbangBulan {
  bulan: number;
  akrual: PintuRealisasi;
  kas: PintuRealisasi;
}

export interface GerbangRealisasi {
  tahun: number;
  akrual: PintuRealisasi;
  bulan: GerbangBulan[];
}

const NAMA_STATUS: Record<string, string> = {
  penyusunan: 'Penyusunan',
  diajukan: 'Diajukan',
  berlaku: 'Berlaku',
  ditutup: 'Ditutup',
  draf: 'Draf',
  disetujui: 'Disetujui',
};

const buka: PintuRealisasi = { terbuka: true, sebab: null };

/** RUL-25 bagian tahun (BR-25). `status` null = tahun anggaran belum dibuat. */
export function pintuTahun(tahun: number, status: string | null): PintuRealisasi {
  if (status === null) {
    return { terbuka: false, sebab: `Tahun anggaran ${tahun} belum dibuat.` };
  }
  if ((STATUS_TAHUN_REALISASI as readonly string[]).includes(status)) return buka;
  return {
    terbuka: false,
    sebab: `Anggaran tahunan ${tahun} masih ${NAMA_STATUS[status] ?? status}; realisasi ditarik setelah Berlaku (BR-25).`,
  };
}

/** RUL-25 bagian bulan kas (BR-22). `statusKas` null = dokumen kas bulan itu belum dibuat. */
export function pintuKasBulan(
  tahun: number,
  bulan: number,
  statusKas: string | null,
  pintuTahunAnggaran: PintuRealisasi,
): PintuRealisasi {
  if (!pintuTahunAnggaran.terbuka) return pintuTahunAnggaran;
  const nama = `Anggaran kas ${BULAN_PANJANG[bulan - 1] ?? `bulan ${bulan}`} ${tahun}`;
  if (statusKas === null) {
    return {
      terbuka: false,
      sebab: `${nama} belum dibuat; realisasi kas ditarik setelah Disetujui (BR-22).`,
    };
  }
  if ((STATUS_KAS_REALISASI as readonly string[]).includes(statusKas)) return buka;
  return {
    terbuka: false,
    sebab: `${nama} masih ${NAMA_STATUS[statusKas] ?? statusKas}; realisasi kas ditarik setelah Disetujui (BR-22).`,
  };
}

/** Menyusun gerbang 12 bulan dari status dokumen. `statusKas[bulan]` hanya berisi dokumen yang ada. */
export function hitungGerbang(
  tahun: number,
  statusTahun: string | null,
  statusKas: Readonly<Record<number, string>>,
): GerbangRealisasi {
  const akrual = pintuTahun(tahun, statusTahun);
  const bulan: GerbangBulan[] = [];
  for (let b = 1; b <= 12; b++) {
    bulan.push({ bulan: b, akrual, kas: pintuKasBulan(tahun, b, statusKas[b] ?? null, akrual) });
  }
  return { tahun, akrual, bulan };
}
