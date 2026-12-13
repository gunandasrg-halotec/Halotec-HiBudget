/**
 * Layar Sinkronisasi Jurnal (US-51, FR-30, FR-36, FR-37, K-03) — mockup v1.0 `P.sync`:
 * tiga kartu ringkasan (sumber data, pembaruan terakhir, periode tercakup), catatan keadaan,
 * tabel "Data yang dipakai HiBudget", dan riwayat sinkronisasi. Saat MCP tidak tersedia layar
 * menjelaskan keadaan nonaktif dan fitur lain tetap berjalan (FR-37).
 *
 * Impor CSV buku besar (FR-36a, US-64…US-66): tombol membuka `ModalImporCsv`; saat MCP tidak
 * tersedia, layar menandai mode cadangan dan memuat riwayat impor.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bolehKemampuan, BULAN_PENDEK, type KodePeran } from '@hibudget/shared';
import {
  GalatApi,
  ambilRiwayatImpor,
  ambilStatusSinkron,
  picuSinkron,
  type RunSinkron,
  type StatusSinkron,
} from '../api';
import {
  BungkusTabel,
  Catatan,
  Cip,
  IsiKartu,
  Kartu,
  KepalaKartu,
  Kpi,
  Tabel,
  Tombol,
  useToast,
  type RagamCip,
} from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { KartuPemetaanProduk } from './sinkronisasi/KartuPemetaanProduk';
import { ModalImporCsv } from './sinkronisasi/ModalImporCsv';

const JEDA_POLLING_MS = 2000;

/** `2027-03-30T09:41:00Z` → `30 Mar 2027 09:41` (waktu setempat). */
export function waktuSinkron(iso: string | null): string {
  if (!iso) return '—';
  const w = new Date(iso);
  if (Number.isNaN(w.getTime())) return iso;
  const d = (n: number) => String(n).padStart(2, '0');
  return `${w.getDate()} ${BULAN_PENDEK[w.getMonth()]} ${w.getFullYear()} ${d(w.getHours())}:${d(w.getMinutes())}`;
}

/** `2027-01-01`…`2027-03-31` → `Jan–Mar 2027`. */
export function periodeSinkron(dari: string | null, sampai: string | null): string {
  if (!dari || !sampai) return '—';
  const [t1, b1] = dari.split('-').map(Number);
  const [t2, b2] = sampai.split('-').map(Number);
  const nama = (b: number | undefined) => BULAN_PENDEK[(b ?? 1) - 1];
  if (t1 === t2) return b1 === b2 ? `${nama(b1)} ${t1}` : `${nama(b1)}–${nama(b2)} ${t1}`;
  return `${nama(b1)} ${t1}–${nama(b2)} ${t2}`;
}

const RAGAM_STATUS: Record<RunSinkron['status'], RagamCip> = {
  berjalan: 'info',
  selesai: 'ok',
  gagal: 'bahaya',
};
const NAMA_STATUS: Record<RunSinkron['status'], string> = {
  berjalan: 'Berjalan',
  selesai: 'Berhasil',
  gagal: 'Gagal',
};

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Sinkronisasi gagal dipicu. Coba lagi.';
}

function ringkasHasil(r: RunSinkron): ReactNode {
  if (r.status === 'berjalan') return <Cip ragam="info">Berjalan…</Cip>;
  if (r.status === 'gagal') {
    return (
      <>
        <Cip ragam="bahaya">Gagal</Cip>
        {r.galat ? <div className="mt-1 text-xs text-redup">{r.galat}</div> : null}
      </>
    );
  }
  const n = (k: string) => Number(r.counts?.[k] ?? 0);
  const baris = n('labaRugi') + n('invoice') + n('penerimaan') + n('saldoBank') + n('capex');
  return (
    <>
      <Cip ragam="ok">Berhasil</Cip>
      <div className="mt-1 text-xs text-redup">{baris.toLocaleString('id-ID')} baris realisasi</div>
    </>
  );
}

