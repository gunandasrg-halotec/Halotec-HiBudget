/**
 * Tab Kas Tahunan (US-35, FR-14d…FR-14g, K-18) — mockup `kasTahunanTab`:
 * A saldo awal kas, B penerimaan (B1–B3), C total kas tersedia, D pengeluaran (D1–D4),
 * E surplus (defisit), F saldo akhir, lalu memo bawaan ke tahun berikutnya.
 *
 * Tiap baris membawa penanda sumber ANGGARAN / JURNAL / MANUAL. Nama bagian dapat diklik untuk
 * membuka rinciannya. Sel jadwal B1, B2, B3, D1, D4 dapat diisi Asisten Manajer Finance selama
 * dokumen draf atau berlaku (API-19); D2/D3 dan baris A, C, E, F adalah hasil hitung.
 */
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BULAN_PANJANG, BULAN_PENDEK } from '@hibudget/shared';
import {
  GalatApi,
  ambilKasTahunan,
  ubahJadwalKas,
  type BagianKas,
  type BarisKas,
  type KasTahunan,
  type KelompokKas,
  type RingkasanAnggaranTahunan,
  type SumberKas,
} from '../../api';
import { Baris, BungkusTabel, Catatan, Tabel, TombolTautan, useToast } from '../../komponen';
import { useRute } from '../../tataletak/rute';
import { SelIsian, SelNilai, juta } from './sel';
import { TombolTarikJurnal } from './kas/TombolTarikJurnal';
import { BawaanTahunLalu } from './kas/BawaanTahunLalu';
import { TandaKategoriKas, useRencanaInvoice } from './ModalRencanaInvoice';
import { ModalBarisKas, TombolHapusBarisKas, type BagianManualKas } from './ModalBarisKas';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Anggaran kas tahunan gagal dimuat.';
}

const NAMA_SUMBER: Record<SumberKas, string> = {
  anggaran: 'ANGGARAN',
  jurnal: 'JURNAL',
  manual: 'MANUAL',
};

const WARNA_SUMBER: Record<SumberKas, string> = {
  anggaran: 'bg-merek-muda text-merek',
  jurnal: 'bg-info-muda text-info',
  manual: 'bg-ingat-muda text-ingat',
};

/** Penanda sumber baris (mockup `.src a/j/m`). */
export function LencanaSumber({ sumber }: { sumber: SumberKas }) {
  return (
    <span
      className={`whitespace-nowrap rounded px-1.5 py-px text-[11px] font-bold ${WARNA_SUMBER[sumber]}`}
    >
      {NAMA_SUMBER[sumber]}
    </span>
  );
}

function Sumber({ sumber, keterangan }: { sumber: SumberKas; keterangan?: ReactNode }) {
  return (
    <>
      <LencanaSumber sumber={sumber} />{' '}
      {keterangan ? <span className="text-xs text-redup">{keterangan}</span> : null}
    </>
  );
}

