import { describe, expect, it } from 'vitest';
import { namaBerkas, susunLembar } from './ekspor.js';
import type { RincianAnggaranKas } from './tipe.js';

const rinci = (sisa: Partial<RincianAnggaranKas> = {}): RincianAnggaranKas => ({
  id: 'k',
  year: 2027,
  month: 1,
  status: 'disetujui',
  statusTampil: 'Disetujui',
  persetujuan: { gaf: null, dir: null },
  diajukan: null,
  catatanTolak: null,
  catatanBukaKembali: null,
  hak: { ajukan: false, setujui: false, tutup: false, bukaKembali: false },
  bolehSunting: false,
  saldoAwalBulan: '1000000000.00',
  saldoAkhirBulan: '900000000.00',
  minggu: [0, 1, 2, 3].map(() => ({
    awal: '1000000000.00',
    penerimaan: '0.00',
    tersedia: '1000000000.00',
    pengeluaran: '0.00',
    akhir: '1000000000.00',
  })),
  totalPenerimaan: '0.00',
  totalPengeluaran: '100000000.00',
  totalDiLuarAnggaran: '5000000.00',
  penerimaan: [],
  pengeluaran: [
    {
      id: 'b1',
      jenis: 'pengeluaran',
      sumber: 'anggaran',
      label: 'Gaji karyawan',
      keterangan: 'Anggaran tahunan',
      akun: null,
      minggu: ['0.00', '0.00', '0.00', '100000000.00'],
      total: '100000000.00',
      dariKasTahunan: '90000000.00',
      selisih: '10000000.00',
      diLuarAnggaran: false,
      dapatDihapus: false,
    },
    {
      id: 'b2',
      jenis: 'pengeluaran',
      sumber: 'manual',
      label: 'Kas cadangan',
      keterangan: 'Manual',
      akun: null,
      minggu: ['5000000.00', '0.00', '0.00', '0.00'],
      total: '5000000.00',
      dariKasTahunan: null,
      selisih: null,
      diLuarAnggaran: true,
      dapatDihapus: true,
    },
  ],
  ...sisa,
});

describe('lembar ekspor kas bulanan (US-46)', () => {
  it('nama berkas memakai tahun dan bulan dua digit', () => {
    expect(namaBerkas(2027, 3, 'pdf')).toBe('anggaran-kas-2027-03.pdf');
  });

  it('judul, status, dan tanda tangan GAF Manajer (K-22)', () => {
    const l = susunLembar(rinci(), new Date('2027-01-05T03:00:00Z'));
    expect(l.judul).toBe('Anggaran Kas Januari 2027');
    expect(l.subjudul).toContain('Status: Disetujui');
    expect(l.tandaTangan.map((t) => t.peran)).toContain('GAF Manajer');
  });

  it('isi sama dengan layar: urutan bagian, Rupiah utuh, selisih, di luar anggaran', () => {
    const l = susunLembar(rinci(), new Date());
    const uraian = l.baris.map((b) => b.sel[0]);
    expect(uraian).toEqual([
      'A. SALDO AWAL',
      'B. PENERIMAAN',
      'TOTAL PENERIMAAN',
      'C. TOTAL KAS TERSEDIA',
      'D. PENGELUARAN',
      'Gaji karyawan',
      'Kas cadangan (di luar anggaran)',
      'TOTAL PENGELUARAN',
      'E. SALDO AKHIR',
    ]);
    const gaji = l.baris.find((b) => b.sel[0] === 'Gaji karyawan')!;
    expect(gaji.jenis).toBe('sorot');
    expect(gaji.sel.slice(2)).toEqual([
      '0',
      '0',
      '0',
      '100.000.000',
      '100.000.000',
      '90.000.000',
      '10.000.000',
    ]);
    expect(l.baris.every((b) => b.sel.length === l.kolom.length)).toBe(true);
  });
});
