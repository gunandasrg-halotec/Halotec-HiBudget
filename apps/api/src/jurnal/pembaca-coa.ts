/**
 * Pembaca Daftar Akun (Chart of Accounts) Mekari Jurnal — berkas XLSX, 197 akun.
 *
 * Kolom: `*NamaAkun` · `NomorAkun` · `Deskripsi` · `*NomorKategori` · `NamaKategori` · `Total`.
 * Hierarki ditandai spasi di depan `NamaAkun`: baris tanpa indentasi adalah kelompok,
 * baris berindentasi adalah akun di bawahnya (ENT-05, ENT-06). Baris tanpa indentasi yang
 * tidak punya anak berindentasi dan bukan induk menurut pola kode (`kodeIndukAkun`, mis.
 * `5-30000` untuk `5-31000`) tetap akun rinci yang dapat dianggarkan — contohnya
 * `5-40000 Income Tax (PPh 22/23)` yang punya realisasi.
 */
import ExcelJS from 'exceljs';
import { jenisAkun } from './pengurai-buku-besar.js';

export interface AkunCoa {
  kode: string;
  nama: string;
  /** Kode kelompok (baris induk tanpa indentasi) — `group_code` pada ENT-05. */
  kodeKelompok: string;
  jenis: string;
  nomorKategori: number | null;
  namaKategori: string;
  /** Benar bila baris ini sendiri adalah kelompok, bukan akun rinci. */
  kelompok: boolean;
}

export interface KelompokAkun {
  kode: string;
  nama: string;
  nomorKategori: number | null;
  namaKategori: string;
  urut: number;
}

function teks(nilai: ExcelJS.CellValue): string {
  if (nilai === null || nilai === undefined) return '';
  if (typeof nilai === 'object' && 'result' in nilai) return String(nilai.result ?? '');
  if (typeof nilai === 'object' && 'text' in nilai) return String(nilai.text ?? '');
  return String(nilai);
}

/**
 * Induk menurut pola kode COA Halotec — sama dengan `kodeIndukAkun` pada baris anggaran:
 * `5-31100` → `5-30000`; bagian 8/9 → `8-00000`/`9-00000`.
 */
function indukMenurutKode(kode: string): string {
  const m = /^(\d)-(\d)\d{4}$/.exec(kode);
  if (!m) return kode;
  return m[1] === '8' || m[1] === '9' ? `${m[1]}-00000` : `${m[1]}-${m[2]}0000`;
}

/** Kepala kolom wajib pada ekspor Daftar Akun Jurnal. */
export const KEPALA_COA = ['*NamaAkun', 'NomorAkun'] as const;

export class BerkasCoaTidakSah extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = 'BerkasCoaTidakSah';
  }
}

/**
 * Membaca berkas COA dari jalur berkas atau dari isi berkas (unggahan). Melempar
 * `BerkasCoaTidakSah` bila lembar pertama bukan ekspor Daftar Akun Jurnal.
 */
export async function bacaCoa(
  berkas: string | Buffer,
): Promise<{ akun: AkunCoa[]; kelompok: KelompokAkun[] }> {
  const buku = new ExcelJS.Workbook();
  if (typeof berkas === 'string') await buku.xlsx.readFile(berkas);
  else await buku.xlsx.load(berkas as unknown as ArrayBuffer);

  const lembar = buku.worksheets[0];
  if (!lembar) throw new BerkasCoaTidakSah('Berkas COA tidak memuat lembar apa pun.');
  const kepala = [1, 2].map((k) => teks(lembar.getRow(1).getCell(k).value).trim());
  if (kepala[0] !== KEPALA_COA[0] || kepala[1] !== KEPALA_COA[1]) {
    throw new BerkasCoaTidakSah(
      `Lembar pertama bukan ekspor Daftar Akun Jurnal: kolom A dan B harus "${KEPALA_COA[0]}" dan "${KEPALA_COA[1]}".`,
    );
  }

  const akun: AkunCoa[] = [];
  const kelompok: KelompokAkun[] = [];
  const indentasi: boolean[] = [];
  let kelompokBerjalan = '';

  for (let nomorBaris = 2; nomorBaris <= lembar.rowCount; nomorBaris++) {
    const baris = lembar.getRow(nomorBaris);
    const namaMentah = teks(baris.getCell(1).value);
    const kode = teks(baris.getCell(2).value).trim();
    if (!kode) continue;

    const berindentasi = /^\s/.test(namaMentah);
    const nama = namaMentah.trim();
    const nomorKategoriMentah = teks(baris.getCell(4).value).trim();
    const nomorKategori = nomorKategoriMentah === '' ? null : Number(nomorKategoriMentah);
    const namaKategori = teks(baris.getCell(5).value).trim();

    if (!berindentasi) {
      kelompokBerjalan = kode;
      kelompok.push({
        kode,
        nama,
        nomorKategori,
        namaKategori,
        urut: kelompok.length + 1,
      });
    }

    akun.push({
      kode,
      nama,
      kodeKelompok: berindentasi ? kelompokBerjalan : kode,
      jenis: jenisAkun(kode),
      nomorKategori,
      namaKategori,
      kelompok: !berindentasi,
    });
    indentasi.push(berindentasi);
  }

  // Baris tanpa indentasi tanpa anak (berindentasi maupun menurut pola kode) adalah akun rinci.
  const indukPola = new Set(
    akun.map((a) => indukMenurutKode(a.kode)).filter((k, i) => k !== akun[i]!.kode),
  );
  for (let i = 0; i < akun.length; i++) {
    const a = akun[i]!;
    if (a.kelompok && !indentasi[i + 1] && !indukPola.has(a.kode)) a.kelompok = false;
  }

  return { akun, kelompok };
}

/**
 * Tebakan lokasi akun untuk data pengembangan (ENT-05 `location`, K-29).
 * Lokasi sesungguhnya dipelihara Admin/AMF di layar Daftar Akun (US-14);
 * di sini hanya dipakai agar data uji memiliki nilai yang masuk akal.
 */
export function tebakLokasi(nama: string): 'medan' | 'jakarta' | 'bersama' {
  const n = nama.toLowerCase();
  if (n.includes('medan')) return 'medan';
  if (n.includes('jakarta')) return 'jakarta';
  return 'bersama';
}
