/** Bagian Pendapatan Dasbor (US-53, FR-47, K-35) — `row1`, grafik, dan kartu kategori pada mockup. */
import type { Dasbor, KategoriDasbor } from '../../api';
import {
  BilahKemajuan,
  IsiKartu,
  Kartu,
  KepalaKartu,
  Kpi,
  Cip,
  type RagamBilah,
} from '../../komponen';
import { BULAN_PENDEK, warnaSerapan } from '@hibudget/shared';
import { BlokPencapaian } from '../BlokPencapaian';
import { GrafikBatang, Legenda } from './Grafik';
import { Bagian, Grid, WARNA, angka, tampilPersen, tampilRp } from './pembantu';

const NAMA_KATEGORI: Record<KategoriDasbor['kategori'], { nama: string; warna: string }> = {
  carry_over: { nama: 'Carry Over', warna: '#8795a8' },
  contracted: { nama: 'Contracted Work', warna: '#D52B39' },
  committed: { nama: 'Committed Work', warna: '#2f3238' },
  leads: { nama: 'Leads', warna: '#e09a1f' },
};

const RAGAM: Record<'merah' | 'kuning' | 'hijau', RagamBilah> = {
  merah: 'bahaya',
  kuning: 'ingat',
  hijau: 'ok',
};

function Bilah({ rasio, label }: { rasio: number | null; label: string }) {
  const w = warnaSerapan(rasio);
  if (rasio === null || w === null) return null;
  return <BilahKemajuan persen={rasio * 100} ragam={RAGAM[w]} label={label} className="mt-1.5" />;
}

function BarisKategori({ k, ada }: { k: KategoriDasbor; ada: boolean }) {
  const meta = NAMA_KATEGORI[k.kategori];
  return (
    <div className="border-b border-garis2 py-2.25" data-kategori={k.kategori}>
      <div className="flex flex-col gap-0.5">
        <span>
          <i
            className="mr-1.75 inline-block h-2.5 w-2.5 rounded-xs"
            style={{ background: meta.warna }}
          />
          <b>{meta.nama}</b>
        </span>
        <span className="text-[11px] text-redup">
          {k.kategori === 'leads'
            ? 'Nilai proyek Leads tidak masuk rencana'
            : `Rencana (nilai proyek) ${tampilRp(k.anggaran)}`}
        </span>
      </div>
      {ada && k.invoice !== null && k.kas !== null ? (
        <div className="mt-1.5 grid grid-cols-[62px_1fr] items-center gap-2 text-xs">
          <span>Invoice</span>
          <span className="text-right tabular-nums">{tampilRp(k.invoice)}</span>
          <span>Kas</span>
          <span className="text-right tabular-nums">{tampilRp(k.kas)}</span>
        </div>
      ) : (
        <div className="mt-1 text-[11px] text-redup">Belum ada realisasi pada periode ini.</div>
      )}
    </div>
  );
}

