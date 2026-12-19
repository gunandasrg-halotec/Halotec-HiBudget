/**
 * Tab Laba Rugi (US-23, FR-07, FR-14a, FR-14b) — mockup `lrTab`: hasil hitung, tidak diisi.
 * Susunan dan subtotal mengikuti laporan `IS (Rp)` Mekari Jurnal: Pendapatan → HPP → Laba
 * Kotor → Beban Operasional → Laba Operasional → Pendapatan & Beban Lain → Laba Sebelum Pajak,
 * lalu memo CAPEX di luar laba rugi (RUL-03). Kelompok akun dapat dibuka untuk melihat akun.
 * Nilai negatif ditandai merah (`SelNilai`).
 */
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  GalatApi,
  ambilLabaRugi,
  type DeretLabaRugi,
  type KelompokLabaRugi,
  type RingkasanAnggaranTahunan,
} from '../../api';
import { Baris, BungkusTabel, Catatan, Tabel, TombolTautan } from '../../komponen';
import { KepalaBulan } from './TabPendapatan';
import { SelBulan } from './sel';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Laba rugi gagal dimuat.';
}

/** Tautan ke tab isian, mockup `tl(v, l)`. */
const TAUTAN_TAB: [string, string][] = [
  ['pend', 'Target Penjualan'],
  ['hpp', 'HPP'],
  ['opex', 'Beban Operasional'],
  ['lain', 'Lain-lain'],
  ['capex', 'CAPEX'],
];

export function TabLabaRugi({
  year,
  pindahTab,
}: {
  year: number;
  dok: RingkasanAnggaranTahunan;
  pindahTab?: (kunci: string) => void;
}) {
  const { data, error } = useQuery({
    queryKey: ['laba-rugi', year],
    queryFn: () => ambilLabaRugi(year),
  });
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());

  const alihkan = (kode: string) => {
    const baru = new Set(terbuka);
    if (baru.has(kode)) baru.delete(kode);
    else baru.add(kode);
    setTerbuka(baru);
  };

  const baris = (
    kunci: string,
    kode: string,
    nama: ReactNode,
    d: DeretLabaRugi,
    ragam?: 'jumlah' | 'sorot' | 'kelompok',
    anak = false,
  ) => (
    <Baris key={kunci} ragam={ragam}>
      <td className="lekat1 font-mono text-xs">{kode}</td>
      <td className={`lekat2 ${anak ? 'pl-[26px]' : ''}`}>{nama}</td>
      <SelBulan bulan={d.bulan} />
    </Baris>
  );

  const bagian = (judul: string) => (
    <Baris key={judul} ragam="bagian">
      <td className="lekat1" colSpan={2}>
        {judul}
      </td>
      <td colSpan={13} />
    </Baris>
  );

  const kelompok = (daftar: KelompokLabaRugi[]) =>
    daftar.flatMap((g) => {
      const buka = terbuka.has(g.code);
      const nama = (
        <button
          type="button"
          aria-expanded={buka}
          className="cursor-pointer bg-transparent p-0 text-left font-bold text-inherit underline"
          onClick={() => alihkan(g.code)}
        >
          {buka ? '▾' : '▸'} {g.name}
        </button>
      );
      return [
        baris(g.code, g.code, nama, g, 'kelompok'),
        ...(buka
          ? g.akun.map((a) => baris(`${g.code}|${a.code}`, a.code, a.name, a, undefined, true))
          : []),
      ];
    });

  const tautan = TAUTAN_TAB.map(([k, l], i) => (
    <span key={k}>
      {i > 0 ? (i === TAUTAN_TAB.length - 1 ? ', dan ' : ', ') : null}
      <TombolTautan onClick={() => pindahTab?.(k)}>{l}</TombolTautan>
    </span>
  ));

  return (
    <>
      <Catatan className="mb-3">
        <b>Tab ini hanya menampilkan hasil (tidak diisi).</b> Nilai anggaran diisi pada tab {tautan}
        ; subtotal dan laba di sini dihitung otomatis.
      </Catatan>
      <p className="baris-aksi mb-3 text-xs text-redup">
        Susunan dan subtotal mengikuti laporan laba rugi <b>IS (Rp)</b> di Mekari Jurnal. Klik nama
        kelompok untuk membuka akun.
      </p>
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}
      {data ? (
        <BungkusTabel>
          <Tabel>
            <KepalaBulan />
            <tbody>
              {bagian('PENJUALAN (4-00000)')}
              {data.pendapatan.akun.map((a) => baris(a.code, a.code, a.name, a))}
              {baris('t-pend', '', 'TOTAL PENJUALAN', data.pendapatan.total, 'jumlah')}
              {bagian('HARGA POKOK PENJUALAN (5-00000)')}
              {kelompok(data.hpp.kelompok)}
              {baris('t-hpp', '', 'TOTAL HARGA POKOK PENJUALAN', data.hpp.total, 'jumlah')}
              {baris('lk', '', 'LABA (RUGI) KOTOR', data.labaKotor, 'sorot')}
              {bagian('BEBAN OPERASIONAL (6-00000)')}
              {kelompok(data.opex.kelompok)}
              {baris('t-opex', '', 'TOTAL BEBAN OPERASIONAL', data.opex.total, 'jumlah')}
              {baris('lo', '', 'LABA (RUGI) OPERASIONAL', data.labaOperasional, 'sorot')}
              {bagian('PENDAPATAN & BEBAN LAIN (8/9-00000)')}
              {kelompok(data.lain.kelompok)}
              {baris('lbt', '', 'LABA (RUGI) SEBELUM PAJAK', data.labaSebelumPajak, 'sorot')}
              {bagian('MEMO — DI LUAR LABA RUGI')}
              {baris('capex', '', 'CAPEX (perolehan aset)', data.capex)}
            </tbody>
          </Tabel>
        </BungkusTabel>
      ) : null}
      <p className="mt-2 text-xs text-redup">
        Rupiah. Penjualan mengikuti nilai proyek (Proyek &amp; Kategori); nilai diisi pada tab HPP,
        Beban Operasional, Lain-lain, dan CAPEX; tab ini hanya menampilkan hasilnya. Pajak
        penghasilan badan tidak dianggarkan pada v0.1.
      </p>
    </>
  );
}
