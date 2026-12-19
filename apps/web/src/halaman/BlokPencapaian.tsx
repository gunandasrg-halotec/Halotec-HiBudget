/**
 * Blok pencapaian bertingkat (US-88 A, Sprint 14): nilai proyek terhadap Target Penjualan.
 * (a) Carry Over + Berkontrak, (b) + Committed Work — angka utama, (c) + Leads — potensi, hanya
 * informasi. Tiap tingkat: jumlah (Rp), persen terhadap target, dan sisa terhadap target.
 * Dipakai di tab Target Penjualan, Proyek & Kategori, dan Dasbor.
 */
import { formatPersen, formatUang } from '@hibudget/shared';
import type { Pencapaian } from '../api';
import { BilahKemajuan, Cip } from '../komponen';

const rp = (v: string | null) => (v === null ? '—' : formatUang(v));
const persen = (r: number | null) => (r === null ? '—' : formatPersen(r));

export function BlokPencapaian({ data, tahun }: { data: Pencapaian; tahun: number | null }) {
  return (
    <section
      aria-label="Pencapaian nilai proyek terhadap Target Penjualan"
      className="mb-3.5 rounded border border-garis bg-white p-3.5"
    >
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <b>Pencapaian nilai proyek{tahun ? ` ${tahun}` : ''}</b>
        <span className="text-xs text-redup">
          Target Penjualan: {data.target === null ? 'Target belum diisi' : <b>{rp(data.target)}</b>}{' '}
          · nilai proyek dianggap tanpa PPN
        </span>
      </div>
      <div className="grid gap-2">
        {data.tingkat.map((t) => (
          <div
            key={t.kode}
            data-tingkat={t.kode}
            className="grid grid-cols-[minmax(150px,1.2fr)_1fr_auto] items-center gap-3 text-sm max-[900px]:grid-cols-1"
          >
            <span>
              {t.utama ? <b>{t.label}</b> : t.label}{' '}
              {t.utama ? <Cip ragam="merek">angka utama</Cip> : null}
              {t.potensi ? <Cip ragam="ingat">potensi</Cip> : null}
            </span>
            <BilahKemajuan
              persen={Math.min((t.persen ?? 0) * 100, 100)}
              ragam={t.potensi ? 'ingat' : t.utama ? 'ok' : undefined}
              label={`Pencapaian ${t.label}`}
            />
            <span className="text-right tabular-nums text-xs">
              <b>{rp(t.jumlah)}</b> · {persen(t.persen)} · sisa {rp(t.sisa)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 mb-0 text-xs text-redup">
        Leads tidak dihitung sebagai pencapaian; tingkat (c) hanya menunjukkan potensi.
      </p>
    </section>
  );
}
