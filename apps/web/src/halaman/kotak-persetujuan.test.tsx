/** Uji Kotak Persetujuan, pesan dasbor, dan lencana menu (US-33, FR-24…FR-27, BR-07, SRS-S08). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { ButirKotakPersetujuan, KotakPersetujuan, RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, labaRugiKosong, profil } from './uji-bantu';

function butir(ubah: Partial<ButirKotakPersetujuan> = {}): ButirKotakPersetujuan {
  return {
    jenis: 'annual',
    year: 2027,
    month: null,
    id: 'd-1',
    judul: 'Anggaran Tahunan 2027 — v1',
    alur: 'Alur berurutan',
    status: 'diajukan',
    statusTampil: 'menunggu_gaf',
    menungguSaya: false,
    persetujuan: { gaf: null, dir: null },
    diajukan: '2026-12-13T02:00:00.000Z',
    catatanTolak: null,
    ...ubah,
  };
}

const kasFeb = (ubah: Partial<ButirKotakPersetujuan> = {}) =>
  butir({
    jenis: 'monthly_cash',
    month: 2,
    id: 'k-2',
    judul: 'Anggaran Kas Februari 2027 — v1',
    alur: 'Alur paralel',
    statusTampil: 'diajukan',
    ...ubah,
  });

function kotak(dokumen: ButirKotakPersetujuan[]): KotakPersetujuan {
  return { jumlahMenungguSaya: dokumen.filter((d) => d.menungguSaya).length, dokumen };
}

const ringkasan = { status: 'diajukan' } as RingkasanAnggaranTahunan;

afterEach(() => vi.restoreAllMocks());

describe('Kotak Persetujuan (US-33)', () => {
  it('dokumen yang menunggu pengguna terpilih otomatis', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(
      kotak([butir({ statusTampil: 'menunggu_dir' }), kasFeb({ menungguSaya: true })]),
    );
    gambarLayar('setuju', profil({ peran: ['gaf'] }));

    const baris = await screen.findAllByRole('row');
    expect(baris[1]).toHaveAttribute('aria-selected', 'true');
    expect(within(baris[1]!).getByText('menunggu Anda')).toBeInTheDocument();
    expect(screen.getAllByText('Anggaran Kas Februari 2027 — v1')).toHaveLength(2);
    expect(screen.getByText('GAF Manajer (paralel)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Setujui' })).toBeInTheDocument();

    // Klik baris lain memindahkan pilihan.
    await userEvent.click(within(baris[0]!).getByText('Anggaran Tahunan 2027 — v1'));
    expect(await screen.findByText('Tahap 2 — Direktur (setelah tahap 1)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Setujui' })).toBeNull();
    expect(screen.getByText('Tidak ada tindakan yang menunggu Anda.')).toBeInTheDocument();
  });

  it('Direktur tidak melihat tombol selama menunggu GAF Manajer (SRS-S08)', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(kotak([butir()]));
    gambarLayar('setuju', profil({ peran: ['dir'], super: true }));

    expect(
      await screen.findByText(
        'Menunggu tahap 1 (GAF Manajer). Direktur dapat menyetujui setelahnya.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Setujui' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tolak…' })).toBeNull();
    const tahap1 = screen.getByText('Tahap 1 — GAF Manajer').closest('li');
    expect(tahap1).toHaveClass('menunggu');
    expect(within(tahap1!).getByText('Menunggu keputusan')).toBeInTheDocument();
  });

  it('KPI tahunan dari laba rugi', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(
      kotak([butir({ menungguSaya: true })]),
    );
    const deret = (total: string) => ({ bulan: [], total });
    vi.spyOn(api, 'ambilLabaRugi').mockResolvedValue(
      labaRugiKosong({
        pendapatan: { akun: [], total: deret('12000000000.00') },
        hpp: { kelompok: [], total: deret('5000000000.00') },
        opex: { kelompok: [], total: deret('3000000000.00') },
        labaSebelumPajak: deret('4000000000.00'),
      }),
    );
    gambarLayar('setuju', profil({ peran: ['gaf'] }));
    expect(await screen.findByText('12 M')).toBeInTheDocument();
    expect(screen.getByText('8 M')).toBeInTheDocument();
    expect(screen.getByText('4 M')).toBeInTheDocument();
  });

  it('penolakan wajib beralasan (BR-07), lalu memanggil API', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(
      kotak([butir({ menungguSaya: true })]),
    );
    const tolak = vi.spyOn(api, 'tolakAnggaranTahunan').mockResolvedValue(ringkasan);
    gambarLayar('setuju', profil({ peran: ['gaf'] }));

    await userEvent.click(await screen.findByRole('button', { name: 'Tolak…' }));
    const dialog = screen.getByRole('dialog', { name: 'Tolak dokumen' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tolak' }));
    expect(tolak).not.toHaveBeenCalled();
    expect(within(dialog).getByText('Alasan wajib diisi')).toBeInTheDocument();

    await userEvent.type(
      within(dialog).getByLabelText('Alasan penolakan (wajib — BR-07)'),
      'Biaya terlalu tinggi.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tolak' }));
    expect(tolak).toHaveBeenCalledWith(2027, 'Biaya terlalu tinggi.');
    expect(await screen.findByText('Dokumen dikembalikan ke penyusun')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('menyetujui tahap 1 memanggil API dan menampilkan toast mockup', async () => {
    const ambil = vi
      .spyOn(api, 'ambilKotakPersetujuan')
      .mockResolvedValue(kotak([butir({ menungguSaya: true })]));
    const setujui = vi.spyOn(api, 'setujuiAnggaranTahunan').mockResolvedValue(ringkasan);
    gambarLayar('setuju', profil({ peran: ['gaf'] }));

    await userEvent.click(await screen.findByRole('button', { name: 'Setujui' }));
    expect(setujui).toHaveBeenCalledWith(2027);
    expect(await screen.findByText('Disetujui — diteruskan ke Direktur')).toBeInTheDocument();
    expect(ambil.mock.calls.length).toBeGreaterThan(1);
  });

  it('kas paralel: kursi pertama dan kedua memberi toast berbeda', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(
      kotak([kasFeb({ menungguSaya: true })]),
    );
    const setujui = vi
      .spyOn(api, 'setujuiAnggaranKas')
      .mockResolvedValueOnce({ status: 'diajukan' } as api.RingkasanAnggaranKas)
      .mockResolvedValueOnce({ status: 'disetujui' } as api.RingkasanAnggaranKas);
    gambarLayar('setuju', profil({ peran: ['dir'], super: true }));

    await userEvent.click(await screen.findByRole('button', { name: 'Setujui' }));
    expect(setujui).toHaveBeenCalledWith(2027, 2);
    expect(
      await screen.findByText('Persetujuan Anda tercatat; menunggu penyetuju lain (paralel)'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Setujui' }));
    expect(
      await screen.findByText('Kedua penyetuju sudah menyetujui — dokumen Disetujui'),
    ).toBeInTheDocument();
  });

  it('draf penyusun: catatan penolakan sebelumnya dan "Belum diajukan."', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(
      kotak([
        butir({
          status: 'draf',
          statusTampil: 'draf',
          diajukan: null,
          catatanTolak: 'Biaya marketing terlalu tinggi.',
        }),
      ]),
    );
    gambarLayar('setuju', profil({ peran: ['amf'] }));
    expect(
      await screen.findByText('Catatan penolakan sebelumnya: Biaya marketing terlalu tinggi.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Belum diajukan.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buka dokumen' })).toBeEnabled();
  });

  it('kotak kosong', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(kotak([]));
    gambarLayar('setuju', profil({ peran: ['gaf'] }));
    expect(await screen.findByText('Tidak ada dokumen.')).toBeInTheDocument();
    expect(screen.getByText('Pilih dokumen.')).toBeInTheDocument();
  });
});

describe('Jumlah di dasbor dan menu (US-33, FR-52)', () => {
  it('penyetuju melihat pesan dasbor dan lencana menu; tautan membuka kotak', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(
      kotak([butir({ menungguSaya: true }), kasFeb({ menungguSaya: true })]),
    );
    gambarLayar('dasbor', profil({ peran: ['gaf'] }));

    expect(await screen.findByText('2 dokumen menunggu persetujuan Anda.')).toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Menu utama' });
    expect(within(menu).getByRole('link', { name: /Kotak Persetujuan/ })).toHaveTextContent('2');

    await userEvent.click(screen.getByRole('link', { name: 'Buka Kotak Persetujuan →' }));
    expect(await screen.findByRole('heading', { name: 'Kotak Persetujuan' })).toBeInTheDocument();
  });

  it('tanpa dokumen menunggu: tanpa pesan dan tanpa lencana', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue(kotak([butir()]));
    gambarLayar('dasbor', profil({ peran: ['dir'], super: true }));
    expect(await screen.findByRole('heading', { name: 'Dasbor' })).toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Menu utama' });
    expect(within(menu).getByRole('link', { name: 'Kotak Persetujuan' })).toBeInTheDocument();
    expect(screen.queryByText(/menunggu persetujuan Anda/)).toBeNull();
  });

  it('Staff Finance tidak meminta kotak sama sekali', async () => {
    const ambil = vi
      .spyOn(api, 'ambilKotakPersetujuan')
      .mockResolvedValue(kotak([butir({ menungguSaya: true })]));
    gambarLayar('dasbor', profil({ peran: ['staff_mdn'], cakupan: 'medan' }));
    expect(await screen.findByRole('heading', { name: 'Dasbor' })).toBeInTheDocument();
    expect(ambil).not.toHaveBeenCalled();
  });
});
