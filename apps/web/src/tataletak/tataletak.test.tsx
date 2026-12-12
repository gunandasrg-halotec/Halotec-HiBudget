/** Uji kerangka tata letak US-05: menu mengikuti hak akses dan jalur aktif. */
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PenyediaSesi, inisial } from './sesi';
import { TataLetak } from './TataLetak';
import { MENU, cariMenu, menuAwal, menuUntuk } from './navigasi';
import type { KodePeran } from '@hibudget/shared';

function gambar(peran: KodePeran = 'dir') {
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={klien}>
      <PenyediaSesi peranAwal={peran}>
        <TataLetak />
      </PenyediaSesi>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.location.hash = '';
});

describe('navigasi', () => {
  it('Direktur melihat seluruh menu (Super User, K-31)', () => {
    expect(menuUntuk('dir')).toHaveLength(MENU.length);
  });

  it('Staff Finance Medan hanya melihat menu penganggaran dan dasbor', () => {
    const kunci = menuUntuk('staff_mdn').map((m) => m.kunci);
    expect(kunci).toEqual(['dasbor', 'tahunan', 'kas']);
  });

  it('Admin tidak melihat layar penganggaran maupun persetujuan', () => {
    const kunci = menuUntuk('admin').map((m) => m.kunci);
    expect(kunci).not.toContain('tahunan');
    expect(kunci).not.toContain('setuju');
    expect(kunci).toEqual(['dasbor', 'akun', 'tahun', 'sync', 'user', 'audit']);
  });

  it('menu awal tiap peran adalah menu pertama yang boleh dilihatnya', () => {
    expect(menuAwal('admin').kunci).toBe('dasbor');
    expect(menuAwal('ama').kunci).toBe('dasbor');
  });

  it('setiap menu menyebut cerita pembangunnya', () => {
    expect(MENU.every((m) => /^US-\d+$/.test(m.cerita))).toBe(true);
  });

  it('kunci menu tidak kembar', () => {
    expect(new Set(MENU.map((m) => m.kunci)).size).toBe(MENU.length);
  });

  it('cariMenu mengembalikan undefined untuk jalur asing', () => {
    expect(cariMenu('tidak-ada')).toBeUndefined();
  });
});

describe('inisial', () => {
  it('mengambil dua huruf pertama tanpa penanda contoh', () => {
    expect(inisial('Asisten Manajer Finance (contoh)')).toBe('AM');
    expect(inisial('Direktur (contoh)')).toBe('D');
  });
});

describe('TataLetak', () => {
  it('menampilkan menu samping sesuai peran', () => {
    gambar('staff_jkt');
    const menu = screen.getByRole('navigation', { name: 'Menu utama' });
    expect(within(menu).getByRole('link', { name: 'Anggaran Kas Mingguan' })).toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Log Audit' })).not.toBeInTheDocument();
  });

  it('membuka Dasbor saat jalur kosong dan menandainya sebagai halaman aktif', () => {
    gambar('dir');
    expect(screen.getByRole('link', { name: 'Dasbor' })).toHaveAttribute('aria-current', 'page');
  });

  it('berpindah layar saat menu diklik', async () => {
    gambar('dir');
    await userEvent.click(screen.getByRole('link', { name: 'Log Audit' }));
    expect(screen.getByRole('heading', { name: 'Log Audit' })).toBeInTheDocument();
    expect(screen.getByText(/US-12/)).toBeInTheDocument();
  });

  it('mengalihkan jalur yang tidak boleh dilihat ke menu pertama peran itu', async () => {
    window.location.hash = '#/audit';
    gambar('staff_mdn');
    expect(await screen.findByRole('heading', { name: 'Dasbor' })).toBeInTheDocument();
  });

  it('menampilkan tahun anggaran dan lencana status Jurnal', () => {
    gambar('dir');
    expect(screen.getByText('Tahun anggaran 2027')).toBeInTheDocument();
    expect(screen.getByText(/^Jurnal:/)).toBeInTheDocument();
  });

  it('mengganti menu ketika peran yang diperagakan diganti', async () => {
    gambar('dir');
    expect(screen.getByRole('link', { name: 'Log Audit' })).toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Peran yang diperagakan' }),
      'staff_mdn',
    );
    expect(screen.queryByRole('link', { name: 'Log Audit' })).not.toBeInTheDocument();
  });
});
