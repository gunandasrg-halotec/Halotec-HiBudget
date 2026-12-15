/**
 * Layar Daftar Akun (COA) — US-14, FR-02, FR-05, FR-05a, BR-04, K-29; mengikuti `P.akun`
 * pada mockup v1.0: Kode · Nama akun · Kelompok · Lokasi / pusat biaya · Jenis di HiBudget,
 * pencarian, dan baris penutup CAPEX.
 *
 * Akun hanya-baca (BR-04). Kolom Lokasi dapat diubah Admin dan Asisten Manajer Finance
 * (backlog US-14); mockup hanya menampilkannya, sehingga pilihan lokasi tampil hanya bagi
 * yang berhak, dan cakupannya tetap ditegakkan API (SRS-S05).
 */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KODE_LOKASI_AKUN,
  NAMA_JENIS_AKUN,
  NAMA_LOKASI_AKUN,
  bolehKemampuan,
  bolehSuntingAkun,
  type KodeCakupan,
  type KodeLokasiAkun,
  type KodePeran,
} from '@hibudget/shared';
import { GalatApi, ambilAkun, ubahLokasiAkun, type RingkasanAkun } from '../api';
import { BungkusTabel, Catatan, Cip, Isian, Pilihan, Tabel, useToast } from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { TombolImporCoa } from './akun/TombolImporCoa';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

function LokasiAkun({ lokasi }: { lokasi: KodeLokasiAkun }) {
  if (lokasi === 'bersama') return <span className="text-xs text-redup">Bersama</span>;
  return <Cip>{lokasi === 'medan' ? 'Medan' : 'Jakarta'}</Cip>;
}

export function HalamanAkun() {
  const saya = usePenggunaMasuk();
  const bolehUbah = bolehKemampuan(saya.peran as KodePeran[], saya.super, 'kelola_lokasi_akun');
  const bolehImpor = bolehKemampuan(saya.peran as KodePeran[], saya.super, 'picu_sinkronisasi');
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [cari, setCari] = useState('');
  const { data, error } = useQuery({ queryKey: ['akun'], queryFn: () => ambilAkun() });

  const mutasi = useMutation({
    mutationFn: (v: { akun: RingkasanAkun; lokasi: KodeLokasiAkun }) =>
      ubahLokasiAkun(v.akun.id, v.lokasi),
    onSuccess: (a) => {
      void klien.invalidateQueries({ queryKey: ['akun'] });
      tampilkan(`Lokasi ${a.code} diubah menjadi ${NAMA_LOKASI_AKUN[a.location]}`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const baris = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data?.akun ?? []).filter((a) => !q || `${a.code}${a.name}`.toLowerCase().includes(q));
  }, [data, cari]);

  const sinkron = data?.sinkronTerakhir
    ? new Date(data.sinkronTerakhir).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'belum pernah';

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Daftar Akun (COA)"
        keterangan="Dibaca dari Mekari Jurnal — hanya-baca. HiBudget tidak membuat atau mengubah akun. Pusat biaya sudah melekat pada akun, sehingga anggaran tidak memakai dimensi tag tambahan."
        aksi={
          <div className="flex flex-wrap items-center gap-2">
            <Cip ragam="info">Sumber: Jurnal · {sinkron}</Cip>
            {bolehImpor ? <TombolImporCoa /> : null}
          </div>
        }
      />

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Isian
          aria-label="Cari akun"
          placeholder="Cari kode atau nama akun…"
          className="min-w-[280px]"
          value={cari}
          onChange={(e) => {
            const nilai = e.currentTarget.value;
            setCari(nilai);
          }}
        />
      </div>

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama akun</th>
              <th>Kelompok</th>
              <th>Lokasi / pusat biaya</th>
              <th>Jenis di HiBudget</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((a) => (
              <tr key={a.id}>
                <td className="font-mono text-xs text-[#5b6c82]">{a.code}</td>
                <td>
                  {a.name}
                  {a.isActive ? null : <span className="text-xs text-redup"> · nonaktif</span>}
                </td>
                <td>{a.kelompok?.name ?? '—'}</td>
                <td>
                  {bolehUbah && bolehSuntingAkun(saya.cakupan as KodeCakupan, a.location) ? (
                    <Pilihan
                      aria-label={`Lokasi ${a.code}`}
                      value={a.location}
                      disabled={mutasi.isPending}
                      onChange={(e) => {
                        const lokasi = e.currentTarget.value as KodeLokasiAkun;
                        mutasi.mutate({ akun: a, lokasi });
                      }}
                    >
                      {KODE_LOKASI_AKUN.map((k) => (
                        <option key={k} value={k}>
                          {NAMA_LOKASI_AKUN[k]}
                        </option>
                      ))}
                    </Pilihan>
                  ) : (
                    <LokasiAkun lokasi={a.location} />
                  )}
                </td>
                <td>
                  {a.belumDianggarkan ? (
                    <Cip ragam="ingat">Belum dianggarkan</Cip>
                  ) : (
                    NAMA_JENIS_AKUN[a.type]
                  )}
                </td>
              </tr>
            ))}
            <tr>
              <td className="font-mono text-xs text-[#5b6c82]">CAPEX</td>
              <td>Kelompok tambahan di HiBudget (bukan akun Jurnal)</td>
              <td>—</td>
              <td>—</td>
              <td>CAPEX</td>
            </tr>
          </tbody>
        </Tabel>
      </BungkusTabel>
    </IsiHalaman>
  );
}
