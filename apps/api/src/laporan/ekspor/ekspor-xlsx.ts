/** Render `LembarLaporan` ke XLSX: nilai uang numerik rupiah penuh (US-60, FR-42). */
import ExcelJS from 'exceljs';
import type { LembarLaporan } from './lembar.js';

const MEREK = 'FFD52B39';
const KELOMPOK = 'FFEFF3F1';
const KUNING = 'FFFFF7D6';
export const FORMAT_RUPIAH = '#,##0;[Red]-#,##0';
export const FORMAT_PERSEN = '0.0%';

export async function laporanXlsx(l: LembarLaporan): Promise<Buffer> {
  const buku = new ExcelJS.Workbook();
  buku.creator = 'HiBudget';
  const s = buku.addWorksheet(l.judul.replace(/[*?:\\/[\]]/g, '-').slice(0, 31), {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  s.addRow([l.judul]).font = { bold: true, size: 14 };
  s.addRow([l.subjudul]).font = { color: { argb: 'FF666666' } };
  let lebar = 1;
  for (const b of l.bagian) {
    s.addRow([]);
    if (b.judul) s.addRow([b.judul]).font = { bold: true };
    const kepala = s.addRow(b.kolom);
    kepala.eachCell((c, i) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MEREK } };
      c.alignment = { horizontal: i > b.kolomLabel ? 'right' : 'left' };
    });
    lebar = Math.max(lebar, b.kolom.length);
    for (const r of b.baris) {
      const baris = s.addRow(
        r.sel.map((c) => (c === null ? '—' : typeof c === 'string' ? c : 'rp' in c ? c.rp : c.pct)),
      );
      baris.eachCell({ includeEmpty: true }, (c, i) => {
        const nilai = r.sel[i - 1];
        if (nilai && typeof nilai === 'object') {
          c.numFmt = 'rp' in nilai ? FORMAT_RUPIAH : FORMAT_PERSEN;
          c.alignment = { horizontal: 'right' };
        } else if (i > b.kolomLabel) c.alignment = { horizontal: 'right' };
        if (r.jenis === 'sorot')
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: KUNING } };
        if (r.jenis === 'bagian' || r.jenis === 'jumlah') {
          c.font = { bold: true };
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: KELOMPOK } };
        }
      });
    }
  }
  s.addRow([]);
  for (const c of l.catatan) s.addRow([c]).font = { italic: true, color: { argb: 'FF666666' } };
  s.getColumn(1).width = 44;
  for (let i = 2; i <= lebar; i++) s.getColumn(i).width = i <= 2 ? 22 : 15;
  return Buffer.from(await buku.xlsx.writeBuffer());
}
