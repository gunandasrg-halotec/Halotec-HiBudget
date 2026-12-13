/**
 * Layar Pendapatan: Invoice vs Penerimaan Kas (US-58, FR-39, FR-55, BR-17, BR-30, K-35) —
 * mockup v1.0 `P.pend`. Dua basis berdampingan: pendapatan (invoice terbit, akrual) dan
 * omzet (seluruh kas diterima, dipecah pembayaran invoice tahun lalu dan tahun ini);
 * keduanya tidak pernah dijumlahkan. Realisasi di luar gerbang RUL-25 tampil "—".
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BULAN_PENDEK,
  NAMA_KATEGORI,
  WARNA_KATEGORI,
  formatJutaRp,
  formatPersen,
  type KategoriPendapatan,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilLaporanPendapatan,
  ambilTahunAnggaran,
  type BlokKategoriPendapatan,
  type DeretPendapatan,
} from '../api';
import {
  BungkusTabel,
  Catatan,
  IsiKartu,
  Kartu,
  KepalaKartu,
  PenandaSumberData,
  Pilihan,
  Tabel,
} from '../komponen';
import { GrafikPendapatan } from './pendapatan/GrafikPendapatan';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { TombolEksporLaporan } from './TombolEksporLaporan';

const SEL = 'text-right tabular-nums';

const jt = (v: string | null) => (v === null ? '—' : formatJutaRp(v));
const rasio = (r: number | null) => (r === null ? '—' : formatPersen(r));
const angka = (v: string | null) => (v === null ? null : Number(v));

function Sel({ d, bulan }: { d: DeretPendapatan; bulan: number[] }) {
  return (
    <>
      {bulan.map((b) => (
        <td key={b} className={SEL}>
          {jt(d.bulan[b - 1] ?? null)}
        </td>
      ))}
      <td className={SEL}>
        <b>{jt(d.total)}</b>
      </td>
    </>
  );
}

function Penanda({ warna }: { warna: string }) {
  return (
    <i
      className="mr-1.75 inline-block size-2.25 rounded-xs align-baseline"
      style={{ background: warna }}
    />
  );
}

function BlokKategori({
  k,
  bulan,
  kolom,
}: {
  k: BlokKategoriPendapatan;
  bulan: number[];
  kolom: number;
}) {
  const nama = k.kode === 'tak_terpetakan' ? 'Belum terpetakan ke proyek' : NAMA_KATEGORI[k.kode];
  const warna = k.kode === 'tak_terpetakan' ? '#b9bec7' : WARNA_KATEGORI[k.kode];
  return (
    <>
      <tr className="kelompok">
        <td colSpan={kolom}>
          <Penanda warna={warna} />
          {nama}
        </td>
      </tr>
      <tr>
        <td className="pl-5">Anggaran (akrual)</td>
        <Sel d={k.anggaran} bulan={bulan} />
        <td />
      </tr>
      <tr>
        <td className="pl-5">
          Realisasi berdasarkan <b>invoice</b>
        </td>
        <Sel d={k.invoice} bulan={bulan} />
        <td className={SEL}>{rasio(k.rasioInvoice)}</td>
      </tr>
      <tr>
        <td className="pl-5">
          Realisasi berdasarkan <b>penerimaan kas</b>
        </td>
        <Sel d={k.kas} bulan={bulan} />
        <td className={SEL}>{rasio(k.rasioKas)}</td>
      </tr>
      <tr className="jumlah">
        <td className="pl-5">Piutang akhir periode (invoice − kas)</td>
        <Sel d={k.piutang} bulan={bulan} />
        <td />
      </tr>
    </>
  );
}

export function HalamanPendapatan() {
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const [dari, setDari] = useState(1);
  const [sampai, setSampai] = useState(12);
  const year = tahun?.aktif ?? null;
  const { data, error, isPending } = useQuery({
    queryKey: ['laporan-pendapatan', year, dari, sampai],
    queryFn: () => ambilLaporanPendapatan(year!, dari, sampai),
    enabled: year !== null,
  });

  const pilihBulan = (nilai: number, ubah: (n: number) => void, label: string) => (
    <Pilihan
      aria-label={label}
      value={nilai}
      onChange={(e) => ubah(Number(e.target.value))}
      className="w-auto"
    >
      {BULAN_PENDEK.map((n, i) => (
        <option key={n} value={i + 1}>
          {n}
        </option>
      ))}
    </Pilihan>
  );

  const aksi = (
    <div className="flex items-center gap-2 text-xs text-redup">
      {year !== null ? (
        <TombolEksporLaporan jalur="revenue" kueri={`year=${year}&from=${dari}&to=${sampai}`} />
      ) : null}
      Periode
      {pilihBulan(
        dari,
        (n) => {
          setDari(n);
          if (n > sampai) setSampai(n);
        },
        'Bulan awal',
      )}
      s.d.
      {pilihBulan(
        sampai,
        (n) => {
          setSampai(n);
          if (n < dari) setDari(n);
        },
        'Bulan akhir',
      )}
    </div>
  );

  const kepala = (
    <KepalaLayar
      judul="Pendapatan: Invoice vs Penerimaan Kas"
      keterangan={
        <>
          Realisasi pendapatan ditampilkan dua basis berdampingan: <b>pendapatan</b> (invoice terbit
          tahun berjalan, akrual) dan <b>omzet</b> (seluruh kas diterima, termasuk pembayaran
          invoice tahun lalu).
        </>
      }
      kode={['FR-32', 'FR-33', 'FR-55', 'BR-05', 'BR-30', 'K-07', 'K-35']}
      aksi={aksi}
    />
  );

  if (isPending || !year) {
    return (
      <IsiHalaman>
        {kepala}
        <Catatan>Memuat laporan pendapatan…</Catatan>
      </IsiHalaman>
    );
  }
  if (error || !data) {
    return (
      <IsiHalaman>
        {kepala}
        <Catatan ragam="bahaya">
          {error instanceof GalatApi ? error.message : 'Laporan pendapatan gagal dimuat.'}
        </Catatan>
      </IsiHalaman>
    );
  }

  const bulan = Array.from({ length: data.sampai - data.dari + 1 }, (_, i) => data.dari + i);
  const kolom = bulan.length + 3;
  const t = data.total;
  const o = data.omzet;
  const adaTakTerpetakan =
    data.takTerpetakan.jumlahInvoice > 0 || Number(data.takTerpetakan.kas.total ?? 0) !== 0;
  const tanpaRealisasi = !data.tersedia.invoice.some(Boolean) && !data.tersedia.kas.some(Boolean);
  const judulRentang =
    data.dari === data.sampai
      ? `${BULAN_PENDEK[data.dari - 1]} ${data.tahun}`
      : `${BULAN_PENDEK[data.dari - 1]} s.d. ${BULAN_PENDEK[data.sampai - 1]} ${data.tahun}`;

  const nilaiGrafik = (d: DeretPendapatan) => d.bulan.map(angka);

  return (
    <IsiHalaman>
      {kepala}
      <PenandaSumberData />
      {data.catatan.map((c) => (
        <Catatan key={c} ragam={tanpaRealisasi ? 'ingat' : 'info'}>
          {c}
        </Catatan>
      ))}

      <div className="grid grid-cols-1 gap-3.5">
        <Kartu>
          <KepalaKartu judul={`Per kategori — ${judulRentang}`} />
          <IsiKartu>
            <BungkusTabel className="max-h-none border-0">
              <Tabel>
                <thead>
                  <tr>
                    <th>Uraian</th>
                    {bulan.map((b) => (
                      <th key={b} className={SEL}>
                        {BULAN_PENDEK[b - 1]}
                      </th>
                    ))}
                    <th className={SEL}>Total</th>
                    <th className={SEL}>% thd anggaran</th>
                  </tr>
                </thead>
                <tbody>
                  {data.kategori.map((k) => (
                    <BlokKategori key={k.kode} k={k} bulan={bulan} kolom={kolom} />
                  ))}
                  {adaTakTerpetakan ? (
                    <BlokKategori
                      k={{
                        kode: 'tak_terpetakan',
                        anggaran: { bulan: Array(12).fill(null), total: null },
                        invoice: data.takTerpetakan.invoice,
                        kas: data.takTerpetakan.kas,
                        piutang: { bulan: Array(12).fill(null), total: null },
                        rasioInvoice: null,
                        rasioKas: null,
                      }}
                      bulan={bulan}
                      kolom={kolom}
                    />
                  ) : null}
                  <tr className="bagian">
                    <td colSpan={kolom}>Omzet — seluruh kas diterima (K-35)</td>
                  </tr>
                  <tr>
                    <td className="pl-5">
                      <Penanda warna="#8795a8" />
                      Pembayaran invoice <b>tahun lalu</b>{' '}
                      <span className="text-xs text-redup">pendapatannya diakui tahun lalu</span>
                    </td>
                    <Sel d={o.tahunLalu} bulan={bulan} />
                    <td className={SEL}>—</td>
                  </tr>
                  <tr>
                    <td className="pl-5">
                      <Penanda warna="#d52b39" />
                      Pembayaran invoice <b>tahun ini</b>
                    </td>
                    <Sel d={o.tahunIni} bulan={bulan} />
                    <td className={SEL}>
                      {o.rasioKasTerhadapInvoice === null
                        ? '—'
                        : `${formatPersen(o.rasioKasTerhadapInvoice)} dari invoice`}
                    </td>
                  </tr>
                  <tr className="jumlah">
                    <td className="pl-5">TOTAL OMZET (kas diterima)</td>
                    <Sel d={o.total} bulan={bulan} />
                    <td className={SEL}>—</td>
                  </tr>
                  <tr className="jumlah">
                    <td className="pl-5">PENDAPATAN DIAKUI (invoice terbit tahun ini)</td>
                    <Sel d={o.pendapatanDiakui} bulan={bulan} />
                    <td className={SEL}>
                      {rasio(
                        t.anggaran.total && Number(t.anggaran.total) !== 0 && t.invoice.total
                          ? Number(t.invoice.total) / Number(t.anggaran.total)
                          : null,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="pl-5">Piutang akhir periode, seluruh invoice (RUL-21)</td>
                    <Sel d={t.piutang} bulan={bulan} />
                    <td className="text-xs text-redup">
                      {t.piutangAwal === null
                        ? 'tanpa piutang awal tahun'
                        : `awal ${jt(t.piutangAwal)} jt`}
                    </td>
                  </tr>
                </tbody>
              </Tabel>
            </BungkusTabel>
          </IsiKartu>
        </Kartu>

        <Kartu>
          <KepalaKartu judul="Total: anggaran, invoice, kas" />
          <IsiKartu>
            <GrafikPendapatan
              bulan={bulan}
              deret={[
                { nama: 'Anggaran', warna: '#b9bec7', nilai: nilaiGrafik(t.anggaran) },
                { nama: 'Invoice', warna: '#2f3238', nilai: nilaiGrafik(t.invoice) },
                { nama: 'Kas tahun ini', warna: '#d52b39', nilai: nilaiGrafik(t.kasTahunIni) },
                { nama: 'Kas tahun lalu', warna: '#8795a8', nilai: nilaiGrafik(t.kasTahunLalu) },
              ]}
            />
          </IsiKartu>
        </Kartu>
      </div>

      <Kartu className="mt-3.5">
        <KepalaKartu judul="Rincian per proyek (dari produk Jurnal)" />
        <IsiKartu>
          {data.proyek.kosongSebab ? (
            <Catatan ragam="ingat">{data.proyek.kosongSebab}</Catatan>
          ) : null}
          {data.proyek.jumlahInvoiceTakTerpetakan > 0 && data.proyek.invoiceTakTerpetakan ? (
            <div className="mb-2 text-xs text-redup">
              {data.proyek.jumlahInvoiceTakTerpetakan} invoice belum terpetakan ke proyek, senilai{' '}
              {jt(data.proyek.invoiceTakTerpetakan)} jt; tetap terhitung pada total.
            </div>
          ) : null}
          <BungkusTabel className="max-h-none border-0">
            <Tabel>
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Proyek</th>
                  <th>Kategori {data.tahun}</th>
                  <th className={SEL}>Invoice</th>
                  <th className={SEL}>Kas</th>
                </tr>
              </thead>
              <tbody>
                {data.proyek.baris.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-redup">
                      Belum ada proyek bertahun anggaran ini.
                    </td>
                  </tr>
                ) : (
                  data.proyek.baris.map((p) => (
                    <tr key={p.id}>
                      <td className="font-mono">{p.kode}</td>
                      <td>{p.nama}</td>
                      <td>
                        {p.kategori && p.kategori !== 'tak_terpetakan' ? (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              background: `${WARNA_KATEGORI[p.kategori as KategoriPendapatan]}20`,
                              color: WARNA_KATEGORI[p.kategori as KategoriPendapatan],
                            }}
                          >
                            {NAMA_KATEGORI[p.kategori as KategoriPendapatan].split(' (')[0]}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={SEL}>{jt(p.invoice)}</td>
                      <td className={SEL}>{jt(p.kas)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </Tabel>
          </BungkusTabel>
        </IsiKartu>
      </Kartu>
      <div className="mt-2 text-xs text-redup">
        Rupiah juta. Pendapatan dan omzet adalah dua ukuran berbeda dan tidak dijumlahkan (BR-30).
      </div>
    </IsiHalaman>
  );
}
