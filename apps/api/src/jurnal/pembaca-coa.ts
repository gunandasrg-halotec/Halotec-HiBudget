/**
 * Pembaca Daftar Akun (Chart of Accounts) Mekari Jurnal — berkas XLSX, 197 akun.
 *
 * Kolom: `*NamaAkun` · `NomorAkun` · `Deskripsi` · `*NomorKategori` · `NamaKategori` · `Total`.
 * Hierarki ditandai spasi di depan `NamaAkun`: baris tanpa indentasi adalah kelompok,
 * baris berindentasi adalah akun di bawahnya (ENT-05, ENT-06).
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

export async function bacaCoa(
  berkas: string,
): Promise<{ akun: AkunCoa[]; kelompok: KelompokAkun[] }> {
  const buku = new ExcelJS.Workbook();
  await buku.xlsx.readFile(berkas);

  const lembar = buku.worksheets[0];
  if (!lembar) throw new Error(`Berkas COA tidak memuat lembar apa pun: ${berkas}`);

  const akun: AkunCoa[] = [];
  const kelompok: KelompokAkun[] = [];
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
