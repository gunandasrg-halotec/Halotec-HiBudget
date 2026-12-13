/** Ekspor lembar anggaran kas ke XLSX (US-46, API-26, FR-23, K-22). */
import ExcelJS from 'exceljs';
import type { Lembar } from './ekspor.js';

const KUNING = 'FFFFF7D6';
const KELOMPOK = 'FFEFF3F1';
const MEREK = 'FFD52B39';

export async function lembarXlsx(l: Lembar): Promise<Buffer> {
  const buku = new ExcelJS.Workbook();
  buku.creator = 'HiBudget';
  const s = buku.addWorksheet(l.judul.slice(0, 31), {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  s.columns = [{ width: 46 }, { width: 44 }, ...Array.from({ length: 7 }, () => ({ width: 14 }))];
  s.addRow([l.judul]).font = { bold: true, size: 14 };
  s.addRow([l.subjudul]).font = { color: { argb: 'FF666666' } };
  s.addRow([]);
  const kepala = s.addRow(l.kolom);
  kepala.eachCell((c, i) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MEREK } };
    c.alignment = { horizontal: i > 2 ? 'right' : 'left' };
  });
  for (const b of l.baris) {
    const r = s.addRow(b.sel);
    r.eachCell({ includeEmpty: true }, (c, i) => {
      if (i > 2) c.alignment = { horizontal: 'right' };
      if (b.jenis === 'sorot')
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: KUNING } };
      if (b.jenis === 'grup' || b.jenis === 'bagian' || b.jenis === 'jumlah') {
        c.font = { bold: true };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: KELOMPOK } };
      }
    });
  }
  s.addRow([]);
  for (const c of l.catatan) s.addRow([c]).font = { italic: true, color: { argb: 'FF666666' } };
  s.addRow([]);
  s.addRow([]);
  const jabatan = s.addRow(['', ...l.tandaTangan.map((t) => t.jabatan)]);
  jabatan.font = { color: { argb: 'FF666666' } };
  for (let i = 0; i < 4; i++) s.addRow([]);
  s.addRow(['', ...l.tandaTangan.map((t) => `( ${t.peran} )`)]).font = { bold: true };
  s.views = [{ state: 'frozen', ySplit: 4, xSplit: 1 }];
  return Buffer.from(await buku.xlsx.writeBuffer());
}
