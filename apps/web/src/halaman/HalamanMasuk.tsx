/**
 * Layar masuk (US-06, FR-44) dengan tata letak akses (US-74, FR-44f). Surel dan kata sandi akun lokal; tanpa SSO pada v1.0 (K-37).
 * Kata sandi tidak pernah ditetapkan Admin — pengguna baru menetapkannya lewat tautan
 * undangan (FR-44d), dan tautan itu dibangun pada US-07.
 */
import { useState } from 'react';
import type { FormEvent } from 'react';
import { GalatApi, lupaKataSandi } from '../api';
import { Bidang, Catatan, Isian, IsianKataSandi } from '../komponen';
import { TataLetakAkses, TautanAkses, TombolAkses } from '../tataletak/TataLetakAkses';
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

  const kolomSurel = (
    <Bidang label="Surel">
      {(p) => (
        <Isian
          {...p}
          type="email"
          name="email"
          autoComplete="username"
          placeholder="nama@halotec-indonesia.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      )}
    </Bidang>
  );

  if (lupa) {
    return (
      <TataLetakAkses
        judul={pesanLupa ? 'Periksa surel Anda' : 'Lupa kata sandi'}
        keterangan={
          pesanLupa ? null : 'Tautan setel ulang berlaku 72 jam dan hanya dapat dipakai sekali.'
        }
      >
        {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}
        {pesanLupa ? <Catatan ragam="info">{pesanLupa}</Catatan> : null}

        {pesanLupa ? null : (
          <form onSubmit={kirimLupa}>
            {kolomSurel}
            <TombolAkses type="submit" disabled={mengirim}>
              {mengirim ? 'Mengirim…' : 'Kirim tautan'}
            </TombolAkses>
          </form>
        )}

        <TautanAkses
          onClick={() => {
            setLupa(false);
            setPesanLupa(null);
            setGalat(null);
          }}
        >
          Kembali ke layar masuk
        </TautanAkses>
      </TataLetakAkses>
    );
  }

  return (
    <TataLetakAkses judul="Masuk" keterangan="Gunakan surel kantor Anda.">
      {galat ? (
        <Catatan ragam="bahaya" aria-live="assertive">
          {galat}
        </Catatan>
      ) : null}

      <form onSubmit={kirim}>
        {kolomSurel}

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

        <TombolAkses type="submit" disabled={mengirim}>
          {mengirim ? 'Memeriksa…' : 'Masuk'}
        </TombolAkses>
      </form>

      <TautanAkses
        onClick={() => {
          setLupa(true);
          setGalat(null);
        }}
      >
        Lupa kata sandi?
      </TautanAkses>

      <p className="akses-catatan">
        Belum punya kata sandi? Akun baru menerima tautan undangan lewat surel.
      </p>
    </TataLetakAkses>
  );
}
