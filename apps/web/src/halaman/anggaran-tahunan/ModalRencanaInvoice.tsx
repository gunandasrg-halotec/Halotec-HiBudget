/**
 * Rencana invoice tahun berjalan pada tab Kas Tahunan, bagian B2 (US-37, FR-14e, K-19, RUL-12,
 * API-20) — mockup `addInv`: modal tambah rencana invoice per kategori pendapatan, serta
 * konfirmasi hapus. Jadwal tertagih awal dibuat API dari aturan penagihan kategori (FR-18)
 * dan dapat disunting langsung pada sel bulan baris B2.
 */
import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BULAN_PANJANG,
  NAMA_KATEGORI,
  WARNA_KATEGORI,
  formatJutaRp,
  rupiahDariJuta,
} from '@hibudget/shared';
import {
  GalatApi,
  hapusRencanaInvoice,
  tambahRencanaInvoice,
  type BarisKas,
  type KategoriPendapatan,
  type KelompokKas,
} from '../../api';
import { Bidang, Isian, Modal, Pilihan, Tombol, TombolTautan, useToast } from '../../komponen';

const pesanGalat = (e: unknown) =>
  e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';

/** Kotak warna kategori (mockup `KATC`). */
export function TandaKategoriKas({ k }: { k: KategoriPendapatan }) {
  return (
    <i
      aria-hidden
      data-kategori={k}
      className="mr-1.5 inline-block size-[9px] rounded-[2px]"
      style={{ background: WARNA_KATEGORI[k] }}
    />
  );
}

/** Baris B2 milik rencana invoice (dapat dihapus lewat API-20). */
export const barisRencanaInvoice = (b: BarisKas): boolean =>
  b.refType === 'planned_invoice' && !!b.refId;

interface IsianInvoice {
  number: string;
  projectYearId: string;
  issueMonth: number;
  nilai: string;
}

const KOSONG: IsianInvoice = { number: '', projectYearId: '', issueMonth: 1, nilai: '' };

