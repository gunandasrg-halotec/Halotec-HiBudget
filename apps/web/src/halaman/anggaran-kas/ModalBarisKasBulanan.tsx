/**
 * Baris manual anggaran kas bulanan (US-44, FR-19, FR-21) — mockup `addKasRow`: uraian dan
 * keterangan dasar; nilai per minggu diisi pada tabel. Baris manual selalu "di luar anggaran".
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GalatApi, tambahBarisKasBulanan, type RincianAnggaranKas } from '../../api';
import { Bidang, Isian, Modal, Pilihan, Tombol, useToast } from '../../komponen';

type Jenis = 'penerimaan' | 'pengeluaran';

export function ModalBarisKasBulanan({
  dok,
  terbuka,
  onTutup,
}: {
  dok: RincianAnggaranKas;
  terbuka: boolean;
  onTutup: () => void;
}) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [jenis, setJenis] = useState<Jenis>('pengeluaran');
  const [label, setLabel] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();

  const tutup = () => {
    setLabel('');
    setKeterangan('');
    setGalat(undefined);
    onTutup();
  };

  const tambah = useMutation({
    mutationFn: () =>
      tambahBarisKasBulanan(dok.year, dok.month, {
        jenis,
        label: label.trim(),
        ...(keterangan.trim() ? { keterangan: keterangan.trim() } : {}),
      }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['anggaran-kas', dok.year] });
      tampilkan('Baris manual ditambahkan');
      tutup();
    },
    onError: (e) => setGalat(e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.'),
  });

  const simpan = () => {
    if (!label.trim()) {
      setGalat('Uraian wajib diisi.');
      return;
    }
    tambah.mutate();
  };

  return (
    <Modal
      terbuka={terbuka}
      judul="Tambah baris manual"
      onTutup={tutup}
      kaki={
        <>
          <Tombol onClick={tutup}>Batal</Tombol>
          <Tombol ragam="utama" disabled={tambah.isPending} onClick={simpan}>
            Tambah
          </Tombol>
        </>
      }
    >
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          simpan();
        }}
      >
        <Bidang label="Jenis">
          {(prop) => (
            <Pilihan
              {...prop}
              value={jenis}
              onChange={(e) => setJenis(e.currentTarget.value as Jenis)}
            >
              <option value="pengeluaran">Pengeluaran</option>
              <option value="penerimaan">Penerimaan</option>
            </Pilihan>
          )}
        </Bidang>
        <Bidang label="Uraian" galat={galat}>
          {(prop) => (
            <Isian
              {...prop}
              autoFocus
              maxLength={200}
              placeholder="mis. Setoran PPN masa lalu"
              value={label}
              onChange={(e) => {
                setLabel(e.currentTarget.value);
                setGalat(undefined);
              }}
            />
          )}
        </Bidang>
        <Bidang
          label="Keterangan dasar"
          petunjuk="mis. Basis Sep, Tetap, Est. Nilai per minggu diisi pada tabel; baris ini dilaporkan sebagai di luar anggaran (FR-21)."
        >
          {(prop) => (
            <Isian
              {...prop}
              maxLength={200}
              value={keterangan}
              onChange={(e) => setKeterangan(e.currentTarget.value)}
            />
          )}
        </Bidang>
      </form>
    </Modal>
  );
}
