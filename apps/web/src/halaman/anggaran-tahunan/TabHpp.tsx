/**
 * Tab HPP (US-94, FR-07a, K-58, Mockup rev. 7): ringkasan HPP, **HPP proyek** (proyeksi
 * hanya-baca dari biaya proyek, per kategori → proyek → akun, awal terlipat), dan **HPP umum**
 * (isian manual per akun × bulan, perilaku tab biaya yang sudah ada).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  WARNA_KATEGORI,
  formatPersen,
  kurangiUang,
  type KategoriPendapatan,
} from '@hibudget/shared';
import {
  ambilBarisAnggaran,
  ambilProyek,
  type RingkasanAnggaranTahunan,
  type RingkasanProyek,
} from '../../api';
import { Baris, BungkusTabel, Catatan, Cip, Tabel } from '../../komponen';
import { KepalaBulan } from './TabPendapatan';
import { SelBulan, jumlahkan, rp } from './sel';
import { TabBiaya } from './TabBiaya';

const DIPROYEKSIKAN = (k: KategoriPendapatan) => k !== 'leads';
const nol12 = () => Array.from({ length: 12 }, () => 0);

function jumlahBulan(daftar: string[][]): number[] {
  return daftar.length === 0 ? nol12() : jumlahkan(daftar);
}

export function TabHpp({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const { data: proyek, error } = useQuery({
    queryKey: ['proyek', year],
    queryFn: () => ambilProyek(year),
  });
  const { data: hpp } = useQuery({
    queryKey: ['baris-anggaran', year, 'hpp'],
    queryFn: () => ambilBarisAnggaran(year, 'hpp'),
  });
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());
  const alihkan = (kunci: string) => {
    const baru = new Set(terbuka);
    if (baru.has(kunci)) baru.delete(kunci);
    else baru.add(kunci);
    setTerbuka(baru);
  };

  const daftar: RingkasanProyek[] = proyek?.proyek ?? [];
  const perKategori = (k: KategoriPendapatan) => daftar.filter((p) => p.category === k);
  const rencanaPenjualan = jumlahBulan(
    daftar.filter((p) => DIPROYEKSIKAN(p.category)).map((p) => p.bulan),
  );
  const hppProyek = jumlahBulan(
    daftar.filter((p) => DIPROYEKSIKAN(p.category)).map((p) => p.hppBulan),
  );
  const hppUmum = jumlahBulan(
    (hpp?.baris ?? []).map((b) =>
      b.bulan.map((v, i) => kurangiUang(v, b.bulanProyek?.[i] ?? '0.00')),
    ),
  );
  const total = (a: number[]) => a.reduce((t, v) => t + v, 0);
  const plan = total(rencanaPenjualan);
  const persen = (v: number) => (plan === 0 ? '—' : formatPersen(v / plan));
  const tHpp = total(hppProyek);
  const tUmum = total(hppUmum);

  const ringkas: [string, number, string, boolean?][] = [
    ['Rencana penjualan (nilai proyek, tanpa Leads)', plan, plan === 0 ? '—' : '100%'],
    ['HPP proyek (proyeksi, tanpa Leads)', tHpp, persen(tHpp)],
    ['HPP umum (manual)', tUmum, persen(tUmum)],
    ['Total HPP (ke Laba Rugi dan Anggaran Kas)', tHpp + tUmum, persen(tHpp + tUmum), true],
    ['Laba kotor rencana', plan - tHpp - tUmum, persen(plan - tHpp - tUmum), true],
  ];

  return (
    <>
      <section
        aria-label={`Ringkasan HPP ${year}`}
        className="mb-3 rounded-kartu border border-garis bg-kartu p-3 shadow-kartu"
      >
        <h3 className="m-0 mb-2 text-sm font-bold">Ringkasan HPP {year}</h3>
        <BungkusTabel className="max-h-none border-0">
          <Tabel aria-label="Ringkasan HPP">
            <thead>
              <tr>
                <th>Uraian</th>
                <th className="text-right">Rp</th>
                <th className="text-right">% thd rencana penjualan</th>
              </tr>
            </thead>
            <tbody>
              {ringkas.map(([uraian, nilai, pct, tebal]) => (
                <tr key={uraian} className={tebal ? 'jumlah' : undefined}>
                  <td>{uraian}</td>
                  <td className={`text-right tabular-nums ${nilai < 0 ? 'text-bahaya' : ''}`}>
                    {rp(nilai)}
                  </td>
                  <td className="text-right tabular-nums">{pct}</td>
                </tr>
              ))}
            </tbody>
          </Tabel>
        </BungkusTabel>
      </section>

      <Catatan className="mb-3">
        <b>HPP disusun per proyek.</b> Biaya proyek per akun HPP dan bulan diisi di{' '}
        <a href="#/proyek">Proyek &amp; Kategori</a> saat proyek didaftarkan (hanya Asisten Manajer
        Finance, GAF Manajer, dan Direktur); baris di bawah adalah proyeksinya. Proyek <b>Leads</b>{' '}
        tidak masuk rencana. Biaya yang tidak melekat ke satu proyek (gaji tim produksi bersama,
        pajak) tetap diisi manual sebagai <b>HPP umum</b>.
      </Catatan>
      {error ? <Catatan ragam="bahaya">Proyek gagal dimuat.</Catatan> : null}

      <BungkusTabel className="mb-3.5">
        <Tabel aria-label="HPP proyek">
          <KepalaBulan />
          <tbody>
            <Baris ragam="bagian">
              <td className="lekat1" colSpan={2}>
                HPP PROYEK — proyeksi hanya-baca dari biaya proyek
              </td>
              <td colSpan={13} />
            </Baris>
            {KATEGORI_PENDAPATAN.flatMap((k) => {
              const ps = perKategori(k);
              const kunciK = `k_${k}`;
              const buka = terbuka.has(kunciK);
              const baris = [
                <Baris key={kunciK} ragam="kelompok">
                  <td className="lekat1" colSpan={2}>
                    <button
                      type="button"
                      aria-expanded={buka}
                      aria-label={`${buka ? 'Tutup' : 'Buka'} ${NAMA_KATEGORI[k]}`}
                      className="cursor-pointer bg-transparent p-0 text-left"
                      onClick={() => alihkan(kunciK)}
                    >
                      <i
                        aria-hidden
                        className="mr-1.5 inline-block size-2 rounded-[2px]"
                        style={{ background: WARNA_KATEGORI[k] }}
                      />
                      {buka ? '▾' : '▸'} {NAMA_KATEGORI[k]}
                    </button>{' '}
                    {DIPROYEKSIKAN(k) ? null : <Cip>di luar rencana</Cip>}{' '}
                    <span className="text-xs text-redup">{ps.length} proyek</span>
                  </td>
                  <SelBulan bulan={jumlahBulan(ps.map((p) => p.hppBulan))} />
                </Baris>,
              ];
              if (!buka) return baris;
              if (ps.length === 0) {
                baris.push(
                  <tr key={`${kunciK}-kosong`}>
                    <td className="lekat1" />
                    <td className="lekat2 pl-6" colSpan={14}>
                      Belum ada proyek — 0. <a href="#/proyek">+ Tambah proyek</a>
                    </td>
                  </tr>,
                );
              }
              for (const p of ps) {
                const kunciP = `p_${p.id}`;
                const bukaP = terbuka.has(kunciP);
                baris.push(
                  <tr key={kunciP}>
                    <td className="lekat1 font-mono text-xs">{p.code}</td>
                    <td className="lekat2 pl-5">
                      <button
                        type="button"
                        aria-expanded={bukaP}
                        aria-label={`${bukaP ? 'Tutup' : 'Buka'} proyek ${p.code}`}
                        className="mr-1 cursor-pointer bg-transparent p-0"
                        onClick={() => alihkan(kunciP)}
                      >
                        {bukaP ? '▾' : '▸'}
                      </button>
                      {p.name}
                      {Number(p.hppTotal) === 0 ? (
                        <>
                          {' '}
                          <Cip ragam="ingat">HPP belum diisi</Cip>
                        </>
                      ) : null}
                    </td>
                    <SelBulan bulan={p.hppBulan} />
                  </tr>,
                );
                if (bukaP) {
                  for (const a of p.hpp) {
                    baris.push(
                      <tr key={`${kunciP}-${a.accountId}`}>
                        <td className="lekat1 font-mono text-xs">{a.code}</td>
                        <td className="lekat2 pl-11">{a.name}</td>
                        <SelBulan bulan={a.bulan} />
                      </tr>,
                    );
                  }
                }
              }
              return baris;
            })}
            <Baris ragam="jumlah">
              <td className="lekat1" colSpan={2}>
                TOTAL HPP PROYEK (tanpa Leads)
              </td>
              <SelBulan bulan={hppProyek} />
            </Baris>
          </tbody>
        </Tabel>
      </BungkusTabel>

      <TabBiaya year={year} dok={dok} bagian="hpp" umum />
    </>
  );
}
