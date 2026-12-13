/** Serapan berwarna — `pctBar` pada mockup v1.0 dan ambang K-23 (US-56, RUL-22, FR-43). */
import { hitungSerapan, formatPersen, type WarnaSerapan } from '@hibudget/shared';
import { BilahKemajuan, type RagamBilah } from './BilahKemajuan';
import { Cip } from './Cip';

const RAGAM_BILAH: Record<WarnaSerapan, RagamBilah> = {
  merah: 'bahaya',
  kuning: 'ingat',
  hijau: 'ok',
};

export const TEKS_SERAPAN_RENDAH = 'serapan rendah';

export interface PropSerapan {
  /** Rasio (0,72 = 72%); `null` bila tidak dapat dihitung. */
  rasio: number | null;
  /** Menyembunyikan bilah; hanya angka dan peringatan. */
  tanpaBilah?: boolean;
  label?: string;
}

/** Bilah + persen + cip "serapan rendah" (< 50%); rasio `null` tampil "—" (RUL-22). */
export function Serapan({ rasio, tanpaBilah, label = 'Serapan' }: PropSerapan) {
  const hasil = hitungSerapan(rasio, rasio === null ? null : 1);
  if (hasil.rasio === null || hasil.warna === null) return <span>—</span>;
  return (
    <div className="flex items-center gap-2">
      {tanpaBilah ? null : (
        <BilahKemajuan
          className="flex-1"
          persen={hasil.rasio * 100}
          ragam={RAGAM_BILAH[hasil.warna]}
          label={label}
        />
      )}
      <span className="num min-w-12 text-right tabular-nums" data-warna={hasil.warna}>
        {formatPersen(hasil.rasio)}
      </span>
      {hasil.peringatan ? (
        <Cip ragam="bahaya" className="text-[10px]">
          {TEKS_SERAPAN_RENDAH}
        </Cip>
      ) : null}
    </div>
  );
}
