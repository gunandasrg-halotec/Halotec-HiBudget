/** Uji rencana invoice B2 pada tab Kas Tahunan (US-37, FR-14e, RUL-12, API-20). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { KelompokKas, RingkasanAnggaranTahunan } from '../api';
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

const nol = Array.from({ length: 12 }, () => '0.00');
const april = nol.map((v, i) => (i === 3 ? '300000000.00' : v));

const kontrak: KelompokKas = {
  kunci: 'contracted',
  label: 'Berkontrak',
  keterangan:
    'Anggaran pendapatan 500.000.000 · nilai invoice direncanakan 300.000.000 · selisih -200.000.000',
  rekonsiliasi: {
    kategori: 'contracted',
    anggaran: '500000000.00',
    rencana: '300000000.00',
    selisih: '-200000000.00',
  },
  pilihanProyek: [{ id: 'pt-1', kode: 'P-27-01', nama: 'Autogate Terminal K' }],
  bulan: april,
  total: '300000000.00',
  baris: [
    {
      id: 'l-inv',
      label: 'HI.100 · Autogate Terminal K',
      sumber: 'manual',
      keterangan: 'Rencana invoice · nilai 300.000.000 · terbit Mar 2027',
      dapatDiisi: true,
      dapatDihapus: false,
      refType: 'planned_invoice',
      refId: 'inv-1',
      bulan: april,
      total: '300000000.00',
    },
  ],
};

const leads: KelompokKas = {
  kunci: 'leads',
  label: 'Leads',
  keterangan: 'Anggaran pendapatan 0 · nilai invoice direncanakan 0 ✓',
  rekonsiliasi: { kategori: 'leads', anggaran: '0.00', rencana: '0.00', selisih: '0.00' },
  pilihanProyek: [],
  bulan: nol,
  total: '0.00',
  baris: [],
};

function kas(bolehIsi: boolean) {
  const d = kasTahunanKosong({ bolehIsi });
  d.bagian[1] = {
    ...d.bagian[1]!,
    label: 'B2. Penagihan invoice tahun berjalan (2027) — per invoice',
    sumber: 'manual',
    kelompok: [kontrak, leads],
    bulan: april,
    total: '300000000.00',
  };
  return d;
}

afterEach(() => vi.restoreAllMocks());

async function buka(peran: string, bolehIsi: boolean) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kas(bolehIsi));
  gambarLayar('tahunan', profil({ peran: [peran] }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Kas Tahunan' }));
  await userEvent.click(await screen.findByRole('button', { name: /B2\. Penagihan invoice/ }));
}

describe('Kas Tahunan — rencana invoice B2', () => {
  it('kelompok per kategori dengan kotak warna dan selisih RUL-12; GAF tanpa tautan', async () => {
    await buka('gaf', false);
    const g = screen.getByRole('button', { name: /Berkontrak/ }).closest('tr')!;
    expect(g.querySelector('[data-kategori="contracted"]')).not.toBeNull();
    expect(within(g).getByText(/selisih -200.000.000/)).toBeInTheDocument();
    expect(within(g).getByText('ANGGARAN')).toBeInTheDocument();
    expect(screen.getByText(/nilai invoice direncanakan 0 ✓/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ rencana invoice' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Berkontrak/ }));
    expect(screen.getByText('HI.100 · Autogate Terminal K')).toBeInTheDocument();
    expect(
      screen.getByText('Rencana invoice · nilai 300.000.000 · terbit Mar 2027'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hapus rencana invoice/ })).not.toBeInTheDocument();
  });

  it('AMF menambah rencana invoice lewat modal (nilai juta → rupiah)', async () => {
    await buka('amf', true);
    const tambah = vi.spyOn(api, 'tambahRencanaInvoice').mockResolvedValue({
      id: 'inv-2',
      category: 'contracted',
      number: 'HI.200',
      issueMonth: 5,
      amount: '200000000.00',
      projectYearId: 'pt-1',
      lineId: 'l-2',
      bulan: nol,
    });
    const g = screen.getByRole('button', { name: /Berkontrak/ }).closest('tr')!;
    await userEvent.click(within(g).getByRole('button', { name: '+ rencana invoice' }));
    const modal = screen.getByRole('dialog', {
      name: 'Tambah rencana invoice — Berkontrak (Contracted Work)',
    });
    await userEvent.click(within(modal).getByRole('button', { name: 'Simpan' }));
    expect(within(modal).getByText('Nomor invoice wajib diisi')).toBeInTheDocument();

    await userEvent.type(within(modal).getByLabelText('Nomor invoice'), 'HI.200');
    await userEvent.selectOptions(within(modal).getByLabelText('Proyek (opsional)'), 'pt-1');
    await userEvent.selectOptions(within(modal).getByLabelText('Bulan terbit'), '5');
    await userEvent.type(within(modal).getByLabelText('Nilai invoice (Rp)'), '200.000.000');
    await userEvent.click(within(modal).getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith(2027, {
      category: 'contracted',
      number: 'HI.200',
      issueMonth: 5,
      amount: '200000000.00',
      projectYearId: 'pt-1',
    });
    expect(await screen.findByText('Rencana invoice ditambahkan')).toBeInTheDocument();
  });

  it('AMF menghapus rencana invoice setelah konfirmasi', async () => {
    await buka('amf', true);
    const hapus = vi.spyOn(api, 'hapusRencanaInvoice').mockResolvedValue(undefined);
    await userEvent.click(screen.getByRole('button', { name: /Berkontrak/ }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Hapus rencana invoice HI.100 · Autogate Terminal K' }),
    );
    const modal = screen.getByRole('dialog', { name: 'Hapus rencana invoice' });
    expect(within(modal).getByText('Rp 300.000.000')).toBeInTheDocument();
    await userEvent.click(within(modal).getByRole('button', { name: 'Hapus' }));
    expect(hapus).toHaveBeenCalledWith(2027, 'inv-1');
  });
});
