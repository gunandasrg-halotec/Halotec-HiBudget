/** Ekspor lembar anggaran kas ke PDF A4 lanskap dengan kolom tanda tangan (US-46, API-26, FR-23, K-22). */
import PDFDocument from 'pdfkit';
import type { Lembar } from './ekspor.js';

const LEBAR = [170, 130, 52, 52, 52, 52, 58, 82, 52];
const MARGIN = 30;
const TINGGI_BARIS = 15;

export function lembarPdf(l: Lembar): Promise<Buffer> {
  return new Promise((selesai, gagal) => {
    const dok = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: MARGIN,
      info: { Title: l.judul },
    });
    const potongan: Buffer[] = [];
    dok.on('data', (p: Buffer) => potongan.push(p));
    dok.on('end', () => selesai(Buffer.concat(potongan)));
    dok.on('error', gagal);

    const bawah = dok.page.height - MARGIN - 110;
    const gambarBaris = (
      sel: string[],
      y: number,
      gaya: { tebal?: boolean; latar?: string; putih?: boolean },
    ) => {
      let x = MARGIN;
      if (gaya.latar)
        dok
          .rect(
            x,
            y - 2,
            LEBAR.reduce((a, b) => a + b, 0),
            TINGGI_BARIS,
          )
          .fill(gaya.latar);
      dok
        .fillColor(gaya.putih ? '#ffffff' : '#222222')
        .font(gaya.tebal ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(7.5);
      sel.forEach((t, i) => {
        dok.text(t, x + 2, y, {
          width: LEBAR[i]! - 4,
          height: TINGGI_BARIS,
          lineBreak: false,
          ellipsis: true,
          align: i > 1 ? 'right' : 'left',
        });
        x += LEBAR[i]!;
      });
    };

    let y = MARGIN;
    dok.fillColor('#222222').font('Helvetica-Bold').fontSize(14).text(l.judul, MARGIN, y);
    y += 20;
    dok.font('Helvetica').fontSize(8).fillColor('#666666').text(l.subjudul, MARGIN, y);
    y += 18;
    const kepala = () => {
      gambarBaris(l.kolom, y, { tebal: true, latar: '#D52B39', putih: true });
      y += TINGGI_BARIS + 1;
    };
    kepala();
    for (const b of l.baris) {
      if (y > bawah) {
        dok.addPage();
        y = MARGIN;
        kepala();
      }
      const latar = b.jenis === 'sorot' ? '#FFF7D6' : b.jenis === 'baris' ? undefined : '#EFF3F1';
      gambarBaris(b.sel, y, { tebal: b.jenis !== 'baris' && b.jenis !== 'sorot', latar });
      y += TINGGI_BARIS;
    }
    y += 6;
    dok.font('Helvetica-Oblique').fontSize(7).fillColor('#666666');
    for (const c of l.catatan) {
      dok.text(c, MARGIN, y, { width: 700 });
      y += 10;
    }
    // Blok tanda tangan (K-22) — pindah halaman bila tidak muat.
    if (y > dok.page.height - MARGIN - 90) {
      dok.addPage();
      y = MARGIN;
    }
    y += 14;
    const lebarKolom = 200;
    l.tandaTangan.forEach((t, i) => {
      const x = MARGIN + i * (lebarKolom + 40);
      dok
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#666666')
        .text(t.jabatan, x, y, { width: lebarKolom });
      dok
        .moveTo(x, y + 50)
        .lineTo(x + lebarKolom, y + 50)
        .strokeColor('#888888')
        .stroke();
      dok
        .font('Helvetica-Bold')
        .fillColor('#222222')
        .text(t.peran, x, y + 54, { width: lebarKolom });
    });
    dok.end();
  });
}
