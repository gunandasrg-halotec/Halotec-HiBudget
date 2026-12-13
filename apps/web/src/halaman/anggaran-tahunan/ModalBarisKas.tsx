/**
 * Baris manual kas tahunan B3/D4 (US-38, FR-14e bag. 3, FR-14f bag. 4) — mockup `addCyRow`.
 *
 * `ModalBarisKas` menambah baris (uraian saja; jadwal per bulan diisi pada sel tabel lewat
 * API-19). `TombolHapusBarisKas` menghapus baris manual setelah konfirmasi.
 */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { GalatApi, hapusBarisKas, tambahBarisKas, type BarisKas } from '../../api';
import { Bidang, Isian, Modal, Tombol, useToast } from '../../komponen';

export type BagianManualKas = 'B3' | 'D4';

const JUDUL: Record<BagianManualKas, string> = {
  B3: 'Tambah baris penerimaan lain',
  D4: 'Tambah baris pajak / setoran lain',
};

const CONTOH: Record<BagianManualKas, string> = {
  B3: 'mis. Penjualan aset, pinjaman, setoran modal',
  D4: 'mis. Setoran PPh Badan',
};

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

export function ModalBarisKas({
  year,
  bagian,
  onTutup,
  onDitambah,
}: {
  year: number;
  bagian: BagianManualKas | null;
  onTutup: () => void;
  onDitambah: (bagian: BagianManualKas, baris: BarisKas) => void;
}) {
  const { tampilkan } = useToast();
  const [label, setLabel] = useState('');
  const [galat, setGalat] = useState<string | undefined>();

  const tutup = () => {
    setLabel('');
    setGalat(undefined);
    onTutup();
  };

  const mutasi = useMutation({
    mutationFn: (v: { section: BagianManualKas; label: string }) => tambahBarisKas(year, v),
    onSuccess: (baris, v) => {
      tampilkan('Baris ditambahkan');
      onDitambah(v.section, baris);
      tutup();
    },
    onError: (e) => setGalat(pesanGalat(e)),
  });

  const simpan = () => {
    if (!bagian) return;
    const isi = label.trim();
    if (!isi) {
      setGalat('Uraian wajib diisi.');
      return;
    }
    mutasi.mutate({ section: bagian, label: isi });
  };

  return (
    <Modal
      terbuka={bagian !== null}
      judul={bagian ? JUDUL[bagian] : ''}
      onTutup={tutup}
      kaki={
        <>
          <Tombol onClick={tutup}>Batal</Tombol>
          <Tombol ragam="utama" disabled={mutasi.isPending} onClick={simpan}>
            Tambah
          </Tombol>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          simpan();
        }}
      >
        <Bidang
          label="Uraian"
          galat={galat}
          petunjuk="Jadwal per bulan diisi pada tabel setelah baris ditambahkan."
        >
          {(prop) => (
            <Isian
              {...prop}
              autoFocus
              maxLength={200}
              placeholder={bagian ? CONTOH[bagian] : undefined}
              value={label}
              onChange={(e) => setLabel(e.currentTarget.value)}
            />
          )}
        </Bidang>
      </form>
    </Modal>
  );
}

export function TombolHapusBarisKas({
  year,
  baris,
  onDihapus,
}: {
  year: number;
  baris: BarisKas;
  onDihapus: () => void;
}) {
  const { tampilkan } = useToast();
  const mutasi = useMutation({
    mutationFn: (id: string) => hapusBarisKas(year, id),
    onSuccess: () => {
      tampilkan('Baris dihapus');
      onDihapus();
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  if (!baris.id) return null;
  const id = baris.id;
  return (
    <button
      type="button"
      aria-label={`Hapus baris ${baris.label}`}
      title="Hapus baris"
      disabled={mutasi.isPending}
      className="ml-1.5 cursor-pointer bg-transparent p-0 text-bahaya disabled:opacity-45"
      onClick={() => {
        if (window.confirm(`Hapus baris "${baris.label}" beserta jadwalnya?`)) mutasi.mutate(id);
      }}
    >
      ✕
    </button>
  );
}