const LANGKAH_CSV: [string, string][] = [
  [
    '1. Ekspor dari Jurnal',
    'Di Mekari Jurnal: Laporan → Buku Besar → pilih periode → Ekspor CSV, seluruh akun.',
  ],
  ['2. Unggah berkas', 'Berkas disimpan sebagai lampiran impor beserta pengunggah dan waktunya.'],
  ['3. Pemetaan kolom', 'HiBudget mencocokkan kolom berkas dengan kolom yang dibutuhkan.'],
  [
    '4. Pratinjau & validasi',
    'Keseimbangan debit–kredit, periode, akun tidak dikenal, dan baris ganda diperiksa dulu.',
  ],
  [
    '5. Terapkan',
    'Realisasi periode itu diganti hasil impor, bukan ditambah. Anggaran tidak pernah diubah.',
  ],
];

export function HalamanSinkronisasi() {
  const pengguna = usePenggunaMasuk();
  const { tampilkan } = useToast();
  const klien = useQueryClient();
  const [impor, setImpor] = useState(false);
  const boleh = bolehKemampuan(pengguna.peran as KodePeran[], pengguna.super, 'picu_sinkronisasi');

  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['sinkron-status'],
    queryFn: ambilStatusSinkron,
    // Selama sinkron berjalan di antrean, layar memuat ulang sendiri sampai selesai.
    refetchInterval: (q) => (q.state.data?.sedangBerjalan ? JEDA_POLLING_MS : false),
  });

  const { data: riwayatImpor } = useQuery({
    queryKey: ['riwayat-impor'],
    queryFn: ambilRiwayatImpor,
    enabled: boleh,
  });

  const picu = useMutation({
    mutationFn: picuSinkron,
    onSuccess: (r) => {
      tampilkan(
        r.status === 'gagal'
          ? 'Sinkron gagal; data realisasi lama tetap dipakai.'
          : r.status === 'berjalan'
            ? 'Sinkron dimulai.'
            : 'Sinkron selesai.',
      );
      void klien.invalidateQueries({ queryKey: ['sinkron-status'] });
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  useEffect(() => {
    if (picu.isSuccess) void refetch();
  }, [picu.isSuccess, refetch]);

  const aksi = (s: StatusSinkron | undefined) => (
    <div className="flex items-center gap-2">
      {boleh ? (
        <Tombol
          ragam={s && !s.tersedia ? 'utama' : 'biasa'}
          title="Jalur cadangan saat MCP Jurnal tidak tersedia (FR-36a)"
          onClick={() => setImpor(true)}
        >
          Impor CSV buku besar
        </Tombol>
      ) : null}
      {boleh ? (
        <Tombol
          ragam="utama"
          disabled={!s || !s.tersedia || s.sedangBerjalan || picu.isPending}
          onClick={() => picu.mutate()}
        >
          {picu.isPending || s?.sedangBerjalan ? 'Menyinkronkan…' : 'Sinkronkan sekarang'}
        </Tombol>
      ) : null}
    </div>
  );

  const kepala = (s?: StatusSinkron) => (
    <KepalaLayar
      judul="Sinkronisasi Jurnal"
      keterangan="Realisasi ditarik dari Mekari Jurnal lewat MCP (K-03). HiBudget hanya membaca dan tidak pernah menulis ke Jurnal. Bila akses MCP tertutup, realisasi dapat diisi dari berkas CSV buku besar yang diekspor dari Jurnal (K-27)."
      kode={['FR-30', 'FR-36', 'FR-36a', 'FR-37', 'K-03', 'K-27']}
      aksi={aksi(s)}
    />
  );

  if (isPending) {
    return (
      <IsiHalaman>
        {kepala()}
        <Catatan>Memuat status sinkronisasi…</Catatan>
      </IsiHalaman>
    );
  }
  if (error || !data) {
    return (
      <IsiHalaman>
        {kepala()}
        <Catatan ragam="bahaya">
          {error instanceof GalatApi ? error.message : 'Status sinkronisasi gagal dimuat.'}
        </Catatan>
      </IsiHalaman>
    );
  }

  const s = data;
  const adaData = s.terakhirBerhasil !== null;
  const dariCsv = s.sumber === 'csv';
  const imporTerakhir = riwayatImpor?.find((r) => r.hasil === 'diterapkan') ?? null;
  const sumberTeks =
    s.sumber === 'tidak_ada' ? (
      <span className="text-bahaya">Tidak ada</span>
    ) : dariCsv ? (
      <span className="text-merek">Impor CSV</span>
    ) : (
      <span className="text-ok">MCP Jurnal{s.gateway === 'tiruan' ? ' (tiruan)' : ''}</span>
    );

  return (
    <IsiHalaman>
      {kepala(s)}

      <div className="mb-3.5 grid grid-cols-3 gap-3.5 max-[1100px]:grid-cols-1">
        <Kpi
          label="Sumber data realisasi"
          nilai={<span className="text-xl">{sumberTeks}</span>}
          keterangan={
            dariCsv
              ? s.tersedia
                ? 'Impor CSV terbaru — sinkron MCP berikutnya mengambil alih'
                : 'MCP tidak tersedia — memakai berkas buku besar'
              : s.tersedia
                ? 'MCP terhubung — sinkron otomatis'
                : adaData
                  ? 'MCP tidak tersedia — memakai data sinkron terakhir'
                  : 'MCP tidak tersedia dan belum ada data realisasi'
          }
        />
        <Kpi
          label="Pembaruan terakhir"
          nilai={<span className="text-xl">{waktuSinkron(s.terakhirBerhasil)}</span>}
          keterangan={
            dariCsv && imporTerakhir
              ? `Berkas ${imporTerakhir.namaBerkas} · oleh ${imporTerakhir.diunggahOleh ?? '—'}`
              : `Terjadwal: ${s.jadwal} · dapat dipicu manual`
          }
        />
        <Kpi
          label="Periode realisasi tercakup"
          nilai={<span className="text-xl">{periodeSinkron(s.periodeDari, s.periodeSampai)}</span>}
          keterangan={
            dariCsv && imporTerakhir?.baris
              ? `${imporTerakhir.baris.toLocaleString('id-ID')} baris jurnal · debit = kredit`
              : 'Hanya tahun anggaran Berlaku/Ditutup dan bulan kas Disetujui/Ditutup (RUL-25)'
          }
        />
      </div>

      {dariCsv ? (
        <Catatan>
          <b>Mode cadangan aktif.</b> Realisasi berasal dari impor CSV buku besar, bukan dari MCP.
          Angka realisasi tetap tampil di dasbor dan laporan, dengan penanda sumber “Impor CSV”.
          Begitu MCP tersedia kembali, sinkronisasi otomatis mengambil alih dan data impor menjadi
          riwayat.
        </Catatan>
      ) : null}
      {!s.tersedia && !dariCsv ? (
        <Catatan ragam="bahaya">
          <b>MCP Jurnal tidak tersedia.</b> {s.pesanTakTersedia ?? ''} Modul realisasi
          dinonaktifkan; penyusunan dan persetujuan anggaran tetap berjalan (FR-37). Sebagai
          cadangan, gunakan <b>Impor CSV buku besar</b> (K-27).
          {adaData ? ' Angka realisasi yang tampil berasal dari sinkron terakhir.' : null}
        </Catatan>
      ) : null}
      {s.sedangBerjalan ? <Catatan>Sinkronisasi sedang berjalan…</Catatan> : null}
      {s.tersedia && !adaData && !s.sedangBerjalan ? (
        <Catatan>
          Belum ada sinkronisasi yang berhasil. Realisasi baru ditarik untuk tahun anggaran
          berstatus Berlaku/Ditutup (BR-25).
        </Catatan>
      ) : null}

      <div className="grid grid-cols-[2fr_1fr] gap-3.5 max-[1100px]:grid-cols-1">
        <Kartu>
          <KepalaKartu judul="Data yang dipakai HiBudget" />
          <IsiKartu>
            <BungkusTabel className="max-h-none border-0">
              <Tabel>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Dipakai untuk</th>
                    <th className="text-right tabular-nums">Tersimpan</th>
                  </tr>
                </thead>
                <tbody>
                  {s.data.map((d) => (
                    <tr key={d.kode}>
                      <td>
                        <b>{d.nama}</b>
                      </td>
                      <td>{d.dipakaiUntuk}</td>
                      <td className="text-right tabular-nums">
                        {d.jumlah.toLocaleString('id-ID')} {d.satuan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            </BungkusTabel>
            {dariCsv ? (
              <div className="mt-2 text-xs text-redup">
                Buku besar tidak memuat daftar piutang terbuka per invoice: selama mode cadangan,
                saldo piutang awal pada Anggaran Kas Tahunan diisi manual atau dari ekspor Aged
                Receivables terpisah (BR-29).
              </div>
            ) : null}
          </IsiKartu>
        </Kartu>

        <Kartu>
          <KepalaKartu
            judul="Jalur cadangan: impor CSV buku besar"
            aksi={<Cip ragam={dariCsv ? 'ingat' : 'netral'}>{dariCsv ? 'Aktif' : 'Siaga'}</Cip>}
          />
          <IsiKartu>
            {LANGKAH_CSV.map(([judul, isi]) => (
              <div key={judul} className="border-b border-garis2 py-2 last:border-b-0">
                <b>{judul}</b>
                <div className="mt-0.75 text-xs text-redup">{isi}</div>
              </div>
            ))}
            <div className="mt-2 text-xs text-redup">
              Impor hanya menulis data realisasi; anggaran tidak pernah diubah oleh impor. HiBudget
              tetap tidak pernah menulis ke Jurnal (K-03, BR-14, BR-27).
            </div>
          </IsiKartu>
        </Kartu>
      </div>

      {riwayatImpor && riwayatImpor.length > 0 ? (
        <Kartu className="mt-3.5">
          <KepalaKartu judul="Riwayat impor" />
          <IsiKartu>
            <BungkusTabel className="max-h-none border-0">
              <Tabel>
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Berkas</th>
                    <th>Periode</th>
                    <th className="text-right tabular-nums">Baris</th>
                    <th>Oleh</th>
                    <th>Hasil</th>
                  </tr>
                </thead>
                <tbody>
                  {riwayatImpor.map((r) => (
                    <tr key={r.id}>
                      <td className="font-mono text-xs whitespace-nowrap">
                        {waktuSinkron(r.diterapkanPada ?? r.diunggahPada)}
                      </td>
                      <td>{r.namaBerkas}</td>
                      <td>
                        {r.periode
                          ? periodeSinkron(
                              `${r.periode.tahun}-${String(r.periode.dariBulan).padStart(2, '0')}-01`,
                              `${r.periode.tahun}-${String(r.periode.sampaiBulan).padStart(2, '0')}-01`,
                            )
                          : '—'}
                      </td>
                      <td className="text-right tabular-nums">
                        {r.baris === null ? '—' : r.baris.toLocaleString('id-ID')}
                      </td>
                      <td>{r.diunggahOleh ?? '—'}</td>
                      <td>
                        {r.hasil === 'diterapkan' ? (
                          <Cip ragam="ok">Berhasil · {r.galat} galat</Cip>
                        ) : (
                          <Cip>Belum diterapkan</Cip>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            </BungkusTabel>
          </IsiKartu>
        </Kartu>
      ) : null}

      <Kartu className="mt-3.5">
        <KepalaKartu judul="Riwayat sinkronisasi" />
        <IsiKartu>
          <BungkusTabel className="max-h-none border-0">
            <Tabel>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Pemicu</th>
                  <th>Periode</th>
                  <th>Oleh</th>
                  <th>Hasil</th>
                </tr>
              </thead>
              <tbody>
                {s.riwayat.length === 0 ? (
                  <tr>
                    <td colSpan={5}>Belum ada sinkronisasi.</td>
                  </tr>
                ) : (
                  s.riwayat.map((r) => (
                    <tr key={r.id}>
                      <td className="font-mono text-xs whitespace-nowrap">
                        {waktuSinkron(r.mulai)}
                      </td>
                      <td>{r.pemicu === 'manual' ? 'Manual' : 'Terjadwal 06:00'}</td>
                      <td>{periodeSinkron(r.periodeDari, r.periodeSampai)}</td>
                      <td>{r.oleh ?? 'Sistem'}</td>
                      <td data-status={RAGAM_STATUS[r.status]} aria-label={NAMA_STATUS[r.status]}>
                        {ringkasHasil(r)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Tabel>
          </BungkusTabel>
        </IsiKartu>
      </Kartu>

      <ModalImporCsv terbuka={impor} onTutup={() => setImpor(false)} />

      {/* US-52 — produk Jurnal yang belum dipetakan ke proyek */}
      {adaData ? <KartuPemetaanProduk /> : null}
    </IsiHalaman>
  );
}
