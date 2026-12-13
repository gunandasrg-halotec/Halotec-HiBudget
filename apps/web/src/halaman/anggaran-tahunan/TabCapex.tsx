/**
 * Tab CAPEX Anggaran Tahunan (US-22, FR-09, K-10) — mockup `capexTab`: satu baris per item
 * aset (ID, nama + cip kategori) dengan dua belas sel bulan yang dapat diisi, kolom Total, dan
 * baris TOTAL CAPEX. Hanya nilai perolehan; penyusutan tidak dihitung di HiBudget.
 *
 * Sunting dan "+ Tambah item aset" hanya untuk AMF / Super User (`kelola_master`) selama dokumen
 * tidak diajukan atau ditutup. Modal tambah sama dengan layar Item Aset CAPEX.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BULAN_PENDEK, bolehKemampuan, type KodePeran } from '@hibudget/shared';
import {
  GalatApi,
  ambilItemCapex,
  ubahNilaiCapex,
  type RingkasanAnggaranTahunan,
  type RingkasanItemCapex,
} from '../../api';
import { Baris, BungkusTabel, Catatan, Cip, Tabel, Tombol, useToast } from '../../komponen';
import { usePenggunaMasuk } from '../../tataletak/sesi';
import { ModalTambahAset } from '../ModalTambahAset';
import { SelBulan, SelIsian, jumlahkan, juta } from './sel';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

export function TabCapex({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const saya = usePenggunaMasuk();
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data, error } = useQuery({
    queryKey: ['capex', year],
    queryFn: () => ambilItemCapex(year),
  });
  const [tambah, setTambah] = useState(false);
  const segarkan = () => void klien.invalidateQueries({ queryKey: ['capex'] });

  // Mockup: `!annualLocked() && (amf || super)`.
  const boleh =
    dok.hak.isi && bolehKemampuan(saya.peran as KodePeran[], saya.super, 'kelola_master');

  const mutasiSel = useMutation({
    mutationFn: (v: { a: RingkasanItemCapex; month: number; amount: string }) =>
      ubahNilaiCapex(year, [{ capexItemId: v.a.id, month: v.month, amount: v.amount }]),
    onSuccess: segarkan,
    onError: (e) => {
      segarkan();
      tampilkan(pesanGalat(e));
    },
  });

  const item = data?.item ?? [];

  return (
    <>
      <Catatan className="mb-3">
        CAPEX dianggarkan <b>per item aset</b> dan bulan perolehan. Hanya nilai pembelian/perolehan;{' '}
        <b>penyusutan tidak dihitung di HiBudget</b> (K-10).
      </Catatan>
      {boleh ? (
        <div className="baris-aksi mb-3 flex flex-wrap items-center gap-2">
          <Tombol ragam="utama" ukuran="kecil" onClick={() => setTambah(true)}>
            + Tambah item aset
          </Tombol>
        </div>
      ) : null}
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}
      <BungkusTabel>
        <Tabel>
          <thead>
            <tr>
              <th className="lekat1">ID</th>
              <th className="lekat2">Item aset</th>
              {BULAN_PENDEK.map((b) => (
                <th key={b} className="angka">
                  {b}
                </th>
              ))}
              <th className="angka">Total</th>
            </tr>
          </thead>
          <tbody>
            {item.length === 0 ? (
              <tr>
                <td colSpan={15}>Belum ada item aset.</td>
              </tr>
            ) : null}
            {item.map((a) => (
              <tr key={a.id} className={boleh ? undefined : 'kunci'}>
                <td className="lekat1 font-mono text-xs">{a.code}</td>
                <td className="lekat2">
                  {a.name} <Cip className="text-[10px]">{a.category}</Cip>
                </td>
                {a.bulan.map((v, i) => (
                  <SelIsian
                    key={i}
                    nilai={v}
                    boleh={boleh}
                    label={`${a.code} ${BULAN_PENDEK[i]}`}
                    onSimpan={(amount) => mutasiSel.mutate({ a, month: i + 1, amount })}
                  />
                ))}
                <td className="text-right tabular-nums">
                  <b>{juta(a.total)}</b>
                </td>
              </tr>
            ))}
            <Baris ragam="jumlah">
              <td className="lekat1" />
              <td className="lekat2">TOTAL CAPEX</td>
              <SelBulan bulan={jumlahkan(item.map((a) => a.bulan))} />
            </Baris>
          </tbody>
        </Tabel>
      </BungkusTabel>
      <ModalTambahAset terbuka={tambah} year={year} onTutup={() => setTambah(false)} />
    </>
  );
}
