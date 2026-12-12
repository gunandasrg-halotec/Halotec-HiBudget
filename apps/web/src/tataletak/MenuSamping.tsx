/** Menu samping — mengikuti `#side` dan `.nav` pada mockup v1.0. */
import type { KodePeran } from '@hibudget/shared';
import logoHalotec from '../aset/logo-halotec.jpg';
import { gabung } from '../komponen';
import { KELOMPOK_MENU, menuUntuk } from './navigasi';
import { usePenggunaMasuk } from './sesi';

export interface PropMenuSamping {
  jalurAktif: string;
  onPilih: (kunci: string) => void;
  /** Jumlah pekerjaan menunggu, tampil sebagai lencana pada Kotak Persetujuan. */
  jumlahMenunggu?: number;
}

export function MenuSamping({ jalurAktif, onPilih, jumlahMenunggu = 0 }: PropMenuSamping) {
  const pengguna = usePenggunaMasuk();
  const menu = menuUntuk(pengguna.peran as KodePeran[], pengguna.super);

  return (
    <aside className="sticky top-0 h-screen self-start overflow-auto border-r border-garis bg-kartu px-2.5 py-3.5">
      {/* `.logo` pada mockup v1.0: logo HALOTEC Indonesia di atas nama aplikasi. */}
      <div className="flex flex-col items-start gap-1 px-2.5 pt-1.5 pb-3.5">
        <img src={logoHalotec} alt="HALOTEC Indonesia" className="block h-auto w-[104px]" />
        <span className="text-[17px] font-bold tracking-[-0.01em] text-arang">
          Hi<b className="font-bold text-merek">Budget</b>
        </span>
      </div>

      <nav aria-label="Menu utama">
        {KELOMPOK_MENU.map((kelompok) => {
          const isi = menu.filter((m) => m.kelompok === kelompok);
          if (isi.length === 0) return null;

          return (
            <div key={kelompok}>
              <div className="mx-2 mt-3.5 mb-1 text-[11px] tracking-[0.08em] text-[#9a9ba3] uppercase">
                {kelompok}
              </div>
              {isi.map((m) => {
                const aktif = m.kunci === jalurAktif;
                return (
                  <a
                    key={m.kunci}
                    href={`#/${m.kunci}`}
                    aria-current={aktif ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      onPilih(m.kunci);
                    }}
                    className={gabung(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-[7px] no-underline',
                      aktif
                        ? 'bg-merek-muda font-semibold text-merek-tua shadow-[inset_3px_0_0_var(--color-merek)]'
                        : 'text-[#44454c] hover:bg-latar',
                    )}
                  >
                    <span>{m.label}</span>
                    {m.kunci === 'setuju' && jumlahMenunggu > 0 ? (
                      <span className="rounded-full bg-merek px-[7px] text-[11px] font-bold text-white">
                        {jumlahMenunggu}
                      </span>
                    ) : null}
                  </a>
                );
              })}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
