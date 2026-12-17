/** Uji tab Kas Tahunan (US-35, FR-14d…FR-14g, RUL-07…RUL-10). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, kasTahunanKosong, profil } from './uji-bantu';

const dok: RingkasanAnggaranTahunan = {
  id: 'd-1',
  year: 2027,
  version: 1,
  status: 'draf',
  statusTampil: 'draf',
  persetujuan: { gaf: null, dir: null },
  diajukan: null,
  ditutup: null,
  catatanBukaKembali: null,
  catatanTolak: null,
  hak: { isi: true, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
  cakupan: 'all',
};

const bulan = (jan: string) => [jan, ...Array.from({ length: 11 }, () => '0.00')];

function kas(bolehIsi: boolean) {
  const dasar = kasTahunanKosong({ bolehIsi });
  dasar.saldoAwalTahun = { nilai: '1000000000.00', keterangan: 'Saldo bank akhir Des 2026' };
  dasar.saldoAwal = Array.from({ length: 12 }, (_, i) =>
    i === 0 ? '1000000000.00' : '1250000000.00',
  );
  dasar.saldoAkhir = Array.from({ length: 12 }, () => '1250000000.00');
  dasar.bagian[0] = {
    ...dasar.bagian[0]!,
    label: 'B1. Penagihan piutang awal tahun — invoice terbit sebelum 2027',
    sumber: 'jurnal',
    keterangan: 'Piutang terbuka 31 Des 2026 · jadwal tagih disunting',
    bulan: bulan('300000000.00'),
    total: '300000000.00',
    baris: [
      {
        id: 'l-1',
        label: 'PT Pelanggan A',
        sumber: 'jurnal',
        keterangan: 'Jurnal',
        dapatDiisi: true,
        dapatDihapus: false,
        refType: null,
        refId: null,
        bulan: bulan('300000000.00'),
        total: '300000000.00',
      },
    ],
  };
  dasar.penerimaan = { bulan: bulan('300000000.00'), total: '300000000.00' };
  dasar.saldoTerendah = { bulan: 1, nilai: '1250000000.00' };
  return dasar;
}

afterEach(() => vi.restoreAllMocks());

async function buka(peran: string, bolehIsi: boolean) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  const ambil = vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kas(bolehIsi));
  gambarLayar('tahunan', profil({ peran: [peran] }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Kas Tahunan' }));
  await screen.findByText('A. SALDO AWAL KAS');
  return ambil;
}

describe('Tab Kas Tahunan', () => {
  it('menampilkan susunan A–F, memo, dan penanda sumber', async () => {
    const ambil = await buka('gaf', false);
    expect(ambil).toHaveBeenCalledWith(2027);
    for (const t of [
      'B. PENERIMAAN KAS',
      'TOTAL PENERIMAAN',
      'C. TOTAL KAS TERSEDIA (A + B)',
      'D. PENGELUARAN KAS',
      'TOTAL PENGELUARAN',
      'E. SURPLUS (DEFISIT) KAS',
      'F. SALDO AKHIR KAS',
      'MEMO — BAWAAN KE TAHUN BERIKUTNYA',
    ]) {
      expect(screen.getByText(t)).toBeInTheDocument();
    }
    const a = screen.getByText('A. SALDO AWAL KAS').closest('tr')!;
    expect(within(a).getByText('JURNAL')).toBeInTheDocument();
    expect(within(a).getByText('1.000.000.000')).toBeInTheDocument();
    expect(screen.queryByText('Pengisian anggaran kas tahunan.')).not.toBeInTheDocument();
    expect(screen.getByText(/Saldo kas terendah pada/)).toHaveTextContent(
      'Januari Rp 1.250.000.000',
    );
  });

  it('membuka rincian bagian; sel terkunci tanpa hak isi', async () => {
    await buka('gaf', false);
    await userEvent.click(screen.getByRole('button', { name: /B1\. Penagihan piutang/ }));
    expect(screen.getByText('PT Pelanggan A')).toBeInTheDocument();
    expect(screen.getByLabelText('PT Pelanggan A Jan')).toBeDisabled();
  });

  it('AMF mengisi jadwal B1 dalam juta; disimpan sebagai rupiah lewat API-19', async () => {
    await buka('amf', true);
    expect(screen.getByText('Pengisian anggaran kas tahunan.')).toBeInTheDocument();
    const ubah = vi.spyOn(api, 'ubahJadwalKas').mockResolvedValue({ diubah: 1 });
    await userEvent.click(screen.getByRole('button', { name: /B1\. Penagihan piutang/ }));
    const sel = screen.getByLabelText('PT Pelanggan A Feb');
    await userEvent.clear(sel);
    await userEvent.type(sel, '12.500.000{Enter}');
    expect(ubah).toHaveBeenCalledWith(2027, [{ lineId: 'l-1', month: 2, amount: '12500000.00' }]);
  });
});
