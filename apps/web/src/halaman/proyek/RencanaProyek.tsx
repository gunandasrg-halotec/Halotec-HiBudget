/**
 * Tabel "Rencana proyek per bulan" pada form Tambah proyek (US-93, Mockup rev. 7): baris nilai
 * proyek, satu baris per akun HPP (dengan tombol tambah/hapus), total HPP proyek, dan margin
 * rencana yang dihitung ulang saat diketik.
 */
import { formatPersen, formatUang } from '@hibudget/shared';
import { BULAN_PENDEK } from '@hibudget/shared';
import type { RingkasanAkun } from '../../api';
import { BungkusTabel, Isian, Pilihan, Tabel, Tombol } from '../../komponen';
import { BULAN_KOSONG, jumlahIsian, marginPratinjau } from './isian';

export interface BarisHppIsian {
  kunci: number;
  accountId: string;
  bulan: string[];
}

interface Prop {
  nilai: string[];
  onNilai: (b: string[]) => void;
  hpp: BarisHppIsian[];
  onHpp: (b: BarisHppIsian[]) => void;
  akunHpp: RingkasanAkun[];
  bolehNilai: boolean;
  bolehHpp: boolean;
}

function SelBulan({
  label,
  nilai,
  onUbah,
}: {
  label: string;
  nilai: string;
  onUbah: (v: string) => void;
}) {
  return (
    <td className="p-0.5">
      <Isian
        aria-label={label}
        inputMode="decimal"
        placeholder="0"
        className="w-[78px] text-right text-xs tabular-nums"
        value={nilai}
        onChange={(e) => onUbah(e.currentTarget.value)}
      />
    </td>
  );
}

export function RencanaProyek({ nilai, onNilai, hpp, onHpp, akunHpp, bolehNilai, bolehHpp }: Prop) {
  const totalNilai = jumlahIsian(nilai);
  const totalHpp = hpp.reduce((t, b) => t + jumlahIsian(b.bulan), 0);
  const margin = marginPratinjau(totalNilai, totalHpp);
  const ubahHpp = (kunci: number, sisa: Partial<BarisHppIsian>) =>
    onHpp(hpp.map((b) => (b.kunci === kunci ? { ...b, ...sisa } : b)));
  const kunciBaru = () => hpp.reduce((m, b) => Math.max(m, b.kunci), 0) + 1;

  return (
    <div className="grid gap-2">
      <BungkusTabel className="max-h-none">
        <Tabel aria-label="Rencana proyek per bulan">
          <thead>
            <tr>
              <th>Baris</th>
              {BULAN_PENDEK.map((b) => (
                <th key={b} className="text-right">
                  {b}
                </th>
              ))}
              <th className="text-right">Total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {bolehNilai ? (
              <tr>
                <td className="whitespace-nowrap font-semibold">Nilai proyek (penjualan)</td>
                {BULAN_PENDEK.map((b, i) => (
                  <SelBulan
                    key={b}
                    label={`Nilai proyek ${b}`}
                    nilai={nilai[i] ?? ''}
                    onUbah={(v) => {
                      const baru = nilai.slice();
                      baru[i] = v;
                      onNilai(baru);
                    }}
                  />
                ))}
                <td className="text-right tabular-nums">{formatUang(totalNilai)}</td>
                <td />
              </tr>
            ) : null}
            {bolehHpp
              ? hpp.map((b, n) => (
                  <tr key={b.kunci}>
                    <td className="whitespace-nowrap">
                      <Pilihan
                        aria-label={`Akun HPP ${n + 1}`}
                        value={b.accountId}
                        onChange={(e) => ubahHpp(b.kunci, { accountId: e.currentTarget.value })}
                      >
                        <option value="">Pilih akun HPP…</option>
                        {akunHpp.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} {a.name}
                          </option>
                        ))}
                      </Pilihan>
                    </td>
                    {BULAN_PENDEK.map((bln, i) => (
                      <SelBulan
                        key={bln}
                        label={`HPP ${n + 1} ${bln}`}
                        nilai={b.bulan[i] ?? ''}
                        onUbah={(v) => {
                          const baru = b.bulan.slice();
                          baru[i] = v;
                          ubahHpp(b.kunci, { bulan: baru });
                        }}
                      />
                    ))}
                    <td className="text-right tabular-nums">{formatUang(jumlahIsian(b.bulan))}</td>
                    <td>
                      <Tombol
                        aria-label={`Hapus akun HPP ${n + 1}`}
                        onClick={() => onHpp(hpp.filter((x) => x.kunci !== b.kunci))}
                      >
                        ✕
                      </Tombol>
                    </td>
                  </tr>
                ))
              : null}
            {bolehHpp ? (
              <>
                <tr className="jumlah">
                  <td>Total HPP proyek</td>
                  <td colSpan={12} />
                  <td className="text-right tabular-nums" data-uji="total-hpp">
                    {formatUang(totalHpp)}
                  </td>
                  <td />
                </tr>
                <tr>
                  <td>Margin rencana</td>
                  <td colSpan={12} />
                  <td className="text-right tabular-nums" data-uji="margin-rencana">
                    {totalNilai === 0
                      ? '—'
                      : `${formatUang(margin.margin)} (${margin.persen === null ? '—' : formatPersen(margin.persen)})`}
                  </td>
                  <td />
                </tr>
              </>
            ) : null}
          </tbody>
        </Tabel>
      </BungkusTabel>
      {bolehHpp ? (
        <div>
          <Tombol
            onClick={() =>
              onHpp([...hpp, { kunci: kunciBaru(), accountId: '', bulan: BULAN_KOSONG() }])
            }
          >
            + Tambah akun HPP
          </Tombol>
        </div>
      ) : null}
    </div>
  );
}
