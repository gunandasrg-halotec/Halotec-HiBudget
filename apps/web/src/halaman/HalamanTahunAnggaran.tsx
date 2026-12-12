/**
 * Layar Tahun Anggaran (US-13, FR-01, BR-01) — mengikuti `P.tahun` pada mockup v1.0:
 * Tahun · Status · Versi Berlaku · Catatan, dengan tombol "+ Buat tahun anggaran".
 *
 * Kolom Versi Berlaku terisi setelah dokumen anggaran tahunan ada (US-19). Catatan
 * menyebut tahun aktif dan saldo kas awal (FR-16), karena ENT-04 tidak punya kolom catatan.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  bolehKemampuan,
  formatRupiah,
  NAMA_STATUS_TAHUN,
  type KodePeran,
  type StatusTahunAnggaran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilTahunAnggaran,
  buatTahunAnggaran,
  ubahSaldoKasAwal,
  type RingkasanTahun,
} from '../api';
import {
  Bidang,
  BungkusTabel,
  Catatan,
  Cip,
  Isian,
  Modal,
  Tabel,
  Tombol,
  useToast,
  type RagamCip,
} from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';

/** `statusChip` pada mockup: penyusunan seperti draf, diajukan kuning, berlaku hijau, ditutup gelap. */
const RAGAM_STATUS: Record<StatusTahunAnggaran, RagamCip> = {
  penyusunan: 'netral',
  diajukan: 'ingat',
  berlaku: 'ok',
  ditutup: 'gelap',
};

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

/** Menerima "1.500.000" maupun "1500000,50" dan mengembalikan string desimal untuk API. */
export function bacaRupiah(teks: string): string | null {
  const bersih = teks
    .trim()
    .replace(/^rp\s*/i, '')
    .replace(/\./g, '')
    .replace(',', '.');
  if (bersih === '') return '0';
  return /^-?\d{1,16}(\.\d{1,2})?$/.test(bersih) ? bersih : null;
}

type IsianModal =
  | { jenis: 'buat'; tahun: string; saldo: string }
  | { jenis: 'saldo'; tahun: number; saldo: string };

export function HalamanTahunAnggaran() {
  const saya = usePenggunaMasuk();
  const peran = saya.peran as KodePeran[];
  const bolehBuat = bolehKemampuan(peran, saya.super, 'kelola_tahun_anggaran');
  const bolehSaldo = bolehBuat || bolehKemampuan(peran, saya.super, 'isi_anggaran_kas_tahunan');

  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data, error } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const [isian, setIsian] = useState<IsianModal | null>(null);
  const [galatIsian, setGalatIsian] = useState<string | null>(null);

  const selesai = (pesan: string) => {
    void klien.invalidateQueries({ queryKey: ['tahun-anggaran'] });
    setIsian(null);
    setGalatIsian(null);
    tampilkan(pesan);
  };

  const mutasi = useMutation({
    mutationFn: (i: IsianModal) => {
      const saldo = bacaRupiah(i.saldo);
      if (saldo === null) throw new GalatApi(400, 'ERR-04', 'Saldo kas awal tidak sah.');
      return i.jenis === 'buat'
        ? buatTahunAnggaran(Number(i.tahun), saldo)
        : ubahSaldoKasAwal(i.tahun, saldo);
    },
    onSuccess: (t, i) =>
      selesai(
        i.jenis === 'buat'
          ? `Tahun anggaran ${t.year} dibuat`
          : `Saldo kas awal ${t.year} diubah menjadi ${formatRupiah(Number(t.openingCash))}`,
      ),
    onError: (e) => setGalatIsian(pesanGalat(e)),
  });

  const daftar = data?.daftar ?? [];
  const tahunBerikut = String((daftar[0]?.year ?? new Date().getFullYear()) + 1);

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Tahun Anggaran"
        keterangan="Siklus hidup anggaran: Penyusunan → Diajukan → Berlaku → Ditutup. Satu versi Berlaku per tahun."
        kode={['FR-01', 'BR-01']}
        aksi={
          bolehBuat ? (
            <Tombol
              ragam="utama"
              onClick={() => setIsian({ jenis: 'buat', tahun: tahunBerikut, saldo: '0' })}
            >
              + Buat tahun anggaran
            </Tombol>
          ) : null
        }
      />

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th>Tahun</th>
              <th>Status</th>
              <th>Versi Berlaku</th>
              <th>Catatan</th>
            </tr>
          </thead>
          <tbody>
            {daftar.length === 0 ? (
              <tr>
                <td colSpan={4}>Belum ada tahun anggaran.</td>
              </tr>
            ) : (
              daftar.map((t: RingkasanTahun) => (
                <tr key={t.id}>
                  <td>{t.aktif ? <b>{t.year}</b> : t.year}</td>
                  <td>
                    <Cip ragam={RAGAM_STATUS[t.status]}>{NAMA_STATUS_TAHUN[t.status]}</Cip>
                  </td>
                  <td>{t.status === 'berlaku' || t.status === 'ditutup' ? 'v1' : '—'}</td>
                  <td>
                    {t.aktif ? 'Tahun anggaran aktif · ' : ''}
                    Saldo kas awal {formatRupiah(Number(t.openingCash))}
                    {bolehSaldo && t.status !== 'ditutup' && t.status !== 'diajukan' ? (
                      <>
                        {' · '}
                        <button
                          type="button"
                          className="cursor-pointer bg-transparent p-0 text-merek-tua underline underline-offset-2"
                          onClick={() =>
                            setIsian({ jenis: 'saldo', tahun: t.year, saldo: t.openingCash })
                          }
                        >
                          Ubah saldo kas awal
                        </button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Tabel>
      </BungkusTabel>

      <Modal
        terbuka={isian !== null}
        judul={isian?.jenis === 'saldo' ? `Saldo kas awal ${isian.tahun}` : 'Buat tahun anggaran'}
        onTutup={() => setIsian(null)}
        kaki={
          <>
            <Tombol onClick={() => setIsian(null)}>Batal</Tombol>
            <Tombol
              ragam="utama"
              disabled={mutasi.isPending}
              onClick={() => isian && mutasi.mutate(isian)}
            >
              Simpan
            </Tombol>
          </>
        }
      >
        {isian ? (
          <div className="grid gap-3">
            {isian.jenis === 'buat' ? (
              <Bidang label="Tahun">
                {(prop) => (
                  <Isian
                    {...prop}
                    inputMode="numeric"
                    value={isian.tahun}
                    onChange={(e) => {
                      const tahun = e.currentTarget.value;
                      setIsian({ ...isian, tahun });
                    }}
                  />
                )}
              </Bidang>
            ) : null}
            <Bidang label="Saldo kas awal Januari (Rp)" galat={galatIsian ?? undefined}>
              {(prop) => (
                <Isian
                  {...prop}
                  inputMode="decimal"
                  value={isian.saldo}
                  onChange={(e) => {
                    const saldo = e.currentTarget.value;
                    setIsian({ ...isian, saldo } as IsianModal);
                  }}
                />
              )}
            </Bidang>
            <p className="m-0 text-xs text-redup">
              Tahun baru dimulai berstatus <b>Penyusunan</b>. Statusnya berikutnya mengikuti dokumen
              anggaran tahunan: diajukan, disetujui menjadi Berlaku, lalu Ditutup (FR-01).
            </p>
          </div>
        ) : null}
      </Modal>
    </IsiHalaman>
  );
}
