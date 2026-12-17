/**
 * Tombol tarik piutang & hutang terbuka dari Jurnal (US-36, API-21, FR-35a). Tidak ada di
 * mockup `kasTahunanTab`; ditambahkan agar baris B1 dan D1 (US-39) dapat diisi ulang
 * dari potret terbaru tanpa menghapus jadwal yang sudah diisi.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BULAN_PANJANG, formatUang } from '@hibudget/shared';
import {
  GalatApi,
  tarikAgingKas,
  type HasilTarikAging,
  type HasilTarikPiutang,
} from '../../../api';
import { Tombol, useToast } from '../../../komponen';

/** K-52: potret yang ditarik lebih awal dari 31 Desember (tanpa kode acuan, K-42). */
const CATATAN_POTRET =
  'Posisi per tanggal tarik, bukan 31 Desember — tarik ulang setelah tutup buku.';

/** "2026-11-30" → "30 November 2026". */
function tanggalPanjang(iso: string): string {
  const [t, b, h] = iso.split('-').map(Number);
  return `${h} ${BULAN_PANJANG[(b ?? 1) - 1]} ${t}`;
}

function ringkasanBagian(nama: string, p: HasilTarikPiutang | null): string {
  if (!p) return `${nama}: belum ada data dari Jurnal.`;
  return (
    `${nama} per ${tanggalPanjang(p.potret)}: ${p.total} baris (sisa Rp ${formatUang(p.sisa)}) — ` +
    `${p.ditambah} ditambah, ${p.diperbarui} diperbarui, ${p.dihapus} dihapus.`
  );
}

/** Ringkasan toast API-21: piutang (B1) lalu hutang & kewajiban (D1, US-39). */
export function ringkasanTarik(h: HasilTarikAging): string {
  const ringkas = `${ringkasanBagian('Piutang', h.piutang)} ${ringkasanBagian('Hutang', h.hutang)}`;
  const belum = [h.piutang, h.hutang].some((b) =>
    b?.peringatan.includes('potret_belum_31_desember'),
  );
  return belum ? `${ringkas} ${CATATAN_POTRET}` : ringkas;
}

export function TombolTarikJurnal({ year }: { year: number }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const mutasi = useMutation({
    mutationFn: () => tarikAgingKas(year),
    onSuccess: (h) => {
      void klien.invalidateQueries({ queryKey: ['kas-tahunan', year] });
      tampilkan(ringkasanTarik(h), 6000);
    },
    onError: (e) =>
      tampilkan(e instanceof GalatApi ? e.message : 'Piutang dan hutang gagal ditarik.'),
  });
  return (
    <Tombol ukuran="kecil" disabled={mutasi.isPending} onClick={() => mutasi.mutate()}>
      {mutasi.isPending ? 'Menarik…' : 'Tarik piutang & hutang dari Jurnal'}
    </Tombol>
  );
}
