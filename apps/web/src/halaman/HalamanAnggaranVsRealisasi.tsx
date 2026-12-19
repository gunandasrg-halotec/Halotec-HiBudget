/**
 * Layar Anggaran vs Realisasi (US-57, FR-38, FR-54, FR-43, BR-12) — mockup v1.0 `P.avr`:
 * tabel per akun dengan filter periode (bulan awal–akhir), kelompok akun dapat dibuka,
 * kolom anggaran, realisasi, varians, serapan berwarna (K-23); ditutup Laba (Rugi)
 * Operasional (RUL-24). Realisasi yang ditutup gerbang RUL-25 tampil "—" beserta sebabnya.
 * Mode presentasi seperti Anggaran Tahunan (FR-14c).
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BULAN_PANJANG } from '@hibudget/shared';
import {
  GalatApi,
  ambilAnggaranVsRealisasi,
  ambilTahunAnggaran,
  type BarisAvr,
  type LaporanAvr,
} from '../api';
import {
  Baris,
  BungkusTabel,
  Catatan,
  Cip,
  PenandaSumberData,
  Pilihan,
  Serapan,
  Tabel,
  Tombol,
} from '../komponen';
import { SelNilai } from './anggaran-tahunan/sel';
import { useModePresentasi } from './HalamanAnggaranTahunan';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { TombolEksporLaporan } from './TombolEksporLaporan';

const pesanGalat = (e: unknown) => (e instanceof GalatApi ? e.message : 'Laporan gagal dimuat.');

function PemilihBulan({
  nilai,
  tahun,
  label,
  onUbah,
}: {
  nilai: number;
  tahun: number;
  label: string;
  onUbah: (b: number) => void;
}) {
  return (
    <Pilihan
      aria-label={label}
      className="w-auto"
      value={nilai}
      onChange={(e) => onUbah(Number(e.target.value))}
    >
      {BULAN_PANJANG.map((m, i) => (
        <option key={m} value={i + 1}>
          {m} {tahun}
        </option>
      ))}
    </Pilihan>
  );
}

function Angka({ nilai, tebal }: { nilai: string | null; tebal?: boolean }) {
  return nilai === null ? (
    <td className="text-right">—</td>
  ) : (
    <SelNilai nilai={nilai} tebal={tebal} />
  );
}

/** Varians: hijau bila ≥ 0, merah bila < 0 (mockup). */
function SelVarians({ nilai, tebal }: { nilai: string | null; tebal?: boolean }) {
  if (nilai === null) return <td className="text-right">—</td>;
  return <SelNilai nilai={nilai} tebal={tebal} />;
}

function BarisAngka({
  b,
  ragam,
  kode,
  nama,
  tebal,
}: {
  b: BarisAvr;
  ragam?: 'jumlah' | 'sorot' | 'kelompok';
  kode?: string;
  nama: React.ReactNode;
  tebal?: boolean;
}) {
  return (
    <Baris ragam={ragam}>
      <td className="mono">{kode ?? b.kode}</td>
      <td>{nama}</td>
      <SelNilai nilai={b.anggaran} tebal={tebal} />
      <Angka nilai={b.realisasi} tebal={tebal} />
      <SelVarians nilai={b.varians} tebal={tebal} />
      <td className="min-w-[170px]">
        <Serapan rasio={b.serapan} />
      </td>
    </Baris>
  );
}

export function TabelAvr({ data }: { data: LaporanAvr }) {
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());
  const alihkan = (k: string) => {
    const baru = new Set(terbuka);
    if (baru.has(k)) baru.delete(k);
    else baru.add(k);
    setTerbuka(baru);
  };
  const bagian = (kunci: string, judul: string) => (
    <Baris ragam="bagian" key={kunci}>
      <td colSpan={2}>{judul}</td>
      <td colSpan={4} />
    </Baris>
  );
  const blok = (kunci: 'hpp' | 'opex', judul: string) => (
    <Fragment key={kunci}>
      {bagian(kunci, judul)}
      {data[kunci].kelompok.map((g) => (
        <Fragment key={g.kode}>
          <BarisAngka
            b={g}
            ragam="kelompok"
            nama={
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-left font-[inherit] text-inherit"
                aria-expanded={terbuka.has(g.kode)}
                onClick={() => alihkan(g.kode)}
              >
                {terbuka.has(g.kode) ? '▾' : '▸'} {g.nama}
              </button>
            }
          />
          {terbuka.has(g.kode)
            ? g.akun.map((a) => (
                <BarisAngka key={a.kode} b={a} nama={<span className="pl-4.5">{a.nama}</span>} />
              ))
            : null}
        </Fragment>
      ))}
      <BarisAngka b={data[kunci].total} ragam="jumlah" nama={data[kunci].total.nama} tebal />
    </Fragment>
  );
  return (
    <BungkusTabel>
      <Tabel>
        <thead>
          <tr>
            <th>Kode</th>
            <th>Akun</th>
            <th className="text-right">Anggaran / rencana</th>
            <th className="text-right">Realisasi</th>
            <th className="text-right">Varians</th>
            <th>Serapan</th>
          </tr>
        </thead>
        <tbody>
          {bagian('pend', 'PENJUALAN (basis akrual / invoice, tanpa PPN)')}
          {data.pendapatan.akun.map((a) => (
            <BarisAngka key={a.kode} b={a} nama={a.nama} />
          ))}
          <BarisAngka
            b={data.pendapatan.total}
            ragam="jumlah"
            nama={data.pendapatan.total.nama}
            tebal
          />
          <Baris ragam="jumlah">
            <td />
            <td>
              <b>Serapan penjualan tahunan</b>{' '}
              <span className="text-xs text-redup">
                (penjualan tanpa PPN year-to-date ÷ Target Penjualan)
              </span>
            </td>
            <SelNilai nilai={data.serapanPenjualan.target ?? '—'} />
            <SelNilai nilai={data.serapanPenjualan.realisasiYtd ?? '—'} />
            <td />
            <td>
              {data.serapanPenjualan.target === null ? (
                <span className="text-redup">Target belum diisi</span>
              ) : (
                <Serapan rasio={data.serapanPenjualan.rasio} label="Serapan penjualan tahunan" />
              )}
            </td>
          </Baris>
          {blok('hpp', 'HARGA POKOK PENJUALAN (HPP)')}
          {blok('opex', 'BEBAN OPERASIONAL')}
          <BarisAngka
            b={data.labaOperasional}
            ragam="jumlah"
            nama={data.labaOperasional.nama}
            tebal
          />
          {data.memoPpn ? (
            <>
              <Baris>
                <td />
                <td>Memo: PPN atas penjualan</td>
                <td />
                <SelNilai nilai={data.memoPpn.pajak} />
                <td />
                <td />
              </Baris>
              <Baris>
                <td />
                <td>Memo: penjualan termasuk PPN (total invoice)</td>
                <td />
                <SelNilai nilai={data.memoPpn.totalInvoice} />
                <td />
                <td />
              </Baris>
            </>
          ) : null}
        </tbody>
      </Tabel>
    </BungkusTabel>
  );
}