/** Rupiah → "1,25 M" atau "850 jt" (mockup `fRp`). */
export function rupiahRingkas(rupiah: string | number): string {
  const j = Number(rupiah) / 1_000_000;
  if (Math.abs(j) >= 1000) {
    return `${(j / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  }
  return `${Math.round(j).toLocaleString('id-ID')} jt`;
}

/** Sel bulan hasil hitung; `total` kosong menampilkan "—" (mockup kolom Total baris saldo). */
function SelDeret({ bulan, total }: { bulan: string[]; total?: string | null }) {
  return (
    <>
      {bulan.map((v, i) => (
        <SelNilai key={i} nilai={v} />
      ))}
      {total === null ? (
        <td className="text-right">—</td>
      ) : (
        <SelNilai nilai={total ?? bulan.reduce((s, v) => s + Number(v), 0)} tebal />
      )}
    </>
  );
}

export function TabKasTahunan({ year }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const { pergiKe } = useRute();
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data, error } = useQuery({
    queryKey: ['kas-tahunan', year],
    queryFn: () => ambilKasTahunan(year),
  });
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());
  // US-38 — bagian yang sedang ditambah baris manualnya.
  const [tambahDi, setTambahDi] = useState<BagianManualKas | null>(null);
  const segarkan = () => void klien.invalidateQueries({ queryKey: ['kas-tahunan', year] });

  const mutasiSel = useMutation({
    mutationFn: (v: { lineId: string; month: number; amount: string }) => ubahJadwalKas(year, [v]),
    onSuccess: segarkan,
    onError: (e) => {
      segarkan();
      tampilkan(pesanGalat(e));
    },
  });

  const alihkan = (kunci: string) => {
    const baru = new Set(terbuka);
    if (baru.has(kunci)) baru.delete(kunci);
    else baru.add(kunci);
    setTerbuka(baru);
  };

  const pemicu = (kunci: string, label: ReactNode) => {
    const buka = terbuka.has(kunci);
    return (
      <button
        type="button"
        aria-expanded={buka}
        className="cursor-pointer bg-transparent p-0 text-left font-bold text-inherit underline"
        onClick={() => alihkan(kunci)}
      >
        {buka ? '▾' : '▸'} {label}
      </button>
    );
  };

  const boleh = !!data?.bolehIsi;
  const invoice = useRencanaInvoice(year, boleh);

  const barisIsi = (b: BarisKas, indent: number) => (
    <tr key={b.id ?? b.label} className={b.dapatDiisi && !boleh ? 'kunci' : undefined}>
      <td className="lekat2 kiri0" style={{ paddingLeft: indent }}>
        {b.label}
        {invoice.tombolHapus(b)}
        {boleh && b.dapatDihapus ? (
          <TombolHapusBarisKas year={year} baris={b} onDihapus={segarkan} />
        ) : null}
      </td>
      <td>
        <Sumber sumber={b.sumber} keterangan={b.keterangan} />
      </td>
      {b.dapatDiisi && b.id ? (
        <>
          {b.bulan.map((v, i) => (
            <SelIsian
              key={i}
              nilai={v}
              boleh={boleh}
              label={`${b.label} ${BULAN_PENDEK[i]}`}
              onSimpan={(amount) => mutasiSel.mutate({ lineId: b.id!, month: i + 1, amount })}
            />
          ))}
          <SelNilai nilai={b.total} tebal />
        </>
      ) : (
        <SelDeret bulan={b.bulan} total={b.total} />
      )}
    </tr>
  );

  const barisKelompok = (g: KelompokKas, kode: string) => {
    const kunci = `${kode}|${g.kunci}`;
    return [
      <Baris key={kunci} ragam="kelompok">
        <td className="lekat2 kiri0 pl-[26px]">
          {g.rekonsiliasi ? <TandaKategoriKas k={g.rekonsiliasi.kategori} /> : null}
          {pemicu(kunci, g.label)}
        </td>
        <td>
          <Sumber
            sumber="anggaran"
            keterangan={
              <>
                {g.keterangan}
                {invoice.tautanTambah(g)}
              </>
            }
          />
        </td>
        <SelDeret bulan={g.bulan} total={g.total} />
      </Baris>,
      ...(terbuka.has(kunci) ? g.baris.map((b) => barisIsi(b, 42)) : []),
    ];
  };

  const bagian = (b: BagianKas) => {
    // D3 tidak punya rincian pada mockup; barisnya hanya membawa nilai CAPEX (US-40).
    const adaRincian = b.kode !== 'D3' && (b.baris.length > 0 || b.kelompok.length > 0);
    return [
      <Baris key={b.kode} ragam="kelompok">
        <td className="lekat2 kiri0">
          {adaRincian ? pemicu(b.kode, b.label) : b.label}
          {boleh && (b.kode === 'B3' || b.kode === 'D4') ? (
            <>
              {' '}
              <TombolTautan
                className="font-normal"
                aria-label={`Tambah baris ${b.kode}`}
                onClick={() => setTambahDi(b.kode as BagianManualKas)}
              >
                + baris
              </TombolTautan>
            </>
          ) : null}
        </td>
        <td>
          <Sumber sumber={b.sumber} keterangan={b.keterangan} />
          {b.peringatan?.map((p) => (
            <div key={p} role="note" className="text-xs font-normal text-ingat">
              ⚠ {p}
            </div>
          ))}
        </td>
        <SelDeret bulan={b.bulan} total={b.total} />
      </Baris>,
      ...(terbuka.has(b.kode)
        ? [
            ...b.kelompok.flatMap((g) => barisKelompok(g, b.kode)),
            ...b.baris.map((x) => barisIsi(x, 26)),
          ]
        : []),
    ];
  };

  const judulBagian = (t: string) => (
    <Baris key={t} ragam="bagian">
      <td className="lekat2 kiri0" colSpan={2}>
        {t}
      </td>
      <td colSpan={13} />
    </Baris>
  );

  const aturan = <TombolTautan onClick={() => pergiKe('aturan')}>Aturan Waktu Kas</TombolTautan>;

  return (
    <>
      {boleh ? (
        <Catatan ragam="ok" className="mb-3">
          <b>Pengisian anggaran kas tahunan.</b> Sel putih dapat diketik: jadwal tagih tiap invoice
          pada <b>B1</b> dan <b>B2</b>, penerimaan lain pada <b>B3</b>, jadwal bayar kewajiban pada{' '}
          <b>D1</b>, serta pajak dan setoran lain pada <b>D4</b>. Klik nama baris untuk membuka atau
          menutup rinciannya. Baris <b>D2</b> dan <b>D3</b> dihitung otomatis dari anggaran tahunan
          lewat Aturan Waktu Kas dan tab CAPEX; baris A, C, E, dan F adalah hasil hitung.
        </Catatan>
      ) : null}
      <Catatan className="mb-3">
        <b>Anggaran kas tahunan berbeda dari anggaran tahunan akrual.</b> Penerimaan kas {year}{' '}
        datang dari dua sumber: pembayaran invoice yang terbit <b>sebelum {year}</b> (pendapatannya
        sudah dibukukan {year - 1}) dan pembayaran invoice yang terbit <b>selama {year}</b>.
        Sebaliknya, invoice {year} yang belum tertagih menjadi piutang awal anggaran kas {year + 1}{' '}
        (baris memo). Hal yang sama berlaku pada hutang dan kewajiban akhir {year - 1} yang dibayar
        di {year}.
      </Catatan>
      {boleh ? (
        <div className="baris-aksi mb-3 flex flex-wrap items-center gap-2">
          <TombolTarikJurnal year={year} />
        </div>
      ) : null}
      <p className="baris-aksi mb-3 text-xs text-redup">
        Klik nama baris untuk membuka rinciannya. Baris <b>ANGGARAN</b> dihitung otomatis dari
        anggaran tahunan lewat {aturan}; baris <b>JURNAL</b> berasal dari daftar piutang/hutang
        terbuka; baris <b>MANUAL</b> diisi Asisten Manajer Finance.
      </p>
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}
      {data ? <TabelKas data={data} bagian={bagian} judulBagian={judulBagian} /> : null}
      {data ? <BawaanTahunLalu data={data} /> : null}
      {invoice.modal}
      <ModalBarisKas
        year={year}
        bagian={tambahDi}
        onTutup={() => setTambahDi(null)}
        onDitambah={(kode) => {
          setTerbuka((t) => new Set(t).add(kode));
          segarkan();
        }}
      />
      {data ? (
        <p className="mt-2 text-xs text-redup">
          Rupiah juta. Saldo kas terendah pada{' '}
          <b>
            {BULAN_PANJANG[data.saldoTerendah.bulan - 1]} {rupiahRingkas(data.saldoTerendah.nilai)}
          </b>
          ; saldo akhir tahun {rupiahRingkas(data.saldoAkhir[11] ?? 0)}. Anggaran Kas Mingguan per
          bulan diturunkan dari dokumen ini (K-18).
        </p>
      ) : null}
    </>
  );
}

function TabelKas({
  data,
  bagian,
  judulBagian,
}: {
  data: KasTahunan;
  bagian: (b: BagianKas) => ReactNode[];
  judulBagian: (t: string) => ReactNode;
}) {
  const per = (kode: string) => data.bagian.find((b) => b.kode === kode);
  const daftar = (kode: string[]) =>
    kode.flatMap((k) => {
      const b = per(k);
      return b ? bagian(b) : [];
    });
  const memoKosong = Array.from({ length: 12 }, () => '0.00');

  return (
    <BungkusTabel>
      <Tabel>
        <thead>
          <tr>
            <th className="lekat2 kiri0">Uraian</th>
            <th className="min-w-[186px]">Sumber</th>
            {BULAN_PENDEK.map((b) => (
              <th key={b} className="angka">
                {b}
              </th>
            ))}
            <th className="angka">Total {data.tahun}</th>
          </tr>
        </thead>
        <tbody>
          <Baris ragam="kelompok">
            <td className="lekat2 kiri0">A. SALDO AWAL KAS</td>
            <td>
              <Sumber sumber="jurnal" keterangan={data.saldoAwalTahun.keterangan} />
            </td>
            <SelDeret bulan={data.saldoAwal} total={null} />
          </Baris>
          {judulBagian('B. PENERIMAAN KAS')}
          {daftar(['B1', 'B2', 'B3'])}
          <Baris ragam="jumlah">
            <td className="lekat2 kiri0">TOTAL PENERIMAAN</td>
            <td />
            <SelDeret bulan={data.penerimaan.bulan} total={data.penerimaan.total} />
          </Baris>
          <Baris ragam="kelompok">
            <td className="lekat2 kiri0">C. TOTAL KAS TERSEDIA (A + B)</td>
            <td />
            <SelDeret bulan={data.tersedia} total={null} />
          </Baris>
          {judulBagian('D. PENGELUARAN KAS')}
          {daftar(['D1', 'D2', 'D3', 'D4'])}
          <Baris ragam="jumlah">
            <td className="lekat2 kiri0">TOTAL PENGELUARAN</td>
            <td />
            <SelDeret bulan={data.pengeluaran.bulan} total={data.pengeluaran.total} />
          </Baris>
          <Baris ragam="sorot">
            <td className="lekat2 kiri0">E. SURPLUS (DEFISIT) KAS</td>
            <td />
            <SelDeret bulan={data.surplus.bulan} total={data.surplus.total} />
          </Baris>
          <Baris ragam="sorot">
            <td className="lekat2 kiri0">F. SALDO AKHIR KAS</td>
            <td />
            <SelDeret bulan={data.saldoAkhir} total={data.saldoAkhir[11] ?? '0'} />
          </Baris>
          {judulBagian('MEMO — BAWAAN KE TAHUN BERIKUTNYA')}
          <tr>
            <td className="lekat2 kiri0 pl-[10px]">
              Piutang akhir bulan (invoice terbit, belum tertagih)
            </td>
            <td>
              <Sumber
                sumber="anggaran"
                keterangan={
                  data.memo.piutangAwal !== null
                    ? `Piutang awal ${juta(data.memo.piutangAwal)} + invoice − penagihan`
                    : 'Piutang awal + invoice − penagihan'
                }
              />
            </td>
            <SelDeret bulan={data.memo.piutang ?? memoKosong} total={null} />
          </tr>
          <tr>
            <td className="lekat2 kiri0 pl-[10px]">
              Hutang & kewajiban akhir tahun — dibayar {data.tahun + 1}
            </td>
            <td>
              <Sumber
                sumber="anggaran"
                keterangan={`Biaya Des ${data.tahun} yang jatuh tempo ${data.tahun + 1} (Aturan Waktu Kas)`}
              />
            </td>
            <SelDeret bulan={data.memo.hutang ?? memoKosong} total={null} />
          </tr>
        </tbody>
      </Tabel>
    </BungkusTabel>
  );
}
