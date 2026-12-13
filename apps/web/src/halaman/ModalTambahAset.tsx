/**
 * Modal "Tambah item aset CAPEX" (mockup `addAset`, US-17) — dipakai layar Item Aset CAPEX dan
 * tab CAPEX Anggaran Tahunan (US-22): nama, kategori aset, bulan perolehan, nilai (Rp juta).
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BULAN_PANJANG, KATEGORI_ASET, rupiahDariJuta } from '@hibudget/shared';
import { GalatApi, tambahItemCapex } from '../api';
import { Bidang, Isian, Modal, Pilihan, Tombol, useToast } from '../komponen';

interface IsianTambah {
  name: string;
  category: string;
  month: number;
  nilai: string;
}

const KOSONG: IsianTambah = { name: '', category: KATEGORI_ASET[0], month: 1, nilai: '' };

export function ModalTambahAset({
  terbuka,
  year,
  onTutup,
}: {
  terbuka: boolean;
  year: number;
  onTutup: () => void;
}) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [isian, setIsian] = useState<IsianTambah>(KOSONG);
  const [galat, setGalat] = useState<string | null>(null);

  const tutup = () => {
    setIsian(KOSONG);
    setGalat(null);
    onTutup();
  };

  const mutasi = useMutation({
    mutationFn: (amount: string) =>
      tambahItemCapex({
        year,
        name: isian.name,
        category: isian.category,
        month: isian.month,
        amount,
      }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['capex'] });
      tutup();
      tampilkan('Item aset ditambahkan');
    },
    onError: (e) => setGalat(e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.'),
  });

  const simpan = () => {
    if (isian.name.trim().length < 2) {
      setGalat('Nama item aset wajib diisi');
      return;
    }
    const nilai = rupiahDariJuta(isian.nilai);
    if (nilai === null || nilai.startsWith('-') || Number(nilai) === 0) {
      setGalat('Isi nilai perolehan lebih dari nol');
      return;
    }
    mutasi.mutate(nilai);
  };

  return (
    <Modal
      terbuka={terbuka}
      judul="Tambah item aset CAPEX"
      onTutup={tutup}
      kaki={
        <>
          <Tombol onClick={tutup}>Batal</Tombol>
          <Tombol ragam="utama" disabled={mutasi.isPending} onClick={simpan}>
            Simpan
          </Tombol>
        </>
      }
    >
      <div className="grid gap-3">
        <Bidang label="Nama item aset" galat={galat ?? undefined}>
          {(prop) => (
            <Isian
              {...prop}
              value={isian.name}
              onChange={(e) => {
                const name = e.currentTarget.value;
                setIsian({ ...isian, name });
              }}
            />
          )}
        </Bidang>
        <Bidang label="Kategori aset">
          {(prop) => (
            <Pilihan
              {...prop}
              value={isian.category}
              onChange={(e) => {
                const category = e.currentTarget.value;
                setIsian({ ...isian, category });
              }}
            >
              {KATEGORI_ASET.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Pilihan>
          )}
        </Bidang>
        <Bidang label="Bulan perolehan">
          {(prop) => (
            <Pilihan
              {...prop}
              value={isian.month}
              onChange={(e) => {
                const month = Number(e.currentTarget.value);
                setIsian({ ...isian, month });
              }}
            >
              {BULAN_PANJANG.map((b, i) => (
                <option key={b} value={i + 1}>
                  {b}
                </option>
              ))}
            </Pilihan>
          )}
        </Bidang>
        <Bidang label="Nilai perolehan (Rp juta)">
          {(prop) => (
            <Isian
              {...prop}
              inputMode="decimal"
              placeholder="mis. 150"
              value={isian.nilai}
              onChange={(e) => {
                const nilai = e.currentTarget.value;
                setIsian({ ...isian, nilai });
              }}
            />
          )}
        </Bidang>
      </div>
    </Modal>
  );
}