export function BagianPendapatan({ d, pergiKe }: { d: Dasbor; pergiKe: (kunci: string) => void }) {
  const p = d.pendapatan;
  const ada = p.pendapatan !== null;
  const label = d.periode.bulan.map((b) => BULAN_PENDEK[b - 1]!);
  const nilai = (arr: (string | null)[]) => arr.map(angka);
  const omzet = Number(p.omzet ?? 0);
  const lalu = Number(p.omzetTahunLalu ?? 0);
  const ini = Number(p.omzetTahunIni ?? 0);
  return (
    <Bagian
      judul={
        <>
          Penjualan — target, rencana, dan realisasi <Cip ragam="info">Sumber: Jurnal</Cip>
        </>
      }
    >
      <Grid kolom="g4">
        <Kpi
          label="Target Penjualan tahunan"
          nilai={p.target === null ? 'Target belum diisi' : tampilRp(p.target)}
          keterangan={`Rencana penjualan ${d.periode.label}: ${tampilRp(p.anggaranPeriode)} (nilai proyek) · status dokumen ${d.dokumen.status}`}
        />
        <Kpi
          label={
            <>
              <b>Penjualan</b> — akrual tahun berjalan, termasuk PPN
            </>
          }
          nilai={tampilRp(p.pendapatan)}
          keterangan={
            ada ? (
              <>
                Serapan tahunan {tampilPersen(p.rasioPendapatan)} dari target (penjualan tanpa PPN
                year-to-date {tampilRp(p.penjualanTanpaPpnYtd)}) · periode ini tanpa PPN{' '}
                {tampilRp(p.pendapatanTanpaPpn)} · PPN {tampilRp(p.pajak)}
                <Bilah rasio={p.rasioPendapatan} label="Serapan penjualan" />
              </>
            ) : (
              'Belum ada realisasi'
            )
          }
        />
        <Kpi
          label={
            <>
              <b>Penerimaan Kas</b>
            </>
          }
          nilai={tampilRp(p.omzet)}
          keterangan={
            ada ? (
              <>
                <div>
                  (1) dari invoice terbit <b>tahun berjalan</b>: {tampilRp(p.omzetTahunIni)}
                </div>
                <div>
                  (2) dari invoice terbit <b>tahun lalu</b>: {tampilRp(p.omzetTahunLalu)}
                </div>
                <div>(3) total: {tampilRp(p.omzet)}</div>
                <div
                  className="mt-1.5 flex h-2 overflow-hidden rounded-[5px] bg-[#e2e9f2]"
                  role="img"
                  aria-label="Komposisi penerimaan kas: tahun lalu dan tahun ini"
                >
                  <i
                    style={{ width: `${omzet ? (lalu / omzet) * 100 : 0}%`, background: WARNA.abu }}
                  />
                  <i
                    style={{
                      width: `${omzet ? (ini / omzet) * 100 : 0}%`,
                      background: WARNA.merek,
                    }}
                  />
                </div>
                <div className="mt-1 text-[11px]">
                  <i
                    className="inline-block h-2 w-2 rounded-xs"
                    style={{ background: WARNA.abu }}
                  />{' '}
                  tahun lalu &nbsp;{' '}
                  <i
                    className="inline-block h-2 w-2 rounded-xs"
                    style={{ background: WARNA.merek }}
                  />{' '}
                  tahun ini
                </div>
              </>
            ) : (
              'Belum ada realisasi'
            )
          }
        />
        <Kpi
          label="Piutang terbuka akhir periode"
          nilai={tampilRp(p.piutangAkhir)}
          keterangan={
            ada
              ? `Piutang awal tahun ${tampilRp(p.piutangAwal)} + invoice − kas diterima · ${tampilPersen(p.rasioTertagih)} dari invoice periode ini sudah tertagih`
              : '—'
          }
        />
      </Grid>

      {d.pencapaian ? (
        <div className="mt-3.5">
          <BlokPencapaian data={d.pencapaian} tahun={d.tahun} />
        </div>
      ) : null}

      <Grid kolom="g21" className="mt-3.5">
        <Kartu className="mb-0">
          <KepalaKartu
            judul={
              <>
                Penjualan per bulan: rencana, invoice, kas <Cip>Rp</Cip>
              </>
            }
          />
          <IsiKartu>
            <GrafikBatang
              judul="Penjualan per bulan"
              label={label}
              deret={[
                { nama: 'Rencana (nilai proyek)', warna: WARNA.anggaran, data: nilai(p.anggaran) },
                { nama: 'Penjualan (invoice)', warna: WARNA.gelap, data: nilai(p.invoice) },
                { nama: 'Kas — invoice tahun ini', warna: WARNA.merek, data: nilai(p.kasIni) },
                { nama: 'Kas — invoice tahun lalu', warna: WARNA.abu, data: nilai(p.kasLalu) },
              ]}
            />
            <Legenda
              item={[
                { nama: 'Rencana penjualan (nilai proyek)', warna: WARNA.anggaran },
                { nama: 'Penjualan: invoice terbit (akrual)', warna: WARNA.gelap },
                { nama: 'Kas: pembayaran invoice tahun ini', warna: WARNA.merek },
                {
                  nama: 'Kas: pembayaran invoice tahun lalu (di luar penjualan tahun ini)',
                  warna: WARNA.abu,
                },
              ]}
            />
          </IsiKartu>
        </Kartu>
        <Kartu className="mb-0">
          <KepalaKartu judul="Per kategori" />
          <IsiKartu className="pt-1">
            {p.kategori.map((k) => (
              <BarisKategori key={k.kategori} k={k} ada={ada} />
            ))}
            {p.kategoriTakTerpetakan ? (
              <div className="border-b border-garis2 py-2.25 text-xs" data-kategori="takterpetakan">
                <b>Belum terpetakan ke proyek</b> · invoice{' '}
                {tampilRp(p.kategoriTakTerpetakan.invoice)} · kas{' '}
                {tampilRp(p.kategoriTakTerpetakan.kas)}
                <div className="mt-1 text-[11px] text-redup">
                  Produk Jurnal belum dipetakan (Sinkronisasi Jurnal → Pemetaan produk).
                </div>
              </div>
            ) : null}
            <div className="border-t border-garis py-2.25">
              <div className="flex justify-between">
                <span>
                  <i
                    className="mr-1.75 inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ background: WARNA.abu }}
                  />
                  <b>Pembayaran invoice tahun lalu</b>
                </span>
                <span className="num tabular-nums">{tampilRp(p.omzetTahunLalu)}</span>
              </div>
              <div className="mt-0.75 text-[11px] text-redup">
                Penjualannya sudah diakui tahun lalu, jadi tidak masuk penjualan tahun ini — tetapi
                termasuk penerimaan kas.
              </div>
            </div>
            <div className="mt-2 text-[11px] text-redup">
              Kategori mengikuti pemetaan master proyek.{' '}
              <a
                href="#/pend"
                className="font-semibold text-merek-tua underline underline-offset-2"
                onClick={(e) => {
                  e.preventDefault();
                  pergiKe('pend');
                }}
              >
                Rincian →
              </a>
            </div>
          </IsiKartu>
        </Kartu>
      </Grid>
    </Bagian>
  );
}
