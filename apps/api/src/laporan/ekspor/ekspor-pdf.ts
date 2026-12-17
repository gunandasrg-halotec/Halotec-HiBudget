/** Render `LembarLaporan` ke PDF A4 lanskap; angka Rupiah utuh seperti layar (US-60, FR-42). */
import PDFDocument from 'pdfkit';
import { teksSel, type LembarLaporan } from './lembar.js';

const MARGIN = 28;
const TINGGI = 13;

export function laporanPdf(l: LembarLaporan): Promise<Buffer> {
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
    const lebarTotal = dok.page.width - 2 * MARGIN;
    const bawah = dok.page.height - MARGIN - 20;
    let y = MARGIN;

    dok.fillColor('#222222').font('Helvetica-Bold').fontSize(13).text(l.judul, MARGIN, y);
    y += 18;
    dok.font('Helvetica').fontSize(8).fillColor('#666666').text(l.subjudul, MARGIN, y);
    y += 16;

    for (const b of l.bagian) {
      const n = b.kolom.length;
      const lebarLabel = Math.min(lebarTotal * 0.3, 190);
      const lebarAngka = (lebarTotal - lebarLabel * b.kolomLabel) / Math.max(1, n - b.kolomLabel);
      const lebarKolom = (i: number) => (i < b.kolomLabel ? lebarLabel : lebarAngka);
      // Rupiah utuh lebih lebar daripada juta: kecilkan huruf bila angka terpanjang tak muat.
      dok.font('Helvetica-Bold');
      const terpanjang = Math.max(
        1,
        ...b.baris.flatMap((r) =>
          r.sel.slice(b.kolomLabel).map((c) => dok.fontSize(1).widthOfString(teksSel(c))),
        ),
      );
      const ukuran = Math.max(
        4,
        Math.min(n > 10 ? 6 : 7.5, Math.floor(((lebarAngka - 4) / terpanjang) * 10) / 10),
      );
      const gambar = (
        sel: string[],
        gaya: { tebal?: boolean; latar?: string; putih?: boolean },
      ) => {
        let x = MARGIN;
        if (gaya.latar) dok.rect(x, y - 2, lebarTotal, TINGGI).fill(gaya.latar);
        dok
          .fillColor(gaya.putih ? '#ffffff' : '#222222')
          .font(gaya.tebal ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(ukuran);
        sel.forEach((t, i) => {
          dok.text(t, x + 2, y, {
            width: lebarKolom(i) - 4,
            height: TINGGI,
            lineBreak: false,
            ellipsis: true,
            align: i < b.kolomLabel ? 'left' : 'right',
          });
          x += lebarKolom(i);
        });
        y += TINGGI;
      };
      if (y + 3 * TINGGI > bawah) {
        dok.addPage();
        y = MARGIN;
      }
      if (b.judul) {
        dok.font('Helvetica-Bold').fontSize(9).fillColor('#222222').text(b.judul, MARGIN, y);
        y += 14;
      }
      gambar(b.kolom, { tebal: true, latar: '#D52B39', putih: true });
      for (const r of b.baris) {
        if (y > bawah) {
          dok.addPage();
          y = MARGIN;
          gambar(b.kolom, { tebal: true, latar: '#D52B39', putih: true });
        }
        gambar(r.sel.map(teksSel), {
          tebal: r.jenis === 'bagian' || r.jenis === 'jumlah',
          latar: r.jenis === 'sorot' ? '#FFF7D6' : r.jenis === 'baris' ? undefined : '#EFF3F1',
        });
      }
      y += 10;
    }
    dok.font('Helvetica-Oblique').fontSize(7).fillColor('#666666');
    for (const c of l.catatan) {
      if (y > bawah) {
        dok.addPage();
        y = MARGIN;
        dok.font('Helvetica-Oblique').fontSize(7).fillColor('#666666');
      }
      dok.text(c, MARGIN, y, { width: lebarTotal });
      y += dok.heightOfString(c, { width: lebarTotal }) + 2;
    }
    dok.end();
  });
}
