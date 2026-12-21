/**
 * Dialog "HPP proyek" (US-93, Mockup rev. 7): tabel akun HPP × dua belas bulan dengan total per
 * akun. Akun yang tidak diisi tetap 0. Simpan menimpa seluruh HPP proyek itu (API-48).
 */
import { useMemo, useState } from 'react';
import { BULAN_PENDEK, NAMA_KATEGORI, formatUang } from '@hibudget/shared';
import type { RingkasanAkun, RingkasanProyek } from '../../api';
import { BungkusTabel, Catatan, Isian, Modal, Tabel, Tombol } from '../../komponen';
import { bulanKeIsian, isianKeBulan, jumlahIsian, kosong, BULAN_KOSONG } from './isian';

interface Prop {
  proyek: RingkasanProyek;
  tahun: number | null;
  akunHpp: RingkasanAkun[];
  galat: string | null;
  menyimpan: boolean;
  onTutup: () => void;
  onSimpan: (baris: { accountId: string; bulan: string[] }[]) => void;
  onGalat: (pesan: string) => void;
}

export function DialogHppProyek({
  proyek,
  tahun,
  akunHpp,
  galat,
  menyimpan,
  onTutup,
  onSimpan,
  onGalat,
}: Prop) {
  const asli = useMemo(() => new Map(proyek.hpp.map((h) => [h.accountId, h.bulan])), [proyek]);
  // Akun yang sudah berisi tetapi tidak lagi masuk daftar akun HPP tetap ditampilkan.
  const akun = useMemo(() => {
    const ada = new Set(akunHpp.map((a) => a.id));
    const tambahan = proyek.hpp
      .filter((h) => !ada.has(h.accountId))
      .map((h) => ({ id: h.accountId, code: h.code, name: h.name }) as RingkasanAkun);
    return [...akunHpp, ...tambahan];
  }, [akunHpp, proyek]);
  const [isian, setIsian] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      akun.map((a) => [a.id, asli.has(a.id) ? bulanKeIsian(asli.get(a.id)!) : BULAN_KOSONG()]),
    ),
  );

  const simpan = () => {
    const baris: { accountId: string; bulan: string[] }[] = [];
    for (const a of akun) {
      const v = isian[a.id] ?? BULAN_KOSONG();
      if (kosong(v)) continue;
      const bulan = isianKeBulan(v, asli.get(a.id));
      if (!bulan) {
        onGalat('Isi nilai (Rp) yang sah dan tidak negatif untuk setiap bulan');
        return;
      }
      baris.push({ accountId: a.id, bulan });
    }
    onSimpan(baris);
  };

  return (
    <Modal
      terbuka
      judul={`HPP proyek ${proyek.code} ${tahun ?? ''} (Rp)`}
      lebar="w-[min(1180px,96vw)]"
      onTutup={onTutup}
      kaki={
        <>
          <Tombol onClick={onTutup}>Batal</Tombol>
          <Tombol ragam="utama" disabled={menyimpan} onClick={simpan}>
            Simpan
          </Tombol>
        </>
      }
    >
      <div className="grid gap-3">
        <p className="text-xs text-redup">
          {proyek.name} · {NAMA_KATEGORI[proyek.category]}. Biaya proyek per akun HPP (5-xxxxx) dan
          bulan, tanpa PPN.{' '}
          {proyek.category === 'leads'
            ? 'Proyek Leads: biaya tersimpan tetapi tidak masuk rencana Laba Rugi dan Anggaran Kas.'
            : 'Rencana HPP Laba Rugi dan Anggaran Kas ikut berubah.'}{' '}
          HPP yang tidak melekat ke satu proyek (mis. gaji tim bersama, pajak) diisi sebagai HPP
          umum di tab HPP.
        </p>
        {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}
        <BungkusTabel className="max-h-[55vh]">
          <Tabel aria-label="HPP proyek per akun dan bulan">
            <thead>
              <tr>
                <th>Akun</th>
                {BULAN_PENDEK.map((b) => (
                  <th key={b} className="text-right">
                    {b}
                  </th>
                ))}
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {akun.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">
                    {a.code} {a.name}
                  </td>
                  {BULAN_PENDEK.map((b, i) => (
                    <td key={b} className="p-0.5">
                      <Isian
                        aria-label={`${a.code} ${b}`}
                        inputMode="decimal"
                        placeholder="0"
                        className="w-[78px] text-right text-xs tabular-nums"
                        value={isian[a.id]?.[i] ?? ''}
                        onChange={(e) => {
                          const v = e.currentTarget.value;
                          const baru = (isian[a.id] ?? BULAN_KOSONG()).slice();
                          baru[i] = v;
                          setIsian({ ...isian, [a.id]: baru });
                        }}
                      />
                    </td>
                  ))}
                  <td className="text-right tabular-nums">
                    {formatUang(jumlahIsian(isian[a.id] ?? []))}
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabel>
        </BungkusTabel>
      </div>
    </Modal>
  );
}
