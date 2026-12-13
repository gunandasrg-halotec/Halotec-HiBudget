/**
 * Layar Anggaran Kas Mingguan (US-42, FR-15, FR-16, FR-20, FR-23a, RUL-15, RUL-16, BR-06) —
 * mockup v1.0 `P.kas`: tab dua belas bulan dengan titik status, cip status dan versi, catatan
 * menurut status, lalu tabel A saldo awal, B penerimaan, C kas tersedia, D pengeluaran, E saldo
 * akhir dengan kolom Mg 1–4, Total bulan, Dari kas tahunan, dan Selisih.
 *
 * Bulan yang belum punya dokumen menampilkan tombol "Buat anggaran kas" (Asisten Manajer
 * Finance). Pembangkitan baris (US-43), pengisian (US-44), penyuntingan setelah Disetujui
 * (US-45), dan ekspor (US-46) menempel pada layar ini.
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BULAN_PANJANG,
  BULAN_PENDEK,
  NAMA_MINGGU,
  bolehKemampuan,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilAnggaranKas,
  ambilLembarKas,
  ambilTahunAnggaran,
  bangkitkanAnggaranKas,
  hapusBarisKasBulanan,
  ubahNilaiKas,
  type BarisKasBulanan,
  type RincianAnggaranKas,
} from '../api';
import {
  Baris,
  BungkusTabel,
  Catatan,
  Cip,
  Tabel,
  Tombol,
  useToast,
  type RagamCip,
} from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { LencanaSumber } from './anggaran-tahunan/TabKasTahunan';
import { SelIsian, SelNilai, juta } from './anggaran-tahunan/sel';
import { ModalBarisKasBulanan } from './anggaran-kas/ModalBarisKasBulanan';
import { TombolTransisiKas } from './anggaran-kas/TombolTransisiKas';

type Status = RincianAnggaranKas['status'];

const RAGAM_STATUS: Record<Status, RagamCip> = {
  draf: 'netral',
  diajukan: 'ingat',
  disetujui: 'ok',
  ditutup: 'gelap',
};
const WARNA_TITIK: Record<Status, string> = {
  draf: '#b8c1be',
  diajukan: '#e09a1f',
  disetujui: '#17794a',
  ditutup: '#3a3b40',
};

/** Bulan awal dari `#/kas?bulan=3` (tautan Kotak Persetujuan); selain itu bulan berjalan. */
export function bulanAwal(): number {
  const q = /[?&]bulan=(\d{1,2})/.exec(window.location.hash);
  const b = q ? Number(q[1]) : NaN;
  return b >= 1 && b <= 12 ? b : 1;
}

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Anggaran kas gagal dimuat.';
}

const ukuran = { minWidth: 300 };

export function HalamanAnggaranKas() {
  const saya = usePenggunaMasuk();
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const { year } = useTahunTerpilih();
  const [bulan, setBulan] = useState(bulanAwal);
  const bolehBuat = bolehKemampuan(saya.peran as KodePeran[], saya.super, 'isi_anggaran_kas');

  // Status tiap bulan untuk titik pada tab: dibaca dari Kotak? Tidak tersedia untuk draf, jadi
  // ditandai dari dokumen yang sudah dimuat (`statusBulan`).
  const [statusBulan, setStatusBulan] = useState<Partial<Record<number, Status>>>({});

  const { data, error } = useQuery({
    queryKey: ['anggaran-kas', year, bulan],
    queryFn: () => ambilAnggaranKas(year!, bulan),
    enabled: year !== null,
    retry: false,
  });
  useEffect(() => {
    if (data)
      setStatusBulan((s) => (s[bulan] === data.status ? s : { ...s, [bulan]: data.status }));
  }, [data, bulan]);
  const belumAda = error instanceof GalatApi && error.status === 404;

  if (tahun && year === null) {
    return (
      <IsiHalaman>
        <Catatan>Belum ada tahun anggaran. Buat lebih dulu di layar Tahun Anggaran.</Catatan>
      </IsiHalaman>
    );
  }

  const tab = (
    <div role="tablist" className="mb-3.5 flex flex-wrap gap-0.5 border-b border-garis">
      {BULAN_PENDEK.map((m, i) => {
        const aktif = i + 1 === bulan;
        const st = statusBulan[i + 1];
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
            {m}{' '}
            <span
              className="inline-block h-[7px] w-[7px] rounded-full"
              style={{ background: st ? WARNA_TITIK[st] : '#e4e7ee' }}
            />
          </button>
        );
      })}
    </div>
  );

  const aksi = data ? (
    <div className="flex flex-wrap gap-2">
      <TombolEkspor dok={data} />
      {data.bolehSunting ? <TombolBarisManual dok={data} /> : null}
      {data.bolehSunting && data.status === 'draf' ? <TombolBangkitkan dok={data} /> : null}
      <TombolTransisiKas dok={data} />
    </div>
  ) : null;

  return (
    <IsiHalaman>
      <KepalaLayar
        judul={`Anggaran Kas Mingguan ${year ?? ''}`}
        keterangan={
          <>
            Disusun per bulan, dipecah per minggu. Pengeluaran dan penerimaan{' '}
            <b>diturunkan dari Anggaran Kas Tahunan</b> (tab Kas Tahunan pada Anggaran Tahunan)
            lewat Aturan Waktu Kas, ditambah invoice terbuka dari Jurnal dan baris manual. Rupiah
            juta.
          </>
        }
        kode={[
          'FR-15…FR-23c',
          'FR-25',
          'BR-06',
          'BR-13',
          'BR-21…BR-23',
          'K-05',
          'K-11',
          'K-12',
          'K-20',
          'K-21',
        ]}
        aksi={aksi}
      />
      {tab}
      {year !== null && error && !belumAda ? (
        <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan>
      ) : null}
      {year !== null && belumAda ? <BelumAda year={year} bulan={bulan} boleh={bolehBuat} /> : null}
      {data ? <IsiDokumen dok={data} /> : null}
    </IsiHalaman>
  );
}

