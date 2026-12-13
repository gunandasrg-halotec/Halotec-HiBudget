/**
 * Bawaan memo dari dokumen kas tahunan tahun lalu (US-41, BR-20): nilai Desember piutang dan
 * hutang tahun Y−1 menjadi saldo awal tahun Y.
 */
import type { KasTahunan } from '../../../api';
import { juta } from '../sel';

export function BawaanTahunLalu({ data }: { data: KasTahunan }) {
  const b = data.memo.bawaanTahunLalu;
  // Tahun lalu tanpa rencana kas (keduanya nol) tidak membawa apa pun; teks disembunyikan.
  if (!b || (Number(b.piutang) === 0 && Number(b.hutang) === 0)) return null;
  return (
    <p className="mt-2 text-xs text-redup">
      Bawaan dari {data.tahun - 1}: piutang {juta(b.piutang)} jt · hutang {juta(b.hutang)} jt
    </p>
  );
}
