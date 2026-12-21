/**
 * Layar Pendapatan: Invoice vs Penerimaan Kas (US-58, FR-39, FR-55, BR-17, BR-30, K-35) —
 * mockup v1.0 `P.pend`. Dua basis berdampingan: pendapatan (invoice terbit, akrual) dan
 * omzet (seluruh kas diterima, dipecah pembayaran invoice tahun lalu dan tahun ini);
 * keduanya tidak pernah dijumlahkan. Realisasi di luar gerbang RUL-25 tampil "—".
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BULAN_PENDEK,
  NAMA_KATEGORI,
  WARNA_KATEGORI,
  formatUang,
  formatPersen,
  type KategoriPendapatan,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilLaporanPendapatan,
  type BlokKategoriPendapatan,
  type DeretPendapatan,
  type MarginRealisasi,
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
import { BlokPencapaian } from './BlokPencapaian';

const SEL = 'text-right tabular-nums';

const jt = (v: string | null) => (v === null ? '—' : formatUang(v));
const rasio = (r: number | null) => (r === null ? '—' : formatPersen(r));
const angka = (v: string | null) => (v === null ? null : Number(v));

/** US-99 (RUL-38) — HPP realisasi, margin realisasi (Rp) dan (%) dari transaksi bertag. */
function CelMarginRealisasi({ r }: { r: MarginRealisasi }) {
  if (!r.adaTransaksi) {
    return (
      <td colSpan={3} className="text-center text-xs text-redup">
        belum ada transaksi bertag
      </td>
    );
  }
  return (
    <>
      <td className={SEL}>{jt(r.hppRealisasi)}</td>
      <td className={`${SEL} ${r.margin !== null && Number(r.margin) < 0 ? 'text-bahaya' : ''}`}>
        {jt(r.margin)}
      </td>
      <td className={SEL}>{rasio(r.persen)}</td>
    </>
  );
}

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
        <td className="pl-5">Rencana (nilai proyek)</td>
        <Sel d={k.anggaran} bulan={bulan} />
      </tr>
      <tr>
        <td className="pl-5">
          Realisasi berdasarkan <b>invoice</b> (termasuk PPN)
        </td>
        <Sel d={k.invoice} bulan={bulan} />
      </tr>
      {k.kode === 'tak_terpetakan' ? null : (
        <tr>
          <td className="pl-5">
            Penjualan <b>tanpa PPN</b>
          </td>
          <Sel d={k.tanpaPpn} bulan={bulan} />
        </tr>
      )}
      <tr>
        <td className="pl-5">
          Realisasi berdasarkan <b>penerimaan kas</b>
        </td>
        <Sel d={k.kas} bulan={bulan} />
      </tr>
      <tr className="jumlah">
        <td className="pl-5">Piutang akhir periode (invoice − kas)</td>
        <Sel d={k.piutang} bulan={bulan} />
      </tr>
    </>
  );
}

