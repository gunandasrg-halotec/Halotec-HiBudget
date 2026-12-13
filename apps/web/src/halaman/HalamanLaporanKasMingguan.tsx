/**
 * Layar Laporan Kas Mingguan (US-59, FR-40, FR-56, BR-14, BR-22) — mockup v1.0 `P.lapkas`:
 * pilih bulan, tabel dengan baris yang sama seperti lembar Anggaran Kas Mingguan, tiap minggu
 * dan total bulan memuat tiga kolom Proy./Real./Sel., grafik saldo akhir mingguan, ringkasan
 * bulan, dan mode presentasi. Warna selisih mengikuti arah baris (penerimaan: realisasi di
 * bawah proyeksi merah; pengeluaran: di atas proyeksi merah).
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { Fragment, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BULAN_PENDEK, BULAN_PANJANG } from '@hibudget/shared';
import {
  GalatApi,
  ambilLaporanKasMingguan,
  ambilTahunAnggaran,
  type BarisLaporanKas,
  type LaporanKasMingguan,
  type SelLaporanKas,
} from '../api';
import {
  BungkusTabel,
  Catatan,
  Cip,
  Kartu,
  KepalaKartu,
  IsiKartu,
  PenandaSumberData,
  Tabel,
  Tombol,
} from '../komponen';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { TombolEksporLaporan } from './TombolEksporLaporan';
import { useModePresentasi } from './HalamanAnggaranTahunan';
import { LencanaSumber } from './anggaran-tahunan/TabKasTahunan';
import { bulanAwal } from './HalamanAnggaranKas';
import { juta } from './anggaran-tahunan/sel';

const STATUS: Record<
  string,
  { teks: string; ragam: 'netral' | 'ingat' | 'ok' | 'gelap'; warna: string }
> = {
  draf: { teks: 'Draf', ragam: 'netral', warna: '#b8c1be' },
  diajukan: { teks: 'Diajukan', ragam: 'ingat', warna: '#e09a1f' },
  disetujui: { teks: 'Disetujui', ragam: 'ok', warna: '#17794a' },
  ditutup: { teks: 'Ditutup', ragam: 'gelap', warna: '#3a3b40' },
};

const KELAS_WARNA = { merah: 'text-bahaya', hijau: 'text-ok', null: '' } as const;

function Tiga({ s, tebal }: { s: SelLaporanKas; tebal?: boolean }) {
  const T = ({ children }: { children: ReactNode }) =>
    tebal ? <b>{children}</b> : <>{children}</>;
  return (
    <>
      <td className="text-right tabular-nums">
        <T>{juta(s.proyeksi)}</T>
      </td>
      <td className="text-right tabular-nums">
        <T>{s.realisasi === null ? '—' : juta(s.realisasi)}</T>
      </td>
      <td className={`text-right tabular-nums ${KELAS_WARNA[s.warna ?? 'null']}`}>
        <T>{s.selisih === null ? '—' : juta(s.selisih)}</T>
      </td>
    </>
  );
}

function BarisTabel({ b }: { b: BarisLaporanKas }) {
  if (b.jenis === 'bagian') {
    return (
      <tr className="bagian">
        <td className="lekat2 kiri0" colSpan={2}>
          {b.label}
        </td>
        <td colSpan={15} />
      </tr>
    );
  }
  const ragam =
    b.jenis === 'total'
      ? 'jumlah'
      : b.jenis === 'saldo_akhir'
        ? 'jumlah sorot'
        : b.jenis === 'baris'
          ? ''
          : 'kelompok';
  return (
    <tr className={ragam}>
      <td
        className="lekat2 kiri0"
        colSpan={b.jenis === 'baris' ? 1 : 2}
        style={{ minWidth: b.jenis === 'baris' ? 300 : undefined }}
      >
        {b.label}
        {b.akun ? <span className="font-mono text-[11px] text-redup"> {b.akun}</span> : null}
        {b.diLuarAnggaran ? (
          <span className="ml-1 rounded bg-ingat-muda px-1 text-[11px] font-bold text-ingat">
            di luar anggaran
          </span>
        ) : null}
      </td>
      {b.jenis === 'baris' ? (
        <td style={{ minWidth: 96, maxWidth: 140 }} title={b.keterangan ?? undefined}>
          {b.sumber ? <LencanaSumber sumber={b.sumber} /> : null}
        </td>
      ) : null}
      {b.minggu.map((s, w) => (
        <Tiga key={w} s={s} />
      ))}
      {b.bulan ? <Tiga s={b.bulan} tebal /> : <td colSpan={3} />}
    </tr>
  );
}

export function TabelLaporanKas({ data, judul }: { data: LaporanKasMingguan; judul: string }) {
  return (
    <BungkusTabel style={{ maxHeight: 'none' }}>
      <Tabel>
        <thead>
          <tr>
            <th rowSpan={2} className="lekat2 kiri0">
              {judul}
            </th>
            <th rowSpan={2}>Sumber</th>
            {[1, 2, 3, 4].map((w) => (
              <th key={w} colSpan={3} className="text-center">
                Mg {w}
              </th>
            ))}
            <th colSpan={3} className="text-center">
              TOTAL BULAN
            </th>
          </tr>
          <tr>
            {Array.from({ length: 5 }, (_, i) => (
              <Fragment key={i}>
                <th className="text-right">Proy.</th>
                <th className="text-right">Real.</th>
                <th className="text-right">Sel.</th>
              </Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.baris.map((b, i) => (
            <BarisTabel key={i} b={b} />
          ))}
        </tbody>
      </Tabel>
    </BungkusTabel>
  );
}

/** Grafik garis saldo akhir mingguan (mockup `svgLine`); proyeksi putus-putus, realisasi merah. */
function GrafikSaldo({ data }: { data: LaporanKasMingguan['grafik'] }) {
  const L = 520;
  const T = 190;
  const nilai = [...data.proyeksi, ...data.realisasi]
    .filter((v): v is string => v !== null)
    .map(Number);
  const min = Math.min(0, ...nilai);
  const maks = Math.max(1, ...nilai);
  const x = (i: number) => 40 + (i * (L - 60)) / 3;
  const y = (v: number) => 10 + (1 - (v - min) / (maks - min || 1)) * (T - 40);
  const titik = (d: (string | null)[]) =>
    d.flatMap((v, i) => (v === null ? [] : [`${x(i)},${y(Number(v))}`])).join(' ');
  return (
    <svg
      role="img"
      aria-label="Grafik saldo akhir mingguan"
      viewBox={`0 0 ${L} ${T}`}
      className="w-full"
    >
      <polyline
        fill="none"
        stroke="#9aa0aa"
        strokeWidth="2"
        strokeDasharray="5 4"
        points={titik(data.proyeksi)}
      />
      {data.realisasi.some((v) => v !== null) ? (
        <polyline fill="none" stroke="#D52B39" strokeWidth="2.5" points={titik(data.realisasi)} />
      ) : null}
      {data.realisasi.map((v, i) =>
        v === null ? null : <circle key={i} cx={x(i)} cy={y(Number(v))} r="3.5" fill="#D52B39" />,
      )}
      {[1, 2, 3, 4].map((w, i) => (
        <text key={w} x={x(i)} y={T - 8} textAnchor="middle" fontSize="11" fill="#667">
          Mg {w}
        </text>
      ))}
    </svg>
  );
}

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Laporan kas gagal dimuat.';
}

