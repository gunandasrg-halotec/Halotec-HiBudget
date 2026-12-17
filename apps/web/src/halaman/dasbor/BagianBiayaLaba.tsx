/** Bagian Biaya dan laba Dasbor (US-54, FR-48, FR-49, K-17) — HPP terpisah dari operasional. */
import { BULAN_PENDEK } from '@hibudget/shared';
import type { Dasbor } from '../../api';
import type { BiayaDasbor } from '../../api';
import {
  BilahKemajuan,
  BungkusTabel,
  Cip,
  IsiKartu,
  Kartu,
  KepalaKartu,
  Kpi,
  Serapan,
  Tabel,
} from '../../komponen';
import { warnaSerapan } from '@hibudget/shared';
import { GrafikBatang, Legenda } from './Grafik';
import { Bagian, Grid, WARNA, angka, tampilPersen, tampilRp } from './pembantu';

const RAGAM = { merah: 'bahaya', kuning: 'ingat', hijau: 'ok' } as const;

function BilahSerapan({ rasio, label }: { rasio: number | null; label: string }) {
  const w = warnaSerapan(rasio);
  if (rasio === null || w === null) return null;
  return <BilahKemajuan persen={rasio * 100} ragam={RAGAM[w]} label={label} className="mt-1.5" />;
}

function KpiBiaya({
  label,
  b,
  keteranganRealisasi,
}: {
  label: string;
  b: BiayaDasbor;
  keteranganRealisasi: string;
}) {
  const ada = b.realisasi !== null;
  return (
    <Kpi
      label={label}
      nilai={tampilRp(ada ? b.realisasi : b.anggaranPeriode)}
      keterangan={
        ada ? (
          <>
            Anggaran {tampilRp(b.anggaranPeriode)} · serapan {tampilPersen(b.rasio)}
            {keteranganRealisasi}
            <BilahSerapan rasio={b.rasio} label={`Serapan ${label}`} />
          </>
        ) : (
          'Anggaran periode'
        )
      }
    />
  );
}

function KpiLaba({
  label,
  anggaran,
  realisasi,
  catatan,
}: {
  label: string;
  anggaran: string;
  realisasi: string | null;
  catatan: string;
}) {
  const tampil = realisasi ?? anggaran;
  return (
    <Kpi
      label={label}
      nilai={tampilRp(tampil)}
      negatif={Number(tampil) < 0}
      keterangan={
        realisasi === null ? 'Anggaran periode' : `Anggaran ${tampilRp(anggaran)} · ${catatan}`
      }
    />
  );
}

function KartuBiaya({
  judul,
  sub,
  b,
  label,
  warna,
}: {
  judul: string;
  sub: string;
  b: BiayaDasbor;
  label: string[];
  warna: string;
}) {
  return (
    <Kartu className="mb-0">
      <KepalaKartu
        judul={
          <>
            {judul} <Cip>Rp</Cip>
          </>
        }
      />
      <IsiKartu>
        <div className="-mt-1 mb-1.5 text-[11px] text-redup">{sub}</div>
        <GrafikBatang
          judul={judul}
          tinggi={190}
          label={label}
          deret={[
            { nama: 'Anggaran', warna: WARNA.anggaran, data: b.anggaranBulan.map(angka) },
            { nama: 'Realisasi', warna, data: b.realisasiBulan.map(angka) },
          ]}
        />
        <Legenda
          item={[
            { nama: 'Anggaran', warna: WARNA.anggaran },
            { nama: 'Realisasi (Jurnal)', warna },
          ]}
        />
        <div className="mt-2.5 text-xs font-bold tracking-[0.04em] text-redup uppercase">
          Per kelompok akun
        </div>
        <BungkusTabel className="mt-1 max-h-none border-0">
          <Tabel>
            <thead>
              <tr>
                <th>Kelompok</th>
                <th className="text-right">Anggaran</th>
                <th className="text-right">Realisasi</th>
                <th>Serapan</th>
              </tr>
            </thead>
            <tbody>
              {b.kelompok.length === 0 ? (
                <tr>
                  <td colSpan={4}>Belum ada akun beranggaran pada kelompok ini.</td>
                </tr>
              ) : (
                b.kelompok.map((k) => (
                  <tr key={k.kode} data-kelompok={k.kode}>
                    <td>{k.nama}</td>
                    <td className="text-right tabular-nums">{tampilRp(k.anggaran)}</td>
                    <td className="text-right tabular-nums">{tampilRp(k.realisasi)}</td>
                    <td className="min-w-32.5">
                      <Serapan rasio={k.rasio} label={`Serapan ${k.nama}`} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Tabel>
        </BungkusTabel>
      </IsiKartu>
    </Kartu>
  );
}

export function BagianBiayaLaba({ d }: { d: Dasbor }) {
  const { biaya } = d;
  const label = d.periode.bulan.map((b) => BULAN_PENDEK[b - 1]!);
  return (
    <Bagian judul="Biaya dan laba — HPP (project) terpisah dari operasional">
      <Grid kolom="g4">
        <KpiBiaya label="HPP — biaya proyek" b={biaya.hpp} keteranganRealisasi="" />
        <KpiBiaya label="Beban operasional" b={biaya.opex} keteranganRealisasi="" />
        <KpiLaba
          label="Laba kotor (penjualan tanpa PPN − HPP)"
          anggaran={biaya.labaKotor.anggaran}
          realisasi={biaya.labaKotor.realisasi}
          catatan={`HPP = ${tampilPersen(biaya.rasioHppTerhadapPendapatan)} dari penjualan`}
        />
        <KpiLaba
          label="Laba operasional (laba kotor − operasional)"
          anggaran={biaya.labaOperasional.anggaran}
          realisasi={biaya.labaOperasional.realisasi}
          catatan={`beban operasional = ${tampilPersen(biaya.rasioOpexTerhadapPendapatan)} dari penjualan`}
        />
      </Grid>
      <Grid kolom="g2" className="mt-3.5">
        <KartuBiaya
          judul="HPP — biaya proyek: anggaran vs realisasi"
          sub="Pembelian, freight, gaji unit usaha, biaya proyek, dan maintenance (akun 5-xxxxx)"
          b={biaya.hpp}
          label={label}
          warna={WARNA.gelap}
        />
        <KartuBiaya
          judul="Beban operasional: anggaran vs realisasi"
          sub="Marketing, perjalanan, karyawan, GAF, dan kantor Medan/Jakarta (akun 6-xxxxx)"
          b={biaya.opex}
          label={label}
          warna={WARNA.merek}
        />
      </Grid>
    </Bagian>
  );
}
