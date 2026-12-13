/** Bagian Kas dan CAPEX, Status dokumen, dan pesan menurut peran (US-55, FR-50…FR-52). */
import { BULAN_PANJANG, BULAN_PENDEK, NAMA_CAKUPAN, type KodeCakupan } from '@hibudget/shared';
import type { Dasbor } from '../../api';
import {
  BilahKemajuan,
  Catatan,
  Cip,
  IsiKartu,
  Kartu,
  KepalaKartu,
  Kpi,
  type RagamCip,
} from '../../komponen';
import { GrafikGaris, Legenda } from './Grafik';
import { Bagian, Grid, juta, tampilPersen, tampilRp } from './pembantu';

const NAMA_STATUS: Record<string, string> = {
  draf: 'Draf',
  diajukan: 'Diajukan',
  berlaku: 'Berlaku',
  disetujui: 'Disetujui',
  ditutup: 'Ditutup',
};
const RAGAM_STATUS: Record<string, RagamCip> = {
  draf: 'netral',
  diajukan: 'ingat',
  berlaku: 'ok',
  disetujui: 'ok',
  ditutup: 'gelap',
};

export function CipStatus({ status }: { status: string | null }) {
  if (status === null) return <Cip>Belum dibuat</Cip>;
  return <Cip ragam={RAGAM_STATUS[status] ?? 'netral'}>{NAMA_STATUS[status] ?? status}</Cip>;
}

export function BagianKasCapex({ d }: { d: Dasbor }) {
  const { kas } = d;
  const label = d.periode.bulan.map((b) => BULAN_PENDEK[b - 1]!);
  const bankAda = kas.saldo.realisasi !== null;
  const namaBulan = BULAN_PENDEK[kas.saldo.bulan - 1];
  const selisih = Number(kas.saldo.selisih ?? 0);
  return (
    <Bagian judul="Kas dan CAPEX">
      <Grid kolom="g21">
        <Kartu className="mb-0">
          <KepalaKartu
            judul={
              <>
                Saldo kas akhir bulan: proyeksi vs realisasi <Cip>Rp juta</Cip>
              </>
            }
          />
          <IsiKartu>
            <GrafikGaris
              judul="Saldo kas akhir bulan"
              tinggi={190}
              label={label}
              deret={[
                {
                  nama: 'Proyeksi',
                  warna: '#9aa0aa',
                  data: kas.proyeksiBulan.map(juta),
                  putus: true,
                },
                { nama: 'Realisasi', warna: '#D52B39', data: kas.realisasiBulan.map(juta) },
              ]}
            />
            <Legenda
              item={[
                { nama: 'Proyeksi (anggaran kas)', warna: '#9aa0aa' },
                { nama: 'Realisasi (saldo bank di Jurnal)', warna: '#D52B39' },
              ]}
            />
          </IsiKartu>
        </Kartu>
        <div className="grid content-start gap-3.5">
          {bankAda ? (
            <Kpi
              label={`Saldo kas akhir ${namaBulan}`}
              nilai={tampilRp(kas.saldo.realisasi)}
              negatif={Number(kas.saldo.realisasi) < 0}
              keterangan={
                <>
                  Proyeksi {tampilRp(kas.saldo.proyeksi)} · selisih{' '}
                  <span data-selisih={selisih < 0 ? 'turun' : 'naik'}>
                    {tampilRp(kas.saldo.selisih)}
                  </span>
                </>
              }
            />
          ) : (
            <Kpi
              label={`Saldo kas akhir ${namaBulan} (proyeksi)`}
              nilai={tampilRp(kas.saldo.proyeksi)}
              keterangan="Realisasi dari saldo bank di Jurnal belum tersedia"
            />
          )}
          <Kpi
            label="CAPEX (perolehan aset)"
            nilai={tampilRp(kas.capex.realisasi ?? kas.capex.anggaran)}
            keterangan={
              kas.capex.realisasi !== null ? (
                <>
                  Anggaran {tampilRp(kas.capex.anggaran)} · {tampilPersen(kas.capex.rasio)}
                  {kas.capex.rasio !== null ? (
                    <BilahKemajuan
                      className="mt-1.5"
                      persen={kas.capex.rasio * 100}
                      label="Serapan CAPEX"
                    />
                  ) : null}
                </>
              ) : (
                'Anggaran periode'
              )
            }
          />
        </div>
      </Grid>
    </Bagian>
  );
}

export function KartuStatusDokumen({ d }: { d: Dasbor }) {
  return (
    <Kartu className="mt-3.5">
      <KepalaKartu
        judul={
          <>
            Status dokumen{' '}
            <span className="text-xs font-normal text-redup">
              (tidak terpengaruh filter periode)
            </span>
          </>
        }
      />
      <IsiKartu className="flex flex-wrap items-center gap-2">
        <span data-dokumen="tahunan">
          <b>Anggaran Tahunan {d.tahun}</b> <CipStatus status={d.statusDokumen.tahunan} />
        </span>
        <span className="h-5.5 w-px bg-garis" />
        {d.statusDokumen.kas.map((s, i) => (
          <span key={i} data-dokumen={`kas-${i + 1}`} title={`Anggaran Kas ${BULAN_PANJANG[i]}`}>
            <span className="text-[11px] text-redup">{BULAN_PENDEK[i]}</span>{' '}
            <CipStatus status={s} />
          </span>
        ))}
      </IsiKartu>
    </Kartu>
  );
}

/**
 * FR-52 — pesan kontekstual menurut peran. Penyetuju (GAF Manajer, Direktur) dilayani
 * `PesanPersetujuanDasbor`; di sini tugas penyusun dan pembatasan cakupan.
 * `sekarang` dapat disuntik agar uji deterministik.
 */
export function PesanPeranDasbor({
  d,
  peran,
  cakupan,
  pergiKe,
  sekarang = new Date(),
}: {
  d: Dasbor;
  peran: string[];
  cakupan: KodeCakupan;
  pergiKe: (kunci: string) => void;
  sekarang?: Date;
}) {
  if (cakupan !== 'all') {
    return (
      <Catatan>
        Cakupan Anda <b>{NAMA_CAKUPAN[cakupan]}</b>: pengisian anggaran terbatas pada akun berlokasi
        sama (K-30). Realisasi tidak diinput di HiBudget; seluruhnya datang dari Jurnal (BR-14).
      </Catatan>
    );
  }
  if (!peran.includes('amf')) return null;

  // Kas bulan berjalan dan bulan depan yang masih draf (mockup: `i <= S.month + 1`).
  const batas = d.tahun === sekarang.getFullYear() ? sekarang.getMonth() + 2 : 12;
  const draf: string[] = [];
  if (d.statusDokumen.tahunan === 'draf') draf.push(`Anggaran Tahunan ${d.tahun}`);
  d.statusDokumen.kas.forEach((s, i) => {
    if (s === 'draf' && i + 1 <= batas) draf.push(`Anggaran Kas ${BULAN_PANJANG[i]}`);
  });
  const tujuan = d.statusDokumen.tahunan === 'draf' ? 'tahunan' : 'kas';
  return (
    <Catatan>
      <b>Tugas Anda:</b>{' '}
      {draf.length ? `${draf.join(' · ')} masih berstatus draf.` : 'tidak ada dokumen draf.'}{' '}
      <a
        href={`#/${tujuan}`}
        className="font-semibold text-merek-tua underline underline-offset-2"
        onClick={(e) => {
          e.preventDefault();
          pergiKe(tujuan);
        }}
      >
        Buka →
      </a>
    </Catatan>
  );
}