function ModalTambahRencanaInvoice({
  year,
  kelompok,
  onTutup,
}: {
  year: number;
  kelompok: KelompokKas | null;
  onTutup: () => void;
}) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [isian, setIsian] = useState<IsianInvoice>(KOSONG);
  const [galat, setGalat] = useState<string | null>(null);
  const kategori = kelompok?.rekonsiliasi?.kategori;

  const tutup = () => {
    setIsian(KOSONG);
    setGalat(null);
    onTutup();
  };

  const mutasi = useMutation({
    mutationFn: (amount: string) =>
      tambahRencanaInvoice(year, {
        category: kategori!,
        number: isian.number.trim(),
        issueMonth: isian.issueMonth,
        amount,
        projectYearId: isian.projectYearId || null,
      }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['kas-tahunan', year] });
      tutup();
      tampilkan('Rencana invoice ditambahkan');
    },
    onError: (e) => setGalat(pesanGalat(e)),
  });

  const simpan = () => {
    if (!isian.number.trim()) {
      setGalat('Nomor invoice wajib diisi');
      return;
    }
    const nilai = rupiahDariJuta(isian.nilai);
    if (nilai === null || nilai.startsWith('-') || Number(nilai) === 0) {
      setGalat('Isi nilai invoice lebih dari nol');
      return;
    }
    mutasi.mutate(nilai);
  };

  return (
    <Modal
      terbuka={kategori !== undefined}
      judul={`Tambah rencana invoice — ${kategori ? NAMA_KATEGORI[kategori] : ''}`}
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
        <Bidang label="Nomor invoice" galat={galat ?? undefined}>
          {(prop) => (
            <Isian
              {...prop}
              placeholder={`mis. HI.132/GA/INV/I/${year}`}
              value={isian.number}
              onChange={(e) => {
                const number = e.currentTarget.value;
                setIsian({ ...isian, number });
              }}
            />
          )}
        </Bidang>
        <Bidang label="Proyek (opsional)">
          {(prop) => (
            <Pilihan
              {...prop}
              value={isian.projectYearId}
              onChange={(e) => {
                const projectYearId = e.currentTarget.value;
                setIsian({ ...isian, projectYearId });
              }}
            >
              <option value="">— Tanpa proyek —</option>
              {(kelompok?.pilihanProyek ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.kode} — {p.nama}
                </option>
              ))}
            </Pilihan>
          )}
        </Bidang>
        <Bidang label="Bulan terbit">
          {(prop) => (
            <Pilihan
              {...prop}
              value={isian.issueMonth}
              onChange={(e) => {
                const issueMonth = Number(e.currentTarget.value);
                setIsian({ ...isian, issueMonth });
              }}
            >
              {BULAN_PANJANG.map((b, i) => (
                <option key={b} value={i + 1}>
                  {b} {year}
                </option>
              ))}
            </Pilihan>
          )}
        </Bidang>
        <Bidang
          label="Nilai invoice (Rp juta)"
          petunjuk="Jadwal tertagih awal mengikuti aturan penagihan kategori; sunting pada sel bulan."
        >
          {(prop) => (
            <Isian
              {...prop}
              inputMode="decimal"
              placeholder="mis. 250"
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

function ModalHapusRencanaInvoice({
  year,
  baris,
  onTutup,
}: {
  year: number;
  baris: BarisKas | null;
  onTutup: () => void;
}) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const mutasi = useMutation({
    mutationFn: (b: BarisKas) => hapusRencanaInvoice(year, b.refId!),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['kas-tahunan', year] });
      onTutup();
      tampilkan('Rencana invoice dihapus');
    },
    onError: (e) => {
      onTutup();
      tampilkan(pesanGalat(e));
    },
  });

  return (
    <Modal
      terbuka={baris !== null}
      judul="Hapus rencana invoice"
      onTutup={onTutup}
      kaki={
        <>
          <Tombol onClick={onTutup}>Batal</Tombol>
          <Tombol
            ragam="bahaya"
            disabled={mutasi.isPending}
            onClick={() => baris && mutasi.mutate(baris)}
          >
            Hapus
          </Tombol>
        </>
      }
    >
      {baris ? (
        <p>
          Hapus rencana invoice <b>{baris.label}</b>? Jadwal tertagihnya sebesar{' '}
          <b>Rp {formatJutaRp(baris.total)} juta</b> pada {year} ikut terhapus.
        </p>
      ) : null}
    </Modal>
  );
}

/**
 * Keadaan modal rencana invoice untuk TabKasTahunan: `tautanTambah(g)` untuk keterangan
 * kelompok, `tombolHapus(b)` untuk baris B2, dan `modal` untuk digambar sekali.
 */
export function useRencanaInvoice(year: number, boleh: boolean) {
  const [tambah, setTambah] = useState<KelompokKas | null>(null);
  const [hapus, setHapus] = useState<BarisKas | null>(null);

  const tautanTambah = (g: KelompokKas): ReactNode =>
    boleh && g.rekonsiliasi ? (
      <>
        {' '}
        <TombolTautan onClick={() => setTambah(g)}>+ rencana invoice</TombolTautan>
      </>
    ) : null;

  const tombolHapus = (b: BarisKas): ReactNode =>
    boleh && barisRencanaInvoice(b) ? (
      <>
        {' '}
        <TombolTautan aria-label={`Hapus rencana invoice ${b.label}`} onClick={() => setHapus(b)}>
          ✕
        </TombolTautan>
      </>
    ) : null;

  const modal = (
    <>
      <ModalTambahRencanaInvoice year={year} kelompok={tambah} onTutup={() => setTambah(null)} />
      <ModalHapusRencanaInvoice year={year} baris={hapus} onTutup={() => setHapus(null)} />
    </>
  );

  return { tautanTambah, tombolHapus, modal };
}