/** US-46 — mengunduh lembar kas (PDF/XLSX) dengan kolom tanda tangan GAF Manajer (FR-23, K-22). */
function TombolEkspor({ dok }: { dok: RincianAnggaranKas }) {
  const { tampilkan } = useToast();
  const unduh = useMutation({
    mutationFn: async (format: 'pdf' | 'xlsx') => {
      const { blob, nama } = await ambilLembarKas(dok.year, dok.month, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  return (
    <>
      <Tombol disabled={unduh.isPending} onClick={() => unduh.mutate('pdf')}>
        Ekspor PDF
      </Tombol>
      <Tombol disabled={unduh.isPending} onClick={() => unduh.mutate('xlsx')}>
        Ekspor Excel
      </Tombol>
    </>
  );
}

/** US-44 — tombol "+ Baris manual" beserta modalnya (mockup `addKasRow`). */
function TombolBarisManual({ dok }: { dok: RincianAnggaranKas }) {
  const [terbuka, setTerbuka] = useState(false);
  return (
    <>
      <Tombol onClick={() => setTerbuka(true)}>+ Baris manual</Tombol>
      <ModalBarisKasBulanan dok={dok} terbuka={terbuka} onTutup={() => setTerbuka(false)} />
    </>
  );
}

/** US-43 — membangkitkan ulang baris turunan dari kas tahunan (RUL-14); hanya dokumen draf. */
function TombolBangkitkan({ dok }: { dok: RincianAnggaranKas }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const bangkit = useMutation({
    mutationFn: () => bangkitkanAnggaranKas(dok.year, dok.month),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['anggaran-kas', dok.year] });
      tampilkan('Baris dibangkitkan dari anggaran kas tahunan');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  return (
    <Tombol
      disabled={bangkit.isPending}
      title="Mengganti baris turunan dengan nilai terbaru dari kas tahunan; baris manual tetap"
      onClick={() => bangkit.mutate()}
    >
      Bangkitkan dari kas tahunan
    </Tombol>
  );
}

function BelumAda({ year, bulan, boleh }: { year: number; bulan: number; boleh: boolean }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const buat = useMutation({
    mutationFn: () => bangkitkanAnggaranKas(year, bulan),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['anggaran-kas', year] });
      tampilkan(`Anggaran Kas ${BULAN_PANJANG[bulan - 1]} ${year} dibuat`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  return (
    <Catatan>
      <b>
        Anggaran Kas {BULAN_PANJANG[bulan - 1]} {year} belum dibuat.
      </b>{' '}
      {boleh ? (
        <>
          Baris dibangkitkan dari anggaran kas tahunan; saldo awal dari saldo akhir bulan
          sebelumnya.{' '}
          <Tombol ragam="utama" disabled={buat.isPending} onClick={() => buat.mutate()}>
            Buat anggaran kas
          </Tombol>
        </>
      ) : (
        'Dokumen disusun Asisten Manajer Finance.'
      )}
    </Catatan>
  );
}

function CatatanStatus({ dok }: { dok: RincianAnggaranKas }) {
  if (dok.catatanTolak) {
    return (
      <Catatan ragam="bahaya">
        <b>Dikembalikan dengan catatan:</b> {dok.catatanTolak}
      </Catatan>
    );
  }
  if (dok.status === 'diajukan') {
    return (
      <Catatan ragam="ingat">
        <b>Menunggu keputusan</b> — dokumen terkunci sementara sampai GAF Manajer dan Direktur
        memutuskan (BR-02). Realisasi dari Jurnal belum ditarik untuk bulan ini.
      </Catatan>
    );
  }
  if (dok.status === 'draf') {
    return (
      <Catatan>
        Dokumen masih <b>draf</b>: realisasi belum ditarik dari Jurnal. Realisasi baru mengalir
        setelah dokumen <b>Disetujui</b> (K-20).
      </Catatan>
    );
  }
  if (dok.status === 'disetujui') {
    return (
      <Catatan ragam="ok">
        <b>Disetujui — anggaran kas tetap dapat diubah.</b> Anggaran kas mingguan bersifat dinamis:
        Asisten Manajer Finance masih dapat menyesuaikan nilai dan menambah baris manual, dan setiap
        perubahan tercatat di Log Audit. Realisasi dari Jurnal sudah ditarik untuk bulan ini.
        Dokumen terkunci setelah <b>Ditutup</b> oleh GAF Manajer atau Direktur (K-20).
      </Catatan>
    );
  }
  return (
    <Catatan ragam="ingat">
      <b>Ditutup dan terkunci.</b> Angka anggaran maupun realisasi bulan ini final. Hanya{' '}
      <b>Direktur</b> yang dapat membuka kembali bila diperlukan (K-20).
    </Catatan>
  );
}

function BarisKas({ b, dok }: { b: BarisKasBulanan; dok: RincianAnggaranKas }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const segarkan = () => void klien.invalidateQueries({ queryKey: ['anggaran-kas', dok.year] });
  const ubah = useMutation({
    mutationFn: (v: { week: number; amount: string }) =>
      ubahNilaiKas(dok.year, dok.month, [{ lineId: b.id, ...v }]),
    onSuccess: segarkan,
    onError: (e) => {
      segarkan();
      tampilkan(pesanGalat(e));
    },
  });
  const hapus = useMutation({
    mutationFn: () => hapusBarisKasBulanan(dok.year, dok.month, b.id),
    onSuccess: () => {
      segarkan();
      tampilkan('Baris dihapus');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  const selisih = b.selisih !== null && Number(b.selisih) !== 0;
  return (
    <Baris ragam={selisih || b.diLuarAnggaran ? 'sorot' : 'biasa'}>
      <td className="lekat2 kiri0" style={ukuran}>
        {b.label}
        {b.akun ? <span className="font-mono text-[11px] text-redup"> {b.akun}</span> : null}
        {b.diLuarAnggaran ? (
          <span className="ml-1 rounded bg-ingat-muda px-1 text-[11px] font-bold text-ingat">
            di luar anggaran
          </span>
        ) : null}
        {dok.bolehSunting && b.dapatDihapus ? (
          <button
            type="button"
            aria-label={`Hapus baris ${b.label}`}
            title="Hapus baris"
            disabled={hapus.isPending}
            className="ml-1.5 cursor-pointer bg-transparent p-0 text-bahaya disabled:opacity-45"
            onClick={() => {
              if (window.confirm(`Hapus baris "${b.label}"?`)) hapus.mutate();
            }}
          >
            ✕
          </button>
        ) : null}
      </td>
      <td>
        <LencanaSumber sumber={b.sumber} />{' '}
        {b.keterangan ? <span className="text-xs text-redup">{b.keterangan}</span> : null}
      </td>
      {b.minggu.map((v, w) => (
        <SelIsian
          key={w}
          nilai={v}
          boleh={dok.bolehSunting}
          label={`${b.label} Mg ${w + 1}`}
          onSimpan={(amount) => ubah.mutate({ week: w + 1, amount })}
        />
      ))}
      <SelNilai nilai={b.total} tebal />
      <td className="text-right tabular-nums">
        {b.dariKasTahunan !== null ? juta(b.dariKasTahunan) : '—'}
      </td>
      <td className={`text-right tabular-nums ${selisih ? 'text-bahaya' : ''}`}>
        {b.selisih !== null ? (selisih ? juta(b.selisih) : '0,0') : ''}
      </td>
    </Baris>
  );
}

function BarisJumlah({
  label,
  nilai,
  total,
  ragam,
  merah,
}: {
  label: ReactNode;
  nilai: string[];
  total: string;
  ragam: 'kelompok' | 'jumlah' | 'sorot';
  merah?: boolean;
}) {
  return (
    <Baris ragam={ragam}>
      <td className="lekat2 kiri0" colSpan={2}>
        {label}
      </td>
      {nilai.map((v, i) => (
        <td
          key={i}
          className={`text-right tabular-nums ${merah && Number(v) < 0 ? 'text-bahaya' : ''}`}
        >
          {juta(v)}
        </td>
      ))}
      <SelNilai nilai={total} tebal />
      <td colSpan={2} />
    </Baris>
  );
}

function IsiDokumen({ dok }: { dok: RincianAnggaranKas }) {
  const { minggu } = dok;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <b className="text-base">
          {BULAN_PANJANG[dok.month - 1]} {dok.year}
        </b>
        <Cip ragam={RAGAM_STATUS[dok.status]}>{dok.statusTampil}</Cip>
        {dok.status === 'diajukan' ? (
          <Cip ragam="ingat">
            Paralel: GAF Manajer {dok.persetujuan.gaf ? '✓' : '…'} · Direktur{' '}
            {dok.persetujuan.dir ? '✓' : '…'}
          </Cip>
        ) : null}
        <Cip ragam="merek">Versi 1</Cip>
        <span className="text-xs text-redup">
          Persetujuan: GAF Manajer ‖ Direktur (paralel) — Disetujui bila keduanya setuju.
        </span>
      </div>
      <CatatanStatus dok={dok} />
      <BungkusTabel>
        <Tabel>
          <thead>
            <tr>
              <th className="lekat2 kiri0">Uraian</th>
              <th className="min-w-[210px]">Sumber</th>
              {NAMA_MINGGU.map((n, i) => (
                <th key={n} className="angka" title={n}>
                  Mg {i + 1}
                </th>
              ))}
              <th className="angka">Total bulan</th>
              <th className="angka">Dari kas tahunan</th>
              <th className="angka">Selisih</th>
            </tr>
          </thead>
          <tbody>
            <BarisJumlah
              ragam="kelompok"
              label="A. SALDO AWAL"
              nilai={minggu.map((m) => m.awal)}
              total={dok.saldoAwalBulan}
            />
            <Baris ragam="bagian">
              <td className="lekat2 kiri0" colSpan={2}>
                B. PENERIMAAN
              </td>
              <td colSpan={7} />
            </Baris>
            {dok.penerimaan.map((b) => (
              <BarisKas key={b.id} b={b} dok={dok} />
            ))}
            <BarisJumlah
              ragam="jumlah"
              label="TOTAL PENERIMAAN"
              nilai={minggu.map((m) => m.penerimaan)}
              total={dok.totalPenerimaan}
            />
            <BarisJumlah
              ragam="kelompok"
              label="C. TOTAL KAS TERSEDIA"
              nilai={minggu.map((m) => m.tersedia)}
              total={dok.minggu[3]?.tersedia ?? '0'}
            />
            <Baris ragam="bagian">
              <td className="lekat2 kiri0" colSpan={2}>
                D. PENGELUARAN
              </td>
              <td colSpan={7} />
            </Baris>
            {dok.pengeluaran.map((b) => (
              <BarisKas key={b.id} b={b} dok={dok} />
            ))}
            <BarisJumlah
              ragam="jumlah"
              label="TOTAL PENGELUARAN"
              nilai={minggu.map((m) => m.pengeluaran)}
              total={dok.totalPengeluaran}
            />
            <BarisJumlah
              ragam="kelompok"
              label="E. SALDO AKHIR"
              nilai={minggu.map((m) => m.akhir)}
              total={dok.saldoAkhirBulan}
              merah
            />
          </tbody>
        </Tabel>
      </BungkusTabel>
      <p className="mt-2 text-xs text-redup">
        Baris kuning: total berbeda dari nilai turunan anggaran tahunan (BR-13). Baris MANUAL tidak
        berasal dari anggaran tahunan dan dilaporkan sebagai “di luar anggaran” (FR-21)
        {Number(dok.totalDiLuarAnggaran) !== 0 ? (
          <>: total {juta(dok.totalDiLuarAnggaran)}</>
        ) : null}
        . Realisasi per minggu tidak diinput di sini; lihat Laporan Kas Mingguan. Penyusutan
        (6-48000) non-kas dan tidak ikut anggaran kas.
      </p>
    </>
  );
}
