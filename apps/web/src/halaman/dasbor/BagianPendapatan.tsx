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
import { warnaSerapan } from '@hibudget/shared';
import { BULAN_PENDEK } from '@hibudget/shared';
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
  const anggaran = Number(k.anggaran);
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
        <span className="text-[11px] text-redup">Anggaran {tampilRp(k.anggaran)}</span>
      </div>
      {ada && anggaran > 0 && k.invoice !== null && k.kas !== null ? (
        <div className="mt-1.5 grid grid-cols-[62px_1fr_92px] items-center gap-2 text-xs">
          <span>Invoice</span>
          <BilahKemajuan persen={(k.rasioInvoice ?? 0) * 100} label={`Invoice ${meta.nama}`} />
          <span className="text-right tabular-nums">
            {tampilRp(k.invoice)} · {tampilPersen(k.rasioInvoice)}
          </span>
          <span>Kas</span>
          <BilahKemajuan persen={(k.rasioKas ?? 0) * 100} label={`Kas ${meta.nama}`} ragam="ok" />
          <span className="text-right tabular-nums">
            {tampilRp(k.kas)} · {tampilPersen(k.rasioKas)}
          </span>
        </div>
      ) : (
        <div className="mt-1 text-[11px] text-redup">
          {anggaran <= 0
            ? 'Tidak ada anggaran pada periode ini.'
            : 'Belum ada realisasi pada periode ini.'}
        </div>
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
          Penjualan — anggaran vs realisasi <Cip ragam="info">Sumber: Jurnal</Cip>
        </>
      }
    >
      <Grid kolom="g4">
        <Kpi
          label="Target penjualan"
          nilai={tampilRp(p.anggaranPeriode)}
          keterangan={`${d.periode.label} · status dokumen ${d.dokumen.status}`}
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
                {tampilPersen(p.rasioPendapatan)} dari target (penjualan tanpa PPN{' '}
                {tampilRp(p.pendapatanTanpaPpn)}) · PPN {tampilRp(p.pajak)} · invoice yang terbit
                pada periode ini, termasuk PPN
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
                Pembayaran invoice <b>tahun lalu</b> {tampilRp(p.omzetTahunLalu)} · invoice{' '}
                <b>tahun ini</b> {tampilRp(p.omzetTahunIni)}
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

      <Grid kolom="g21" className="mt-3.5">
        <Kartu className="mb-0">
          <KepalaKartu
            judul={
              <>
                Penjualan per bulan: anggaran, invoice, kas <Cip>Rp</Cip>
              </>
            }
          />
          <IsiKartu>
            <GrafikBatang
              judul="Penjualan per bulan"
              label={label}
              deret={[
                { nama: 'Anggaran', warna: WARNA.anggaran, data: nilai(p.anggaran) },
                { nama: 'Penjualan (invoice)', warna: WARNA.gelap, data: nilai(p.invoice) },
                { nama: 'Kas — invoice tahun ini', warna: WARNA.merek, data: nilai(p.kasIni) },
                { nama: 'Kas — invoice tahun lalu', warna: WARNA.abu, data: nilai(p.kasLalu) },
              ]}
            />
            <Legenda
              item={[
                { nama: 'Target penjualan', warna: WARNA.anggaran },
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
                Penjualannya sudah diakui tahun lalu, jadi tidak masuk target penjualan tahun ini —
                tetapi termasuk penerimaan kas.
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
