/**
 * Kueri Kotak Persetujuan bersama (US-33, FR-52): dipakai layar Kotak Persetujuan, lencana
 * menu samping, dan pesan dasbor dengan satu kunci kueri sehingga ketiganya selalu sama.
 * Disegarkan saat jendela kembali fokus; hanya diminta bila pengguna boleh membuka kotaknya.
 */
import { useQuery } from '@tanstack/react-query';
import { bolehKemampuan, type KodePeran } from '@hibudget/shared';
import { ambilKotakPersetujuan } from '../api';
import { usePenggunaMasuk } from './sesi';

export const KUNCI_KOTAK = ['kotak-persetujuan'] as const;

export function useBolehKotak(): boolean {
  const p = usePenggunaMasuk();
  return bolehKemampuan(p.peran as KodePeran[], p.super, 'lihat_kotak_persetujuan');
}

export function useKotakPersetujuan() {
  const boleh = useBolehKotak();
  return useQuery({
    queryKey: KUNCI_KOTAK,
    queryFn: ambilKotakPersetujuan,
    enabled: boleh,
    refetchOnWindowFocus: true,
  });
}
