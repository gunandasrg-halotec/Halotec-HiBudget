// Master proyek & kategori penjualan — ENT-07, ENT-08, FR-03, FR-04, K-07, K-26.
import { z } from 'zod';

/** Empat kategori penjualan, urutan mockup `KATS` (FR-04, K-26). */
export const KATEGORI_PENDAPATAN = ['carry_over', 'contracted', 'committed', 'leads'] as const;
export type KategoriPendapatan = (typeof KATEGORI_PENDAPATAN)[number];
export const skemaKategoriPendapatan = z.enum(KATEGORI_PENDAPATAN);

/** Sebutan mockup `KAT` (K-33). */
export const NAMA_KATEGORI: Record<KategoriPendapatan, string> = {
  carry_over: 'Carry Over',
  contracted: 'Berkontrak (Contracted Work)',
  committed: 'Committed Work',
  leads: 'Leads',
};

/** Warna penanda kategori, mockup `KATC`. */
export const WARNA_KATEGORI: Record<KategoriPendapatan, string> = {
  carry_over: '#4b4f58',
  contracted: '#d52b39',
  committed: '#e8a020',
  leads: '#8795a8',
};

/** Jenis proyek (US-97, mockup `JENIS`): bagian kedua kode proyek dan penentu akun penjualan. */
export const JENIS_PROYEK = ['Autogate', 'BPA', 'Maintenance', 'M2M', 'Lainnya'] as const;
export type JenisProyek = (typeof JENIS_PROYEK)[number];
export const skemaJenisProyek = z.enum(JENIS_PROYEK);

/** Satu bagian kode: huruf dan angka saja ("PT. Semen Padang" → "PTSemenPadang"), K-59. */
export function bersihkanBagianKode(teks: string): string {
  return teks
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^0-9A-Za-z]/g, '');
}

/**
 * US-97 (K-59, FR-03a) — kode proyek `#Client_Jenis_Nama_Tahun`: tiap bagian dibersihkan menjadi
 * huruf dan angka, bagian kosong dilewati, garis bawah satu-satunya pemisah. Nama proyek yang
 * berawalan jenis proyek tidak mengulang jenis itu, dan keterangan dalam kurung dibuang
 * (`Autogate Terminal 3 (fase 2)` → `Terminal3`).
 */
export function susunKodeProyek(bagian: {
  client: string;
  jenis: string;
  nama: string;
  tahun: string | number;
}): string {
  let nama = bagian.nama.replace(/\s*\(.*$/, '').trim();
  const jenis = bagian.jenis.trim();
  if (jenis) {
    const lolos = jenis.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    nama = nama.replace(new RegExp(`^${lolos}[\\s_]+`, 'i'), '');
  }
  const bagianBersih = [bagian.client, jenis, nama, String(bagian.tahun)]
    .map(bersihkanBagianKode)
    .filter((b) => b !== '');
  return `#${bagianBersih.join('_')}`;
}

/**
 * US-92 (K-58) — akun HPP yang boleh dianggarkan per proyek: akun `cogs` (5-xxxxx) kecuali
 * kelompok 5-40000 (PPh 22/23), yang selalu HPP umum.
 */
export const AWALAN_KELOMPOK_HPP_UMUM = '5-4';

export function akunHppProyek(akun: { code: string; type: string; isGroup?: boolean }): boolean {
  return akun.type === 'cogs' && !akun.isGroup && !akun.code.startsWith(AWALAN_KELOMPOK_HPP_UMUM);
}

/**
 * US-95 / RUL-36 — margin rencana satu proyek (atau kategori).
 *
 * - `hppBelumDiisi`: HPP proyek 0 → bukan margin 100%.
 * - `persen` `null` bila nilai proyek 0 (pembagi nol).
 * Nilai berupa string desimal (SRS-A06); aritmetika dengan BigInt sen agar tanpa pembulatan `number`.
 */
export interface MarginProyek {
  margin: string;
  persen: number | null;
  hppBelumDiisi: boolean;
}

export function keSen(v: string): bigint {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(v.trim());
  if (!m) return BigInt(0);
  const sen = BigInt(m[2]!) * BigInt(100) + BigInt(((m[3] ?? '') + '00').slice(0, 2));
  return m[1] ? -sen : sen;
}

export function dariSen(s: bigint): string {
  const neg = s < BigInt(0);
  const a = neg ? -s : s;
  const bulat = a / BigInt(100);
  const sen = String(a % BigInt(100)).padStart(2, '0');
  return `${neg ? '-' : ''}${bulat}.${sen}`;
}

export function hitungMargin(nilaiProyek: string, hppProyek: string): MarginProyek {
  const nilai = keSen(nilaiProyek);
  const hpp = keSen(hppProyek);
  const margin = nilai - hpp;
  return {
    margin: dariSen(margin),
    persen: nilai === BigInt(0) ? null : Number((margin * BigInt(10000)) / nilai) / 10000,
    hppBelumDiisi: hpp === BigInt(0),
  };
}

/** `a − b` pada string desimal uang (dua desimal, tanpa pembulatan `number`). */
export function kurangiUang(a: string, b: string): string {
  return dariSen(keSen(a) - keSen(b));
}

/**
 * US-99 / RUL-38 — margin realisasi satu proyek (atau kategori): `Σ invoice tanpa PPN − Σ biaya`
 * bertag, persen `÷ Σ invoice tanpa PPN`.
 *
 * - `adaTransaksi` false → "belum ada transaksi bertag" (tidak ada margin).
 * - `persen` `null` bila invoice nol (pembagi nol): biaya tanpa invoice tidak menjadi persen palsu.
 */
export interface MarginRealisasi {
  adaTransaksi: boolean;
  invoiceTanpaPpn: string;
  /** Biaya bertag pada akun HPP (5-*). */
  hppRealisasi: string;
  /** Seluruh biaya bertag (HPP 5-* dan beban 6-*), pengurang pada margin. */
  biaya: string;
  margin: string | null;
  persen: number | null;
}

export function hitungMarginRealisasi(m: {
  adaTransaksi: boolean;
  invoiceTanpaPpn: string;
  hppRealisasi: string;
  biaya: string;
}): MarginRealisasi {
  if (!m.adaTransaksi) return { ...m, margin: null, persen: null };
  const inv = keSen(m.invoiceTanpaPpn);
  const margin = inv - keSen(m.biaya);
  return {
    ...m,
    margin: dariSen(margin),
    persen: inv === BigInt(0) ? null : Number((margin * BigInt(10000)) / inv) / 10000,
  };
}

/** Menjumlahkan beberapa `MarginRealisasi` (ringkasan kategori / total). */
export function jumlahkanMarginRealisasi(daftar: readonly MarginRealisasi[]): MarginRealisasi {
  let inv = BigInt(0);
  let hpp = BigInt(0);
  let biaya = BigInt(0);
  for (const d of daftar) {
    inv += keSen(d.invoiceTanpaPpn);
    hpp += keSen(d.hppRealisasi);
    biaya += keSen(d.biaya);
  }
  return hitungMarginRealisasi({
    adaTransaksi: daftar.some((d) => d.adaTransaksi),
    invoiceTanpaPpn: dariSen(inv),
    hppRealisasi: dariSen(hpp),
    biaya: dariSen(biaya),
  });
}
