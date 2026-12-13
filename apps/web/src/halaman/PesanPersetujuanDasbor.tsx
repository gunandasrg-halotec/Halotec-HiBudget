/**
 * Pesan kontekstual dasbor untuk penyetuju (US-33, FR-52) — mockup `P.dasbor`:
 * "N dokumen menunggu persetujuan Anda. Buka Kotak Persetujuan →" bagi GAF Manajer dan
 * Direktur. Dasbor lengkap dibangun pada US-53.
 */
import { Catatan } from '../komponen';
import { useKotakPersetujuan } from '../tataletak/kotak';
import { usePenggunaMasuk } from '../tataletak/sesi';

export function PesanPersetujuanDasbor({ onBuka }: { onBuka: () => void }) {
  const pengguna = usePenggunaMasuk();
  const { data } = useKotakPersetujuan();
  const penyetuju = pengguna.peran.includes('gaf') || pengguna.peran.includes('dir');
  const jumlah = data?.jumlahMenungguSaya ?? 0;
  if (!penyetuju || jumlah === 0) return null;

  return (
    <Catatan ragam="ingat">
      <b>{jumlah} dokumen menunggu persetujuan Anda.</b>{' '}
      <a
        href="#/setuju"
        className="font-semibold text-merek-tua underline underline-offset-2"
        onClick={(e) => {
          e.preventDefault();
          onBuka();
        }}
      >
        Buka Kotak Persetujuan →
      </a>
    </Catatan>
  );
}
