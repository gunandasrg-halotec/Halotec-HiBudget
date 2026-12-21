/**
 * Impor/ekspor Excel anggaran tahunan (US-67, FR-13) — tombol "Impor Excel" dan "Ekspor" pada
 * kepala Anggaran Tahunan (mockup `P.tahunan`). Ekspor: satu lembar per tab isian. Impor:
 * berkas diperiksa lebih dulu (pratinjau perubahan dan galat per baris), baru diterapkan;
 * satu galat saja menolak seluruh impor.
 */
import { useState } from 'react';
import { formatUang } from '@hibudget/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GalatApi, ambilExcelAnggaran, imporExcelAnggaran, type HasilImporExcel } from '../../api';
import { Catatan, Modal, Tombol, useToast } from '../../komponen';

export function keBase64(buf: ArrayBuffer): string {
  let biner = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    biner += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(biner);
}

const rupiah = (s: string) => formatUang(s);

export function TombolEkspor({ year }: { year: number }) {
  const { tampilkan } = useToast();
  const unduh = useMutation({
    mutationFn: async () => {
      const { blob, nama } = await ambilExcelAnggaran(year);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    onError: (e) => tampilkan(e instanceof GalatApi ? e.message : 'Ekspor gagal.'),
  });
  return (
    <Tombol disabled={unduh.isPending} onClick={() => unduh.mutate()}>
      Ekspor Excel
    </Tombol>
  );
}

export function TombolImporExcel({ year }: { year: number }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [terbuka, setTerbuka] = useState(false);
  const [isi, setIsi] = useState<string | null>(null);
  const [namaBerkas, setNamaBerkas] = useState('');
  const [hasil, setHasil] = useState<HasilImporExcel | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const tutup = () => {
    setTerbuka(false);
    setIsi(null);
    setNamaBerkas('');
    setHasil(null);
    setGalat(null);
  };

  const periksa = useMutation({
    mutationFn: async (berkas: File) => {
      const b64 = keBase64(await berkas.arrayBuffer());
      setIsi(b64);
      setNamaBerkas(berkas.name);
      return imporExcelAnggaran(year, b64, false);
    },
    onSuccess: (h) => {
      setHasil(h);
      setGalat(null);
    },
    onError: (e) => {
      setHasil(null);
      setGalat(e instanceof GalatApi ? e.message : 'Berkas gagal diperiksa.');
    },
  });

  const terapkan = useMutation({
    mutationFn: () => imporExcelAnggaran(year, isi!, true),
    onSuccess: (h) => {
      for (const k of ['baris-anggaran', 'laba-rugi', 'akun', 'proyek']) {
        void klien.invalidateQueries({ queryKey: [k] });
      }
      tutup();
      tampilkan(`Impor Excel selesai — ${h.totalSelBerubah} sel diperbarui`);
    },
    onError: (e) => setGalat(e instanceof GalatApi ? e.message : 'Impor gagal. Coba lagi.'),
  });

  const sibuk = periksa.isPending || terapkan.isPending;
  const bisa = hasil !== null && hasil.galat.length === 0 && hasil.totalSelBerubah > 0;

  return (
    <>
      <Tombol onClick={() => setTerbuka(true)}>Impor Excel</Tombol>
      <Modal
        terbuka={terbuka}
        judul={`Impor Excel — Anggaran Tahunan ${year}`}
        onTutup={tutup}
        lebar="w-[min(760px,96vw)]"
        kaki={
          <>
            <Tombol onClick={tutup} disabled={terapkan.isPending}>
              Batal
            </Tombol>
            <Tombol ragam="utama" disabled={!bisa || sibuk} onClick={() => terapkan.mutate()}>
              {terapkan.isPending ? 'Menerapkan…' : 'Terapkan impor'}
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          <div>
            <label htmlFor="berkas-excel" className="text-xs font-semibold text-[#4a5753]">
              Berkas Excel (.xlsx)
            </label>
            <input
              id="berkas-excel"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="mt-1 block"
              disabled={sibuk}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) periksa.mutate(f);
              }}
            />
            <div className="mt-1 text-xs text-redup">
              Gunakan berkas hasil <b>Ekspor Excel</b>: satu lembar per tab (Target Penjualan, HPP
              Proyek, HPP Umum, Beban Operasional, Lain-lain), nilai rupiah penuh. Hanya sel
              Januari–Desember yang dibaca; sel kosong tidak mengubah apa pun.
            </div>
          </div>

          {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}
          {periksa.isPending ? (
            <div className="text-xs text-redup">Memeriksa {namaBerkas}…</div>
          ) : null}

          {hasil ? (
            <section aria-label="Pratinjau impor">
              {hasil.galat.length > 0 ? (
                <Catatan ragam="bahaya">
                  <b>{hasil.galat.length} galat — impor tidak dapat diterapkan.</b>
                  <ul className="m-0 mt-1 max-h-40 overflow-auto pl-4">
                    {hasil.galat.slice(0, 50).map((g, i) => (
                      <li key={i}>
                        {g.lembar}
                        {g.baris ? ` baris ${g.baris}` : ''}: {g.pesan}
                      </li>
                    ))}
                  </ul>
                </Catatan>
              ) : hasil.totalSelBerubah > 0 ? (
                <Catatan ragam="ok">
                  Berkas sah: <b>{hasil.totalSelBerubah} sel</b> akan diubah. Perubahan tercatat di
                  Log Audit.
                </Catatan>
              ) : null}
              {hasil.peringatan.map((p) => (
                <Catatan key={p} ragam="ingat">
                  {p}
                </Catatan>
              ))}
              {hasil.lembar.length > 0 ? (
                <div className="mb-2 text-xs text-redup">
                  {hasil.lembar
                    .map((l) => `${l.nama}: ${l.baris} baris, ${l.selBerubah} sel berubah`)
                    .join(' · ')}
                </div>
              ) : null}
              {hasil.contoh.length > 0 ? (
                <div className="overflow-auto rounded-lg border border-garis">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        <th className="px-2 py-1 text-left">Akun</th>
                        <th className="px-2 py-1 text-left">Bulan</th>
                        <th className="px-2 py-1 text-right">Lama</th>
                        <th className="px-2 py-1 text-right">Baru</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hasil.contoh.map((c, i) => (
                        <tr key={i} className="border-t border-garis2">
                          <td className="px-2 py-1">
                            {c.akun} {c.nama}
                            {c.kategori ? ` — ${c.kategori}` : ''}
                          </td>
                          <td className="px-2 py-1">{c.bulan}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{rupiah(c.lama)}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{rupiah(c.baru)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {hasil.totalSelBerubah > hasil.contoh.length ? (
                    <div className="px-2 py-1 text-xs text-redup">
                      … dan {hasil.totalSelBerubah - hasil.contoh.length} sel lainnya.
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
