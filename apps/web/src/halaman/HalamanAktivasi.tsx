/**
 * Layar aktivasi akun (US-07, FR-44d, K-37). Dibuka dari tautan undangan
 * `#/aktivasi?token=…`; pengguna menetapkan kata sandinya sendiri. Tata letak akses dan daftar
 * syarat kata sandi: US-75, FR-44f, FR-44g.
 */
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { GalatApi, aktifkanAkun, periksaUndangan, setelUlangKataSandi } from '../api';
import type { KeadaanUndangan } from '../api';
import { Bidang, Catatan, IsianKataSandi } from '../komponen';
import { DaftarSyarat, TataLetakAkses, TombolAkses } from '../tataletak/TataLetakAkses';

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

  const syaratPanjang = kataSandi.length >= PANJANG_KATA_SANDI_MINIMUM;
  const syaratSama = ulangi !== '' && kataSandi === ulangi;
  const lengkap = syaratPanjang && syaratSama;

  let judul: string;
  let keterangan: ReactNode = null;
  if (keadaan === null) {
    judul = 'Memeriksa tautan';
  } else if (!keadaan.sah) {
    judul = 'Tautan tidak berlaku';
    keterangan = SEBAB[keadaan.sebab] ?? 'Tautan tidak berlaku.';
  } else if (berhasil) {
    judul = 'Kata sandi tersimpan';
    keterangan = setelUlang
      ? 'Kata sandi lama tidak berlaku lagi.'
      : 'Akun Anda aktif. Silakan masuk.';
  } else {
    judul = setelUlang ? 'Setel ulang kata sandi' : 'Aktivasi akun';
    keterangan = (
      <>
        Halo <b>{keadaan.nama}</b>. Tetapkan kata sandi untuk {keadaan.email}.{' '}
        {setelUlang
          ? 'Seluruh sesi Anda yang sedang berjalan akan berakhir.'
          : 'Admin tidak pernah mengetahui kata sandi Anda.'}
      </>
    );
  }

  return (
    <TataLetakAkses judul={judul} keterangan={keterangan}>
      {keadaan === null ? <p className="akses-catatan">Memeriksa tautan…</p> : null}

      {keadaan && !keadaan.sah ? (
        <TombolAkses onClick={onSelesai}>Ke layar masuk</TombolAkses>
      ) : null}

      {berhasil ? <TombolAkses onClick={onSelesai}>Masuk sekarang</TombolAkses> : null}

      {keadaan?.sah && !berhasil ? (
        <>
          {galat ? (
            <Catatan ragam="bahaya" aria-live="assertive">
              {galat}
            </Catatan>
          ) : null}

          <form onSubmit={kirim}>
            <Bidang label="Kata sandi baru">
              {(p) => (
                <IsianKataSandi
                  {...p}
                  autoComplete="new-password"
                  required
                  value={kataSandi}
                  onChange={(e) => {
                    setKataSandi(e.target.value);
                    setGalat(null);
                  }}
                />
              )}
            </Bidang>

            <Bidang label="Ulangi kata sandi">
              {(p) => (
                <IsianKataSandi
                  {...p}
                  autoComplete="new-password"
                  required
                  value={ulangi}
                  onChange={(e) => {
                    setUlangi(e.target.value);
                    setGalat(null);
                  }}
                />
              )}
            </Bidang>

            <DaftarSyarat
              syarat={[
                { teks: `Minimal ${PANJANG_KATA_SANDI_MINIMUM} karakter`, ok: syaratPanjang },
                { teks: 'Kedua kata sandi sama', ok: syaratSama },
              ]}
            />

            <TombolAkses type="submit" aria-disabled={!lengkap} disabled={mengirim}>
              {mengirim ? 'Menyimpan…' : setelUlang ? 'Simpan kata sandi' : 'Simpan dan aktifkan'}
            </TombolAkses>
          </form>
        </>
      ) : null}
    </TataLetakAkses>
  );
}