export function HalamanPendapatan() {
  const [dari, setDari] = useState(1);
  const [sampai, setSampai] = useState(12);
  const { year } = useTahunTerpilih();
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
      judul="Penjualan: Invoice vs Penerimaan Kas"
      keterangan={
        <>
          Realisasi penjualan ditampilkan dua basis berdampingan: <b>penjualan</b> (invoice terbit
          tahun berjalan, akrual, termasuk PPN) dan <b>penerimaan kas</b> (seluruh kas diterima,
          termasuk pembayaran invoice tahun lalu).
        </>
      }
      aksi={aksi}
    />
  );

  if (isPending || !year) {
    return (
      <IsiHalaman>
        {kepala}
        <Catatan>Memuat laporan penjualan…</Catatan>
      </IsiHalaman>
    );
  }
  if (error || !data) {
    return (
      <IsiHalaman>
        {kepala}
        <Catatan ragam="bahaya">
          {error instanceof GalatApi ? error.message : 'Laporan penjualan gagal dimuat.'}
        </Catatan>
      </IsiHalaman>
    );
  }

  const bulan = Array.from({ length: data.sampai - data.dari + 1 }, (_, i) => data.dari + i);
  const kolom = bulan.length + 2;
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
      <Catatan ragam="info">
        Target Penjualan tanpa PPN (satu nilai per tahun dari Direktur). Serapan = penjualan tanpa
        PPN year-to-date ÷ target tahunan; penjualan dari invoice ditampilkan termasuk PPN dengan
        baris PPN terpisah. Rencana per bulan berasal dari nilai proyek.
      </Catatan>
      {data.total.bulanPpnBelumTerisi.length > 0 ? (
        <Catatan ragam="ingat">
          PPN belum terisi untuk{' '}
          {data.total.bulanPpnBelumTerisi.map((b) => BULAN_PENDEK[b - 1]).join(', ')}: penjualan
          bulan itu dianggap tanpa PPN. Tarik ulang invoice dari Jurnal bila seharusnya ada PPN.
        </Catatan>
      ) : null}
      {data.catatan.map((c) => (
        <Catatan key={c} ragam={tanpaRealisasi ? 'ingat' : 'info'}>
          {c}
        </Catatan>
      ))}

      <Kartu className="mb-3.5">
        <KepalaKartu judul="Serapan tahunan terhadap Target Penjualan" />
        <IsiKartu>
          {data.target === null ? (
            <span>Target belum diisi · serapan —</span>
          ) : (
            <span>
              Penjualan tanpa PPN year-to-date <b>{jt(data.serapan.penjualanTanpaPpnYtd)}</b> ÷
              target <b>{jt(data.target)}</b> = <b>{rasio(data.serapan.rasio)}</b>
            </span>
          )}
        </IsiKartu>
      </Kartu>
      <BlokPencapaian data={data.pencapaian} tahun={data.tahun} />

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
                        pajak: { bulan: Array(12).fill(null), total: null },
                        tanpaPpn: { bulan: Array(12).fill(null), total: null },
                        kas: data.takTerpetakan.kas,
                        piutang: { bulan: Array(12).fill(null), total: null },
                      }}
                      bulan={bulan}
                      kolom={kolom}
                    />
                  ) : null}
                  <tr className="bagian">
                    <td colSpan={kolom}>Penerimaan Kas — tiga angka</td>
                  </tr>
                  <tr>
                    <td className="pl-5">
                      <Penanda warna="#d52b39" />
                      (1) Penerimaan Kas dari invoice terbit <b>tahun berjalan</b>
                      {o.rasioKasTerhadapInvoice === null ? null : (
                        <span className="text-xs text-redup">
                          {' '}
                          · {formatPersen(o.rasioKasTerhadapInvoice)} dari invoice
                        </span>
                      )}
                    </td>
                    <Sel d={o.tahunIni} bulan={bulan} />
                  </tr>
                  <tr>
                    <td className="pl-5">
                      <Penanda warna="#8795a8" />
                      (2) Penerimaan Kas dari invoice terbit <b>tahun lalu</b>{' '}
                      <span className="text-xs text-redup">penjualannya diakui tahun lalu</span>
                    </td>
                    <Sel d={o.tahunLalu} bulan={bulan} />
                  </tr>
                  <tr className="jumlah">
                    <td className="pl-5">(3) TOTAL PENERIMAAN KAS</td>
                    <Sel d={o.total} bulan={bulan} />
                  </tr>
                  <tr className="jumlah">
                    <td className="pl-5">
                      PENJUALAN DIAKUI (invoice terbit tahun ini, termasuk PPN)
                    </td>
                    <Sel d={o.pendapatanDiakui} bulan={bulan} />
                  </tr>
                  <tr>
                    <td className="pl-5">PPN atas penjualan</td>
                    <Sel d={t.pajak} bulan={bulan} />
                  </tr>
                  <tr className="jumlah">
                    <td className="pl-5">PENJUALAN TANPA PPN (dasar serapan)</td>
                    <Sel d={t.tanpaPpn} bulan={bulan} />
                  </tr>
                  <tr>
                    <td className="pl-5">
                      Piutang akhir periode, seluruh invoice{' '}
                      <span className="text-xs text-redup">
                        (
                        {t.piutangAwal === null
                          ? 'tanpa piutang awal tahun'
                          : `awal ${jt(t.piutangAwal)}`}
                        )
                      </span>
                    </td>
                    <Sel d={t.piutang} bulan={bulan} />
                  </tr>
                </tbody>
              </Tabel>
            </BungkusTabel>
          </IsiKartu>
        </Kartu>

        <Kartu>
          <KepalaKartu judul="Total: rencana, invoice, kas" />
          <IsiKartu>
            <GrafikPendapatan
              bulan={bulan}
              deret={[
                { nama: 'Rencana', warna: '#b9bec7', nilai: nilaiGrafik(t.anggaran) },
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
              {jt(data.proyek.invoiceTakTerpetakan)}; tetap terhitung pada total.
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
                  <th className={SEL}>Nilai proyek</th>
                  <th className={SEL}>Invoice tanpa PPN</th>
                  <th className={SEL}>Invoice ÷ nilai proyek</th>
                  <th className={SEL}>HPP rencana</th>
                  <th className={SEL}>Margin rencana</th>
                  <th className={SEL}>HPP realisasi</th>
                  <th className={SEL}>Margin realisasi</th>
                  <th className={SEL}>Margin realisasi (%)</th>
                </tr>
              </thead>
              <tbody>
                {data.proyek.baris.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="text-center text-redup">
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
                      <td className={SEL}>{jt(p.nilaiProyek)}</td>
                      <td className={SEL}>{jt(p.invoiceTanpaPpn)}</td>
                      <td className={SEL}>
                        {p.tertaut ? (
                          rasio(p.rasioInvoice)
                        ) : (
                          <span className="text-xs text-redup">belum tertaut ke Jurnal</span>
                        )}
                      </td>
                      <td className={SEL}>{jt(p.hppRencana)}</td>
                      <td className={SEL}>
                        {p.marginRencana.hppBelumDiisi ? (
                          <span className="text-xs text-redup">HPP belum diisi</span>
                        ) : (
                          jt(p.marginRencana.margin)
                        )}
                      </td>
                      <CelMarginRealisasi r={p.realisasi} />
                    </tr>
                  ))
                )}
              </tbody>
            </Tabel>
          </BungkusTabel>
          <h3 className="mt-4 mb-1 text-sm font-semibold">Margin per kategori</h3>
          <BungkusTabel className="max-h-none border-0">
            <Tabel aria-label="Margin per kategori">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th className={SEL}>Nilai proyek</th>
                  <th className={SEL}>HPP rencana</th>
                  <th className={SEL}>Margin rencana</th>
                  <th className={SEL}>Invoice bertag</th>
                  <th className={SEL}>HPP realisasi</th>
                  <th className={SEL}>Margin realisasi</th>
                  <th className={SEL}>Margin realisasi (%)</th>
                </tr>
              </thead>
              <tbody>
                {data.proyek.margin.map((m) => (
                  <tr key={m.kategori}>
                    <td>{NAMA_KATEGORI[m.kategori]}</td>
                    <td className={SEL}>{jt(m.nilaiProyek)}</td>
                    <td className={SEL}>{jt(m.hppRencana)}</td>
                    <td className={SEL}>
                      {m.marginRencana.hppBelumDiisi ? (
                        <span className="text-xs text-redup">HPP belum diisi</span>
                      ) : (
                        jt(m.marginRencana.margin)
                      )}
                    </td>
                    {m.realisasi.adaTransaksi ? (
                      <>
                        <td className={SEL}>{jt(m.realisasi.invoiceTanpaPpn)}</td>
                        <CelMarginRealisasi r={m.realisasi} />
                      </>
                    ) : (
                      <td colSpan={4} className="text-center text-xs text-redup">
                        belum ada transaksi bertag
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Tabel>
          </BungkusTabel>
          <p className="mt-2 text-xs text-redup">
            Margin realisasi = invoice tanpa PPN − biaya pada transaksi Jurnal yang diberi tag sama
            dengan kode proyek. Dasbor tidak memuat margin pada sprint ini.
          </p>
        </IsiKartu>
      </Kartu>
      <Kartu className="mt-3.5">
        <KepalaKartu judul="Invoice terhadap nilai proyek per kategori" />
        <IsiKartu>
          <BungkusTabel className="max-h-none border-0">
            <Tabel aria-label="Invoice terhadap nilai proyek per kategori">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th className={SEL}>Nilai proyek (tertaut)</th>
                  <th className={SEL}>Invoice tanpa PPN</th>
                  <th className={SEL}>Persen</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {data.invoiceTerhadapProyek.map((r) => (
                  <tr key={r.kategori}>
                    <td>{NAMA_KATEGORI[r.kategori].split(' (')[0]}</td>
                    <td className={SEL}>{jt(r.nilaiProyek)}</td>
                    <td className={SEL}>{jt(r.invoiceTanpaPpn)}</td>
                    <td className={SEL}>{rasio(r.rasio)}</td>
                    <td className="text-xs text-redup">
                      {r.belumTertaut > 0 ? `${r.belumTertaut} proyek belum tertaut ke Jurnal` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          </BungkusTabel>
          <div className="mt-1 text-xs text-redup">
            Hanya Carry Over dan Berkontrak yang tertaut ke produk Jurnal. Committed Work dan Leads
            belum punya invoice, sehingga tampil &ldquo;belum tertaut ke Jurnal&rdquo;.
          </div>
        </IsiKartu>
      </Kartu>
      <div className="mt-2 text-xs text-redup">
        Rupiah. Penjualan dan penerimaan kas adalah dua ukuran berbeda dan tidak dijumlahkan.
      </div>
    </IsiHalaman>
  );
}
