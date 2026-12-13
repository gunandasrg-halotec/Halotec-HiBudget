/**
 * Layar masuk (US-06, FR-44). Surel dan kata sandi akun lokal; tanpa SSO pada v1.0 (K-37).
 * Kata sandi tidak pernah ditetapkan Admin — pengguna baru menetapkannya lewat tautan
 * undangan (FR-44d), dan tautan itu dibangun pada US-07.
 */
import { useState } from 'react';
import type { FormEvent } from 'react';
import { GalatApi, lupaKataSandi } from '../api';
import {
  Bidang,
  Catatan,
  IsiKartu,
  Isian,
  IsianKataSandi,
  Kartu,
  KepalaKartu,
  Tombol,
} from '../komponen';
import { useSesi } from '../tataletak/sesi';

export function HalamanMasuk() {
  const { masuk } = useSesi();
  const [email, setEmail] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [lupa, setLupa] = useState(false);
  const [pesanLupa, setPesanLupa] = useState<string | null>(null);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat(null);
    setMengirim(true);
    try {
      await masuk(email, kataSandi);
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

  /** US-08 — meminta tautan setel ulang; jawabannya selalu sama. */
  async function kirimLupa(e: FormEvent) {
    e.preventDefault();
    setGalat(null);
    setMengirim(true);
    try {
      const hasil = await lupaKataSandi(email);
      setPesanLupa(hasil.pesan);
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

  if (lupa) {
    return (
      <main className="grid min-h-screen place-items-center px-4 py-10">
        <div className="w-full max-w-[400px]">
          <Kartu>
            <KepalaKartu judul="Lupa kata sandi" />
            <IsiKartu>
              {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}
              {pesanLupa ? <Catatan ragam="info">{pesanLupa}</Catatan> : null}

              {pesanLupa ? null : (
                <form className="grid gap-3" onSubmit={kirimLupa}>
                  <Bidang
                    label="Surel"
                    petunjuk="Tautan setel ulang berlaku 72 jam dan hanya dapat dipakai sekali."
                  >
                    {(p) => (
                      <Isian
                        {...p}
                        type="email"
                        name="email"
                        autoComplete="username"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    )}
                  </Bidang>
                  <Tombol type="submit" ragam="utama" disabled={mengirim}>
                    {mengirim ? 'Mengirim…' : 'Kirim tautan'}
                  </Tombol>
                </form>
              )}

              <Tombol
                className="mt-3"
                onClick={() => {
                  setLupa(false);
                  setPesanLupa(null);
                  setGalat(null);
                }}
              >
                Kembali ke layar masuk
              </Tombol>
            </IsiKartu>
          </Kartu>
        </div>
      </main>
    );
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
          <KepalaKartu judul="Masuk" />
          <IsiKartu>
            {galat ? (
              <Catatan ragam="bahaya" aria-live="assertive">
                {galat}
              </Catatan>
            ) : null}

            <form className="grid gap-3" onSubmit={kirim}>
              <Bidang label="Surel">
                {(p) => (
                  <Isian
                    {...p}
                    type="email"
                    name="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                )}
              </Bidang>

              <Bidang label="Kata sandi">
                {(p) => (
                  <IsianKataSandi
                    {...p}
                    name="kataSandi"
                    autoComplete="current-password"
                    required
                    value={kataSandi}
                    onChange={(e) => setKataSandi(e.target.value)}
                  />
                )}
              </Bidang>

              <Tombol type="submit" ragam="utama" disabled={mengirim}>
                {mengirim ? 'Memeriksa…' : 'Masuk'}
              </Tombol>
            </form>

            <button
              type="button"
              className="mt-3 text-xs text-merek underline"
              onClick={() => {
                setLupa(true);
                setGalat(null);
              }}
            >
              Lupa kata sandi?
            </button>

            <p className="mt-3 mb-0 text-xs text-redup">
              Belum punya kata sandi? Akun baru menerima tautan undangan lewat surel; Admin tidak
              pernah menetapkan kata sandi siapa pun.
            </p>
          </IsiKartu>
        </Kartu>
      </div>
    </main>
  );
}