const CATATAN_AMBANG =
  'Rupiah. Ambang serapan: di bawah 70% merah, 70–90% kuning, di atas 90% hijau; peringatan bila serapan di bawah 50%. Pembanding mengikuti periode yang dipilih. Tidak ada pemblokiran pagu — HiBudget hanya menandai, karena pengeluaran terjadi di Jurnal.';

export function HalamanAnggaranVsRealisasi() {
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const { year } = useTahunTerpilih();
  const [dari, setDari] = useState(1);
  const [sampai, setSampai] = useState(12);
  const presentasi = useModePresentasi();
  const { data, error } = useQuery({
    queryKey: ['laporan-avr', year, dari, sampai],
    queryFn: () => ambilAnggaranVsRealisasi(year!, dari, sampai),
    enabled: year !== null,
  });

  const ubahDari = (b: number) => {
    setDari(b);
    if (b > sampai) setSampai(b);
  };
  const ubahSampai = (b: number) => {
    setSampai(b);
    if (b < dari) setDari(b);
  };

  if (tahun && year === null) {
    return (
      <IsiHalaman>
        <Catatan>Belum ada tahun anggaran. Buat lebih dulu di layar Tahun Anggaran.</Catatan>
      </IsiHalaman>
    );
  }

  const pemilih = year !== null && (
    <>
      <span>Periode</span>
      <PemilihBulan label="Bulan awal" nilai={dari} tahun={year} onUbah={ubahDari} />
      <span>s.d.</span>
      <PemilihBulan label="Bulan akhir" nilai={sampai} tahun={year} onUbah={ubahSampai} />
    </>
  );

  const peringatan =
    data?.sebab && data.status !== 'penuh' ? (
      <Catatan ragam={data.status === 'kosong' ? 'ingat' : 'info'}>{data.sebab}</Catatan>
    ) : null;

  const isi = error ? (
    <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan>
  ) : data ? (
    <>
      {peringatan}
      <TabelAvr data={data} />
      <p className="mt-2 text-xs text-redup">{CATATAN_AMBANG}</p>
    </>
  ) : (
    <p className="text-redup">Memuat…</p>
  );

  if (presentasi.aktif) {
    return (
      <div className="mode-presentasi" role="region" aria-label="Mode presentasi">
        <div className="mb-2.5 flex flex-wrap items-center gap-3 border-b border-garis pb-2.5">
          <b>Anggaran vs Realisasi {year}</b>
          <Cip ragam="info">
            {BULAN_PANJANG[dari - 1]}–{BULAN_PANJANG[sampai - 1]} {year}
          </Cip>
          {pemilih}
          <span className="flex-1" />
          <Tombol onClick={presentasi.keluar}>✕ Keluar (Esc)</Tombol>
        </div>
        {isi}
      </div>
    );
  }

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Anggaran vs Realisasi"
        keterangan="Realisasi akrual per akun, bersumber dari Mekari Jurnal (hanya-baca). Varians biaya = anggaran − realisasi; varians penjualan = realisasi − anggaran."
        aksi={
          <>
            {year !== null ? (
              <TombolEksporLaporan
                jalur="budget-vs-actual"
                kueri={`year=${year}&from=${dari}&to=${sampai}`}
              />
            ) : null}
            <Tombol onClick={presentasi.masuk}>⛶ Mode presentasi</Tombol>
          </>
        }
      />
      <PenandaSumberData />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {pemilih}
        <span className="text-xs text-redup">Klik nama kelompok untuk membuka akun.</span>
      </div>
      {isi}
    </IsiHalaman>
  );
}
