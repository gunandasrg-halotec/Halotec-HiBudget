/** Uji layar Anggaran Kas Mingguan (US-42, FR-15, FR-23a, RUL-15, RUL-16). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import { gambarLayar, kasBulananKosong, profil } from './uji-bantu';

beforeEach(() => {
  window.location.hash = '';
});
afterEach(() => {
  vi.restoreAllMocks();
});

const baris = (sisa: Partial<api.BarisKasBulanan>): api.BarisKasBulanan => ({
  id: 'b-1',
  jenis: 'pengeluaran',
  sumber: 'anggaran',
  label: 'Gaji karyawan',
  keterangan: 'Anggaran tahunan · Bulan berjalan · minggu 4',
  akun: null,
  minggu: ['0.00', '0.00', '0.00', '120000000.00'],
  total: '120000000.00',
  dariKasTahunan: '120000000.00',
  selisih: '0.00',
  diLuarAnggaran: false,
  dapatDihapus: false,
  ...sisa,
});

describe('layar Anggaran Kas Mingguan', () => {
  it('bulan tanpa dokumen: AMF melihat tombol Buat dan membuatnya', async () => {
    const ambil = vi
      .spyOn(api, 'ambilAnggaranKas')
      .mockRejectedValueOnce(
        new api.GalatApi(404, 'ERR-04', 'Anggaran Kas Januari 2027 belum ada.'),
      );
    const buat = vi.spyOn(api, 'bangkitkanAnggaranKas').mockResolvedValue(kasBulananKosong());
    gambarLayar('kas', profil({ peran: ['amf'] }));
    expect(await screen.findByText(/belum dibuat/)).toBeInTheDocument();
    ambil.mockResolvedValue(kasBulananKosong());
    await userEvent.click(screen.getByRole('button', { name: 'Buat anggaran kas' }));
    expect(buat).toHaveBeenCalledWith(2027, 1);
  });

  it('peran lain tidak melihat tombol Buat', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockRejectedValue(new api.GalatApi(404, 'ERR-04', 'x'));
    gambarLayar('kas', profil({ peran: ['gaf'] }));
    expect(await screen.findByText(/belum dibuat/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buat anggaran kas' })).not.toBeInTheDocument();
  });

  it('menampilkan saldo berantai, baris turunan, dan selisih terhadap kas tahunan', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({
        pengeluaran: [
          baris({ total: '130000000.00', selisih: '10000000.00' }),
          baris({
            id: 'b-2',
            label: 'Kas cadangan',
            sumber: 'manual',
            dariKasTahunan: null,
            selisih: null,
            diLuarAnggaran: true,
            minggu: ['1.00', '1.00', '1.00', '1.00'],
            total: '4.00',
          }),
        ],
        totalPengeluaran: '130000004.00',
        totalDiLuarAnggaran: '4.00',
        saldoAkhirBulan: '719999996.00',
      }),
    );
    gambarLayar('kas', profil({ peran: ['amf'] }));
    expect(await screen.findByText('Gaji karyawan')).toBeInTheDocument();
    expect(screen.getByText('A. SALDO AWAL')).toBeInTheDocument();
    expect(screen.getByText('E. SALDO AKHIR')).toBeInTheDocument();
    expect(screen.getByText('di luar anggaran')).toBeInTheDocument();
    const gaji = screen.getByText('Gaji karyawan').closest('tr')!;
    expect(within(gaji).getByText('10.000.000')).toBeInTheDocument();
    // 12 tab bulan
    expect(screen.getAllByRole('tab')).toHaveLength(12);
  });

  it('catatan menurut status: diajukan menunjukkan kemajuan paralel dan tombol keputusan', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({
        status: 'diajukan',
        statusTampil: 'Diajukan',
        persetujuan: { gaf: '2027-01-01T00:00:00Z', dir: null },
        hak: { ajukan: false, setujui: true, tutup: false, bukaKembali: false },
      }),
    );
    gambarLayar('kas', profil({ peran: ['dir'], super: true }));
    expect(await screen.findByText(/Menunggu keputusan/)).toBeInTheDocument();
    expect(screen.getByText(/Paralel: GAF Manajer ✓ · Direktur …/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Setujui' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tolak' })).toBeInTheDocument();
  });

  it('dokumen disetujui: tombol Tutup; ditutup: Buka kembali khusus yang berhak', async () => {
    const ambil = vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({
        status: 'disetujui',
        statusTampil: 'Disetujui',
        hak: { ajukan: false, setujui: false, tutup: true, bukaKembali: false },
      }),
    );
    gambarLayar('kas', profil({ peran: ['gaf'] }));
    expect(
      await screen.findByRole('button', { name: 'Tutup anggaran Januari' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buka kembali' })).not.toBeInTheDocument();
    ambil.mockResolvedValue(
      kasBulananKosong({
        status: 'ditutup',
        statusTampil: 'Ditutup',
        hak: { ajukan: false, setujui: false, tutup: false, bukaKembali: true },
      }),
    );
  });

  it('draf yang dapat disunting menawarkan Bangkitkan dari kas tahunan', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(kasBulananKosong({ bolehSunting: true }));
    const bangkit = vi.spyOn(api, 'bangkitkanAnggaranKas').mockResolvedValue(kasBulananKosong());
    gambarLayar('kas', profil({ peran: ['amf'] }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Bangkitkan dari kas tahunan' }),
    );
    expect(bangkit).toHaveBeenCalledWith(2027, 1);
  });

  it('dokumen disetujui tidak menawarkan Bangkitkan', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({ bolehSunting: true, status: 'disetujui', statusTampil: 'Disetujui' }),
    );
    gambarLayar('kas', profil({ peran: ['amf'] }));
    await screen.findByText('A. SALDO AWAL');
    expect(screen.queryByRole('button', { name: 'Bangkitkan dari kas tahunan' })).toBeNull();
  });

  it('sel minggu dapat disunting AMF: nilai juta dikirim sebagai rupiah penuh (US-44)', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({ bolehSunting: true, pengeluaran: [baris({ id: 'b-9' })] }),
    );
    const ubah = vi.spyOn(api, 'ubahNilaiKas').mockResolvedValue(kasBulananKosong());
    gambarLayar('kas', profil({ peran: ['amf'] }));
    const sel = await screen.findByLabelText('Gaji karyawan Mg 2');
    await userEvent.clear(sel);
    await userEvent.type(sel, '12.500.000{Enter}');
    expect(ubah).toHaveBeenCalledWith(2027, 1, [{ lineId: 'b-9', week: 2, amount: '12500000.00' }]);
  });

  it('tanpa hak sunting sel minggu terkunci dan tombol Baris manual tidak ada', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({ bolehSunting: false, pengeluaran: [baris({})] }),
    );
    gambarLayar('kas', profil({ peran: ['gaf'] }));
    expect(await screen.findByLabelText('Gaji karyawan Mg 2')).toBeDisabled();
    expect(screen.queryByRole('button', { name: '+ Baris manual' })).toBeNull();
  });

  it('menambah baris manual lewat modal (US-44)', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(kasBulananKosong({ bolehSunting: true }));
    const tambah = vi.spyOn(api, 'tambahBarisKasBulanan').mockResolvedValue(kasBulananKosong());
    gambarLayar('kas', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: '+ Baris manual' }));
    await userEvent.type(screen.getByLabelText('Uraian'), 'Kas cadangan');
    await userEvent.type(screen.getByLabelText('Keterangan dasar'), 'Tetap');
    await userEvent.click(screen.getByRole('button', { name: 'Tambah' }));
    expect(tambah).toHaveBeenCalledWith(2027, 1, {
      jenis: 'pengeluaran',
      label: 'Kas cadangan',
      keterangan: 'Tetap',
    });
  });

  it('uraian kosong ditolak di modal tanpa memanggil API', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(kasBulananKosong({ bolehSunting: true }));
    const tambah = vi.spyOn(api, 'tambahBarisKasBulanan');
    gambarLayar('kas', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: '+ Baris manual' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tambah' }));
    expect(await screen.findByText('Uraian wajib diisi.')).toBeInTheDocument();
    expect(tambah).not.toHaveBeenCalled();
  });

  it('hanya baris manual yang punya tombol hapus', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(
      kasBulananKosong({
        bolehSunting: true,
        pengeluaran: [
          baris({}),
          baris({ id: 'b-2', label: 'Kas cadangan', sumber: 'manual', dapatDihapus: true }),
        ],
      }),
    );
    gambarLayar('kas', profil({ peran: ['amf'] }));
    await screen.findByText('Gaji karyawan');
    expect(screen.getByRole('button', { name: 'Hapus baris Kas cadangan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus baris Gaji karyawan' })).toBeNull();
  });

  it('Ekspor PDF dan Excel mengunduh lembar bulan itu (US-46)', async () => {
    vi.spyOn(api, 'ambilAnggaranKas').mockResolvedValue(kasBulananKosong());
    const ambil = vi
      .spyOn(api, 'ambilLembarKas')
      .mockResolvedValue({ blob: new Blob(['x']), nama: 'anggaran-kas-2027-01.pdf' });
    URL.createObjectURL = vi.fn(() => 'blob:uji');
    URL.revokeObjectURL = vi.fn();
    gambarLayar('kas', profil({ peran: ['gaf'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ekspor PDF' }));
    expect(ambil).toHaveBeenCalledWith(2027, 1, 'pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Ekspor Excel' }));
    expect(ambil).toHaveBeenLastCalledWith(2027, 1, 'xlsx');
  });

  it('tautan Kotak Persetujuan membuka bulan yang dimaksud', async () => {
    const ambil = vi
      .spyOn(api, 'ambilAnggaranKas')
      .mockResolvedValue(kasBulananKosong({ month: 3 }));
    gambarLayar('kas?bulan=3', profil({ peran: ['amf'] }));
    expect(await screen.findByText('A. SALDO AWAL')).toBeInTheDocument();
    expect(ambil).toHaveBeenCalledWith(2027, 3);
  });
});
