/**
 * Pemilihan saldo kewajiban neraca untuk `ap_open` (`source_kind = 'neraca'`) — US-39,
 * ENT-33, FR-35a, FR-14f.
 *
 * Laporan umur hutang Jurnal hanya memuat tagihan pemasok dan dapat kosong (seperti per
 * 30/11/2026), padahal kas tetap keluar untuk kewajiban jangka pendek lain. Karena itu D1
 * juga diisi dari saldo neraca akun kewajiban jangka pendek yang dibayar tunai:
 *
 * - `2-12xxx` PPN, `2-14xxx` pajak penghasilan — disetor bulan berikutnya;
 * - `2-13xxx` gaji terhutang, `2-15xxx` BPJS, `2-17xxx` biaya akrual, `2-18xxx` hutang lain;
 * - `2-11xxx` hutang usaha **hanya bila umur hutang kosong** — bila ada, tagihan pemasok yang
 *   sama sudah tercakup per pemasok dan neraca akan menggandakannya.
 *
 * Tidak termasuk: `2-16xxx` pendapatan diterima di muka (dilunasi dengan pekerjaan, bukan kas)
 * dan `2-2xxxx` kewajiban jangka panjang (pinjaman).
 *
 * Hanya **akun daun** yang diambil: baris kelompok neraca (mis. `2-14000`, `2-18000`) memuat
 * jumlah anaknya — dan baris kelompok Jurnal tidak selalu sama dengan penjumlahan anaknya —
 * sehingga mengambil keduanya akan menggandakan. Daun = akun yang tidak punya anak, menurut
 * COA (`kodeKelompok`) dan, untuk akun di luar COA, menurut awalan kode pada neraca.
 * Akun kelompok tanpa anak (mis. `2-15000 BPJS Payable`) tetap daun.
 */
import type { BarisNeraca } from './pembaca-neraca.js';

/** Awalan akun kewajiban jangka pendek yang selalu diambil dari neraca. */
export const AWALAN_KEWAJIBAN = ['2-12', '2-13', '2-14', '2-15', '2-17', '2-18'] as const;
/** Awalan hutang usaha — diambil dari neraca hanya bila umur hutang kosong. */
export const AWALAN_HUTANG_USAHA = '2-11';

export interface AkunHierarki {
  kode: string;
  kodeKelompok: string;
}

/** Awalan kode tanpa nol di belakang: `2-14000` → `2-14`, `2-20000` → `2-2`. */
function awalan(kode: string): string {
  return kode.replace(/0+$/, '');
}

/** Kode akun yang punya anak (bukan daun). */
export function akunInduk(neraca: BarisNeraca[], coa: AkunHierarki[] = []): Set<string> {
  const induk = new Set<string>();
  const diCoa = new Set(coa.map((a) => a.kode));
  for (const a of coa) if (a.kodeKelompok && a.kodeKelompok !== a.kode) induk.add(a.kodeKelompok);
  const kode = neraca.map((b) => b.kodeAkun);
  for (const k of kode) {
    if (diCoa.has(k) || !k.endsWith('0')) continue;
    const a = awalan(k);
    if (kode.some((lain) => lain !== k && lain.startsWith(a))) induk.add(k);
  }
  return induk;
}

/**
 * Baris neraca yang menjadi `ap_open` bersumber neraca: akun daun kewajiban jangka pendek
 * yang dibayar tunai, saldo > 0.
 */
export function pilihKewajibanNeraca(
  neraca: BarisNeraca[],
  opsi: { coa?: AkunHierarki[]; umurHutangKosong: boolean },
): BarisNeraca[] {
  const induk = akunInduk(neraca, opsi.coa);
  const awalanDipakai: string[] = [...AWALAN_KEWAJIBAN];
  if (opsi.umurHutangKosong) awalanDipakai.push(AWALAN_HUTANG_USAHA);
  return neraca.filter(
    (b) =>
      awalanDipakai.some((a) => b.kodeAkun.startsWith(a)) &&
      !induk.has(b.kodeAkun) &&
      b.saldo.gt(0),
  );
}
