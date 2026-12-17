/**
 * Menu aplikasi — disalin dari larik `NAV` pada mockup v1.0 (K-01), termasuk
 * peran yang boleh melihat tiap menu. Penegakan hak akses yang sesungguhnya
 * dilakukan di API (US-10); di sini menu hanya disembunyikan.
 */
import type { KodePeran } from '@hibudget/shared';

export interface MenuAplikasi {
  /** Bagian dari jalur: `#/dasbor`. */
  kunci: string;
  label: string;
  kelompok: string;
  peran: KodePeran[];
  /** Cerita yang akan membangun layarnya; dipakai halaman sementara. */
  cerita: string;
}

/**
 * Kode peran pada mockup berbeda dengan kode di basis data (ENT-02):
 * mockup memakai `mk`, `smdn`, `sjkt`, `adm`.
 */
const P = {
  dir: 'dir',
  gaf: 'gaf',
  amf: 'amf',
  ama: 'ama',
  mdn: 'staff_mdn',
  jkt: 'staff_jkt',
  adm: 'admin',
} as const satisfies Record<string, KodePeran>;

const SEMUA: KodePeran[] = [P.dir, P.gaf, P.amf, P.ama, P.mdn, P.jkt, P.adm];
const PENGANGGARAN: KodePeran[] = [P.dir, P.gaf, P.amf, P.ama, P.mdn, P.jkt];
const MANAJEMEN: KodePeran[] = [P.dir, P.gaf, P.amf, P.ama];

export const MENU: MenuAplikasi[] = [
  { kunci: 'dasbor', label: 'Dasbor', kelompok: 'Beranda', peran: SEMUA, cerita: 'US-53' },

  {
    kunci: 'tahunan',
    label: 'Anggaran Tahunan',
    kelompok: 'Penganggaran',
    peran: PENGANGGARAN,
    cerita: 'US-19',
  },
  {
    kunci: 'kas',
    label: 'Anggaran Kas Mingguan',
    kelompok: 'Penganggaran',
    peran: PENGANGGARAN,
    cerita: 'US-42',
  },
  {
    kunci: 'aturan',
    label: 'Aturan Waktu Kas',
    kelompok: 'Penganggaran',
    peran: MANAJEMEN,
    cerita: 'US-18',
  },

  {
    kunci: 'setuju',
    label: 'Kotak Persetujuan',
    kelompok: 'Persetujuan',
    peran: MANAJEMEN,
    cerita: 'US-33',
  },

  {
    kunci: 'avr',
    label: 'Anggaran vs Realisasi',
    kelompok: 'Realisasi (dari Jurnal)',
    peran: MANAJEMEN,
    cerita: 'US-57',
  },
  {
    kunci: 'pend',
    label: 'Penjualan: Invoice vs Penerimaan Kas',
    kelompok: 'Realisasi (dari Jurnal)',
    peran: MANAJEMEN,
    cerita: 'US-58',
  },
  {
    kunci: 'lapkas',
    label: 'Laporan Kas Mingguan',
    kelompok: 'Realisasi (dari Jurnal)',
    peran: MANAJEMEN,
    cerita: 'US-59',
  },

  {
    kunci: 'proyek',
    label: 'Proyek & Kategori',
    kelompok: 'Master Data',
    peran: MANAJEMEN,
    cerita: 'US-15',
  },
  {
    kunci: 'aset',
    label: 'Item Aset CAPEX',
    kelompok: 'Master Data',
    peran: MANAJEMEN,
    cerita: 'US-17',
  },
  {
    kunci: 'akun',
    label: 'Daftar Akun (COA)',
    kelompok: 'Master Data',
    peran: [...MANAJEMEN, P.adm],
    cerita: 'US-14',
  },
  {
    kunci: 'tahun',
    label: 'Tahun Anggaran',
    kelompok: 'Master Data',
    peran: [P.dir, P.gaf, P.adm],
    cerita: 'US-13',
  },

  {
    kunci: 'sync',
    label: 'Sinkronisasi Jurnal',
    kelompok: 'Sistem',
    peran: [P.dir, P.gaf, P.amf, P.adm],
    cerita: 'US-51',
  },
  {
    kunci: 'user',
    label: 'Pengguna & Peran',
    kelompok: 'Sistem',
    peran: [P.dir, P.adm],
    cerita: 'US-09',
  },
  {
    kunci: 'audit',
    label: 'Log Audit',
    kelompok: 'Sistem',
    peran: [P.dir, P.gaf, P.adm],
    cerita: 'US-12',
  },
];

/** Urutan kelompok menu seperti pada mockup. */
export const KELOMPOK_MENU = [
  'Beranda',
  'Penganggaran',
  'Persetujuan',
  'Realisasi (dari Jurnal)',
  'Master Data',
  'Sistem',
] as const;

/**
 * Menu yang boleh dilihat pengguna. Seorang pengguna dapat memegang lebih dari satu
 * peran (ENT-03); Super User melihat seluruh menu (K-31, SRS-S08).
 */
export function menuUntuk(peran: KodePeran[], superUser = false): MenuAplikasi[] {
  if (superUser) return MENU;
  return MENU.filter((m) => m.peran.some((p) => peran.includes(p)));
}

/** Menu pertama yang boleh dibuka pengguna — tujuan saat jalur tidak dikenali. */
export function menuAwal(peran: KodePeran[], superUser = false): MenuAplikasi {
  const pertama = menuUntuk(peran, superUser)[0];
  if (!pertama) throw new Error('Pengguna ini tidak memiliki menu apa pun.');
  return pertama;
}

export function cariMenu(kunci: string): MenuAplikasi | undefined {
  return MENU.find((m) => m.kunci === kunci);
}
