/**
 * Layar aktivasi akun (US-07, FR-44d, K-37). Dibuka dari tautan undangan
 * `#/aktivasi?token=…`; pengguna menetapkan kata sandinya sendiri.
 */
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { GalatApi, aktifkanAkun, periksaUndangan, setelUlangKataSandi } from '../api';
import type { KeadaanUndangan } from '../api';
import { Bidang, Catatan, IsiKartu, Isian, Kartu, KepalaKartu, Tombol } from '../komponen';

export const PANJANG_KATA_SANDI_MINIMUM = 12;

const SEBAB: Record<string, string> = {
  'tidak-dikenal': 'Tautan tidak dikenali. Mintalah undangan baru kepada Admin.',
  kedaluwarsa: 'Tautan sudah lewat masa berlakunya. Mintalah undangan baru kepada Admin.',
  'sudah-dipakai': 'Tautan sudah pernah dipakai. Silakan masuk, atau minta tautan baru.',
  dibatalkan: 'Tautan sudah digantikan undangan yang lebih baru. Pakailah tautan terakhir.',
};

export function HalamanAktivasi({ token, onSelesai }: { token: string; onSelesai: () => void }) {
  const [keadaan, setKeadaan] = useState<KeadaanUndangan | null>(null);
  const [kataSandi, setKataSandi] = useState('');
  const [ulangi, setUlangi] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [berhasil, setBerhasil] = useState(false);
  const setelUlang = keadaan?.sah === true && keadaan.tujuan === 'setel_ulang';

  useEffect(() => {
    let dibatalkan = false;
    periksaUndangan(token)
      .then((hasil) => {
        if (!dibatalkan) setKeadaan(hasil);
      })
      .catch(() => {
        if (!dibatalkan) setKeadaan({ sah: false, sebab: 'tidak-dikenal' });
      });
    return () => {
      dibatalkan = true;
    };
  }, [token]);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat(null);

    if (kataSandi.length < PANJANG_KATA_SANDI_MINIMUM) {
      setGalat(`Kata sandi minimal ${PANJANG_KATA_SANDI_MINIMUM} karakter.`);
      return;
    }
    if (kataSandi !== ulangi) {
      setGalat('Kedua kata sandi belum sama.');
      return;
    }

    setMengirim(true);
    try {
      const setelUlang = keadaan?.sah && keadaan.tujuan === 'setel_ulang';
      await (setelUlang ? setelUlangKataSandi : aktifkanAkun)(token, kataSandi);
      setBerhasil(true);
    } catch (sebab) {
      setGalat(
        sebab instanceof GalatApi
          ? sebab.message
          : 'Tidak dapat menghubungi server. Coba lagi sebentar.',
      );
    } finally {
      setMengirim(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-4 text-center">
          <div className="text-[22px] font-bold tracking-[-0.01em] text-arang">
            Hi<b className="text-merek">Budget</b>
          </div>
          <div className="text-xs text-redup">PT Halotec Indonesia</div>
        </div>

        <Kartu>
          <KepalaKartu judul={setelUlang ? 'Setel ulang kata sandi' : 'Aktivasi akun'} />
          <IsiKartu>
            {keadaan === null ? <p className="m-0 text-redup">Memeriksa tautan…</p> : null}

            {keadaan && !keadaan.sah ? (
              <>
                <Catatan ragam="bahaya">{SEBAB[keadaan.sebab] ?? 'Tautan tidak berlaku.'}</Catatan>
                <Tombol onClick={onSelesai}>Ke layar masuk</Tombol>
              </>
            ) : null}

            {berhasil ? (
              <>
                <Catatan ragam="ok">
                  {setelUlang
                    ? 'Kata sandi baru tersimpan. Kata sandi lama tidak berlaku lagi.'
                    : 'Kata sandi tersimpan dan akun Anda aktif. Silakan masuk.'}
                </Catatan>
                <Tombol ragam="utama" onClick={onSelesai}>
                  Masuk sekarang
                </Tombol>
              </>
            ) : null}

            {keadaan?.sah && !berhasil ? (
              <>
                <p className="mt-0 mb-3 text-sm text-redup">
                  Halo <b className="text-arang">{keadaan.nama}</b>. Tetapkan kata sandi untuk{' '}
                  {keadaan.email}.{' '}
                  {setelUlang
                    ? 'Seluruh sesi Anda yang sedang berjalan akan berakhir.'
                    : 'Admin tidak pernah mengetahui kata sandi Anda.'}
                </p>

                {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}

                <form className="grid gap-3" onSubmit={kirim}>
                  <Bidang
                    label="Kata sandi baru"
                    petunjuk={`Minimal ${PANJANG_KATA_SANDI_MINIMUM} karakter.`}
                  >
                    {(p) => (
                      <Isian
                        {...p}
                        type="password"
                        autoComplete="new-password"
                        required
                        value={kataSandi}
                        onChange={(e) => setKataSandi(e.target.value)}
                      />
                    )}
                  </Bidang>

                  <Bidang label="Ulangi kata sandi">
                    {(p) => (
                      <Isian
                        {...p}
                        type="password"
                        autoComplete="new-password"
                        required
                        value={ulangi}
                        onChange={(e) => setUlangi(e.target.value)}
                      />
                    )}
                  </Bidang>

                  <Tombol type="submit" ragam="utama" disabled={mengirim}>
                    {mengirim ? 'Menyimpan…' : 'Simpan dan aktifkan'}
                  </Tombol>
                </form>
              </>
            ) : null}
          </IsiKartu>
        </Kartu>
      </div>
    </main>
  );
}