export function HalamanLaporanKasMingguan() {
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const { year } = useTahunTerpilih();
  const [bulan, setBulan] = useState(bulanAwal);
  const presentasi = useModePresentasi();
  const { data, error } = useQuery({
    queryKey: ['laporan-kas-mingguan', year, bulan],
    queryFn: () => ambilLaporanKasMingguan(year!, bulan),
    enabled: year !== null,
    retry: false,
  });

  if (tahun && year === null) {
    return (
      <IsiHalaman>
        <Catatan>Belum ada tahun anggaran. Buat lebih dulu di layar Tahun Anggaran.</Catatan>
      </IsiHalaman>
    );
  }

  const st = data?.statusDokumen ? STATUS[data.statusDokumen] : null;
  const pemilih = (
    <div role="tablist" className="mb-3.5 flex flex-wrap gap-0.5 border-b border-garis">
      {BULAN_PENDEK.map((m, i) => {
        const aktif = i + 1 === bulan;
        return (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => setBulan(i + 1)}
            className={`cursor-pointer border-b-2 px-3.5 py-2 font-semibold ${
              aktif ? 'border-merek text-merek' : 'border-transparent text-redup'
            }`}
          >
            {m}
          </button>
        );
      })}
    </div>
  );
  const judulTabel = `Uraian — ${BULAN_PANJANG[bulan - 1]} ${year ?? ''}`;
  const catatanKaki = (
    <p className="mt-2 text-xs text-redup">
      Rupiah juta. <b>Proy.</b> = anggaran kas, <b>Real.</b> = realisasi kas dari Jurnal menurut
      tanggal transaksi, <b>Sel.</b> = realisasi − proyeksi. Pada penerimaan, selisih negatif
      berwarna merah; pada pengeluaran, selisih positif (lebih besar dari anggaran) berwarna merah.
      Tidak ada input realisasi di HiBudget (BR-14).
    </p>
  );

  if (presentasi.aktif && data && data.baris.length > 0) {
    return (
      <div className="mode-presentasi" role="region" aria-label="Mode presentasi">
        <div className="mb-2.5 flex flex-wrap items-center gap-3 border-b border-garis pb-2.5">
          <b>
            Laporan Kas Mingguan {BULAN_PANJANG[bulan - 1]} {year}
          </b>
          {st ? <Cip ragam={st.ragam}>{st.teks}</Cip> : null}
          <span className="flex-1" />
          {pemilih}
          <Tombol onClick={presentasi.keluar}>✕ Keluar (Esc)</Tombol>
        </div>
        <TabelLaporanKas data={data} judul={judulTabel} />
        {catatanKaki}
      </div>
    );
  }

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Laporan Kas Mingguan"
        keterangan="Anggaran kas (proyeksi) dibandingkan realisasi kas dari Jurnal, baris per baris dan minggu per minggu. Realisasi mengikuti tanggal transaksi di Jurnal; tidak ada input realisasi di HiBudget."
        kode={['FR-34', 'FR-40', 'FR-56', 'BR-14', 'BR-22']}
        aksi={
          year !== null ? (
            <>
              <TombolEksporLaporan jalur="cash-weekly" kueri={`year=${year}&month=${bulan}`} />
              {data && data.baris.length > 0 ? (
                <Tombol onClick={presentasi.masuk}>⛶ Mode presentasi</Tombol>
              ) : null}
            </>
          ) : null
        }
      />
      <PenandaSumberData />
      {pemilih}
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}
      {data && !data.gerbang.terbuka ? (
        <Catatan ragam="ingat">
          <b>Realisasi belum tersedia.</b> {data.gerbang.sebab}
        </Catatan>
      ) : null}
      {data && data.gerbang.terbuka && !data.adaRealisasi ? (
        <Catatan ragam="ingat">
          Belum ada realisasi untuk {BULAN_PANJANG[bulan - 1]} {year} di salinan Jurnal.
        </Catatan>
      ) : null}
      {data && data.baris.length === 0 ? (
        <Catatan>
          Anggaran Kas {BULAN_PANJANG[bulan - 1]} {year} belum dibuat; belum ada proyeksi untuk
          dilaporkan.
        </Catatan>
      ) : null}
      {data && data.baris.length > 0 ? (
        <>
          <TabelLaporanKas data={data} judul={judulTabel} />
          {data.adaRealisasi
            ? data.catatan.map((c) => (
                <p key={c} className="mt-2 text-xs text-redup">
                  {c}
                </p>
              ))
            : null}
          {catatanKaki}
          <div className="mt-3.5 grid gap-3.5 min-[1101px]:grid-cols-2">
            <Kartu>
              <KepalaKartu judul="Saldo akhir mingguan" aksi={<Cip>Rp juta</Cip>} />
              <IsiKartu>
                <GrafikSaldo data={data.grafik} />
                <p className="mt-1 text-xs text-redup">
                  Garis putus-putus: proyeksi (anggaran kas). Merah: realisasi (saldo bank Jurnal,
                  hanya akhir bulan).
                </p>
              </IsiKartu>
            </Kartu>
            <Kartu>
              <KepalaKartu judul={`Ringkasan ${BULAN_PANJANG[bulan - 1]} ${year}`} />
              <IsiKartu>
                <BungkusTabel style={{ maxHeight: 'none', border: 0 }}>
                  <Tabel>
                    <thead>
                      <tr>
                        <th>Uraian</th>
                        <th className="text-right">Proyeksi</th>
                        <th className="text-right">Realisasi</th>
                        <th className="text-right">Selisih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.ringkasan.map((r) => (
                        <tr key={r.label}>
                          <td>{r.label}</td>
                          <Tiga s={r} />
                        </tr>
                      ))}
                    </tbody>
                  </Tabel>
                </BungkusTabel>
                <p className="mt-2 text-xs text-redup">
                  Baris “di luar anggaran tahunan” adalah pengeluaran manual seperti pajak dan kas
                  cadangan (FR-21).
                </p>
              </IsiKartu>
            </Kartu>
          </div>
        </>
      ) : null}
    </IsiHalaman>
  );
}
