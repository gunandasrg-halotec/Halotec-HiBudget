/** Uji komponen dasar US-04 — perilaku, bukan gaya (SRS-T03). */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tombol } from './Tombol';
import { Kartu, KepalaKartu, IsiKartu } from './Kartu';
import { Cip } from './Cip';
import { Catatan } from './Catatan';
import { Kpi } from './Kpi';
import { Tab } from './Tab';
import { Segmen } from './Segmen';
import { BilahKemajuan } from './BilahKemajuan';
import { Bidang, Isian } from './BidangIsian';
import { Modal } from './Modal';
import { PenyediaToast, useToast } from './Toast';
import { Baris, BungkusTabel, Tabel } from './Tabel';
import { gabung } from './kelas';

describe('gabung', () => {
  it('membuang nilai kosong', () => {
    expect(gabung('a', false, undefined, 'b')).toBe('a b');
  });
});

describe('Tombol', () => {
  it('memanggil penangan klik', async () => {
    const klik = vi.fn();
    render(<Tombol onClick={klik}>Simpan</Tombol>);
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(klik).toHaveBeenCalledOnce();
  });

  it('tidak dapat diklik saat nonaktif', async () => {
    const klik = vi.fn();
    render(
      <Tombol disabled onClick={klik}>
        Simpan
      </Tombol>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(klik).not.toHaveBeenCalled();
  });

  it('bertipe button agar tidak mengirim borang tanpa sengaja', () => {
    render(<Tombol>Batal</Tombol>);
    expect(screen.getByRole('button', { name: 'Batal' })).toHaveAttribute('type', 'button');
  });

  it('memakai warna merek pada ragam utama', () => {
    render(<Tombol ragam="utama">Simpan</Tombol>);
    expect(screen.getByRole('button', { name: 'Simpan' }).className).toContain('bg-merek');
  });
});

describe('Kartu', () => {
  it('menampilkan judul, aksi, dan isi', () => {
    render(
      <Kartu>
        <KepalaKartu judul="Pendapatan" aksi={<Cip ragam="ok">Disetujui</Cip>} />
        <IsiKartu>Isi kartu</IsiKartu>
      </Kartu>,
    );
    expect(screen.getByText('Pendapatan')).toBeInTheDocument();
    expect(screen.getByText('Disetujui')).toBeInTheDocument();
    expect(screen.getByText('Isi kartu')).toBeInTheDocument();
  });
});

describe('Catatan', () => {
  it('menandai dirinya sebagai catatan', () => {
    render(<Catatan ragam="ingat">Periode terkunci</Catatan>);
    expect(screen.getByRole('note')).toHaveTextContent('Periode terkunci');
  });
});

describe('Kpi', () => {
  it('menampilkan label, nilai, dan keterangan', () => {
    render(<Kpi label="Realisasi" nilai="25.602 jt" keterangan="86,5% dari anggaran" />);
    expect(screen.getByText('Realisasi')).toBeInTheDocument();
    expect(screen.getByText('25.602 jt')).toBeInTheDocument();
    expect(screen.getByText('86,5% dari anggaran')).toBeInTheDocument();
  });

  it('mewarnai nilai negatif dengan warna bahaya', () => {
    render(<Kpi label="Selisih" nilai="-1.200 jt" negatif />);
    expect(screen.getByText('-1.200 jt').className).toContain('text-bahaya');
  });
});

describe('Tab', () => {
  it('menandai tab aktif dan melaporkan pilihan baru', async () => {
    const pilih = vi.fn();
    render(
      <Tab
        aktif="anggaran"
        onPilih={pilih}
        item={[
          { kunci: 'anggaran', label: 'Anggaran' },
          { kunci: 'realisasi', label: 'Realisasi' },
        ]}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Anggaran' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Realisasi' }));
    expect(pilih).toHaveBeenCalledWith('realisasi');
  });
});

describe('Segmen', () => {
  it('menandai segmen aktif dengan aria-pressed', async () => {
    const pilih = vi.fn();
    render(
      <Segmen
        aria-label="Satuan"
        aktif="rp"
        onPilih={pilih}
        item={[
          { kunci: 'rp', label: 'Rupiah' },
          { kunci: 'juta', label: 'Juta' },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Rupiah' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Juta' }));
    expect(pilih).toHaveBeenCalledWith('juta');
  });
});

describe('BilahKemajuan', () => {
  it('memangkas nilai di luar rentang 0–100', () => {
    render(<BilahKemajuan persen={135} label="Serapan" />);
    expect(screen.getByRole('progressbar', { name: 'Serapan' })).toHaveAttribute(
      'aria-valuenow',
      '100',
    );
  });
});

describe('Bidang', () => {
  it('menghubungkan label dengan isian', async () => {
    render(<Bidang label="Nama akun">{(p) => <Isian {...p} />}</Bidang>);
    const isian = screen.getByLabelText('Nama akun');
    await userEvent.type(isian, 'BPA');
    expect(isian).toHaveValue('BPA');
  });

  it('menandai galat dan menampilkannya', () => {
    render(
      <Bidang label="Lokasi" galat="Lokasi wajib dipilih.">
        {(p) => <Isian {...p} />}
      </Bidang>,
    );
    const isian = screen.getByLabelText('Lokasi');
    expect(isian).toHaveAttribute('aria-invalid', 'true');
    expect(isian).toHaveAccessibleDescription('Lokasi wajib dipilih.');
  });
});

describe('Modal', () => {
  it('tidak menggambar apa pun saat tertutup', () => {
    render(
      <Modal terbuka={false} judul="Dialog" onTutup={vi.fn()}>
        isi
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ditutup dengan tombol Esc', async () => {
    const tutup = vi.fn();
    render(
      <Modal terbuka judul="Dialog" onTutup={tutup}>
        isi
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'Dialog' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(tutup).toHaveBeenCalledOnce();
  });
});

function TombolToast() {
  const { tampilkan } = useToast();
  return <Tombol onClick={() => tampilkan('Tersimpan.')}>Simpan</Tombol>;
}

describe('Toast', () => {
  it('menampilkan pesan setelah dipanggil', async () => {
    render(
      <PenyediaToast>
        <TombolToast />
      </PenyediaToast>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText('Tersimpan.')).toBeInTheDocument();
  });
});

describe('Tabel', () => {
  it('memberi kelas khusus pada baris jumlah dan bagian', () => {
    render(
      <BungkusTabel>
        <Tabel>
          <tbody>
            <Baris ragam="bagian" data-testid="bagian">
              <td>Pendapatan</td>
            </Baris>
            <Baris ragam="jumlah" data-testid="jumlah">
              <td>Jumlah</td>
            </Baris>
          </tbody>
        </Tabel>
      </BungkusTabel>,
    );
    expect(screen.getByTestId('bagian')).toHaveClass('bagian');
    expect(screen.getByTestId('jumlah')).toHaveClass('jumlah');
  });
});
