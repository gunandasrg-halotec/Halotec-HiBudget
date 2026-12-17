/** Uji tab CAPEX Anggaran Tahunan (US-22, FR-09, K-10). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { DaftarItemCapex, RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(isi = true): RingkasanAnggaranTahunan {
  return {
    id: 'd-1',
    year: 2027,
    version: 1,
    status: isi ? 'draf' : 'diajukan',
    statusTampil: isi ? 'draf' : 'menunggu_gaf',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: null,
    catatanBukaKembali: null,
    catatanTolak: null,
    hak: { isi, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
  };
}

function bulan(i: number, v: string): string[] {
  const b = Array.from({ length: 12 }, () => '0.00');
  b[i] = v;
  return b;
}

const DAFTAR: DaftarItemCapex = {
  tahun: 2027,
  dokumen: { id: 'd-1', version: 1, status: 'draf' },
  item: [
    {
      id: 'c-1',
      code: 'A-1',
      name: 'Server & storage pusat data',
      category: 'Hardware',
      bulan: bulan(2, '150000000.00'),
      total: '150000000.00',
    },
    {
      id: 'c-2',
      code: 'A-2',
      name: 'Kendaraan operasional',
      category: 'Kendaraan',
      bulan: bulan(2, '450000000.00'),
      total: '450000000.00',
    },
  ],
  total: '600000000.00',
};

async function bukaCapex(peran: string, isi = true, superUser = false) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok(isi));
  const ambil = vi.spyOn(api, 'ambilItemCapex').mockResolvedValue(DAFTAR);
  gambarLayar(
    'tahunan',
    profil({ peran: [peran] as never, super: superUser }),
    isi ? undefined : 'diajukan',
  );
  await userEvent.click(await screen.findByRole('tab', { name: 'CAPEX' }));
  await screen.findByText('Server & storage pusat data');
  return ambil;
}

afterEach(() => vi.restoreAllMocks());

describe('Tab CAPEX', () => {
  it('menampilkan item, kategori, total per item, dan TOTAL CAPEX', async () => {
    const ambil = await bukaCapex('amf');
    expect(ambil).toHaveBeenCalledWith(2027);
    expect(screen.getByText(/penyusutan tidak dihitung di HiBudget/)).toBeInTheDocument();
    expect(screen.getByText('Hardware')).toBeInTheDocument();
    const total = screen.getByText('TOTAL CAPEX').closest('tr')!;
    expect(within(total).getAllByText('600.000.000')).toHaveLength(2);
    expect(screen.getByLabelText('A-1 Mar')).toHaveValue('150.000.000');
    expect(screen.getByLabelText('A-1 Mar')).toBeEnabled();
  });

  it('mengisi sel menyimpan nilai juta sebagai rupiah', async () => {
    await bukaCapex('amf');
    const ubah = vi.spyOn(api, 'ubahNilaiCapex').mockResolvedValue({ diubah: 1 });
    const sel = screen.getByLabelText('A-2 Apr');
    await userEvent.clear(sel);
    await userEvent.type(sel, '12.500.000{Enter}');
    expect(ubah).toHaveBeenCalledWith(2027, [
      { capexItemId: 'c-2', month: 4, amount: '12500000.00' },
    ]);
  });

  it('tombol tambah membuka modal item aset yang sama', async () => {
    await bukaCapex('amf');
    const tambah = vi.spyOn(api, 'tambahItemCapex').mockResolvedValue(DAFTAR.item[0]!);
    await userEvent.click(screen.getByRole('button', { name: '+ Tambah item aset' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Tambah item aset CAPEX')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Nama item aset'), 'Genset');
    await userEvent.type(within(dialog).getByLabelText('Nilai perolehan (Rp)'), '20.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith({
      year: 2027,
      name: 'Genset',
      category: 'Hardware',
      month: 1,
      amount: '20000000.00',
    });
  });

  it('staf hanya melihat: sel terkunci, tanpa tombol tambah', async () => {
    await bukaCapex('staff_mdn');
    expect(screen.getByLabelText('A-1 Jan')).toBeDisabled();
    expect(screen.getByLabelText('A-1 Jan').closest('tr')).toHaveClass('kunci');
    expect(screen.queryByRole('button', { name: '+ Tambah item aset' })).not.toBeInTheDocument();
  });

  it('dokumen diajukan mengunci sel untuk AMF', async () => {
    await bukaCapex('amf', false);
    expect(screen.getByLabelText('A-1 Jan')).toBeDisabled();
    expect(screen.queryByRole('button', { name: '+ Tambah item aset' })).not.toBeInTheDocument();
  });
});
