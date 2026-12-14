/**
 * Tata letak layar akses (US-74, FR-44f, K-44): panel merek gelap bermotif sirkuit di kiri dan
 * panel isian terang berlogo HALOTEC di kanan. Dipakai oleh Masuk, Lupa kata sandi, Aktivasi,
 * Setel ulang, dan Tautan tidak berlaku. Gaya `.akses` ada di `index.css`; di layar ≤ 900 px
 * panel merek menjadi pita ringkas. Gambar sirkuit diambil dari konstanta `CIRCUIT` mockup.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import logoHalotec from '../aset/logo-halotec.jpg';
import { gabung } from '../komponen/kelas';

const SIRKUIT = (
  <svg
    viewBox="0 0 720 900"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
    className="circ"
  >
    <defs>
      <pattern id="authdots" width="32" height="32" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="1.5" r="1.5" fill="#ffffff" fillOpacity="0.09" />
      </pattern>
    </defs>
    <rect width="720" height="900" fill="url(#authdots)" />
    <path d="M0 560H128L192 624H352L416 560H544" fill="none" stroke="#e2404e" strokeWidth="2" />
    <path d="M0 656H96L160 720H448L512 656H720" fill="none" stroke="#5b6170" strokeWidth="1.5" />
    <path d="M288 900V800L352 736H608L720 624" fill="none" stroke="#5b6170" strokeWidth="1.5" />
    <path d="M416 624V544L480 480H720" fill="none" stroke="#e2404e" strokeWidth="2" />
    <path d="M544 560L608 496H720" fill="none" stroke="#5b6170" strokeWidth="1.5" />
    <path d="M192 624V720L128 784H0" fill="none" stroke="#5b6170" strokeWidth="1.5" />
    <circle cx="128" cy="560" r="6" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="352" cy="624" r="6" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="544" cy="560" r="10" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="448" cy="720" r="6" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="608" cy="736" r="6" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="480" cy="480" r="8" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="96" cy="656" r="5" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="352" cy="736" r="5" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
    <circle cx="192" cy="720" r="5" fill="#14161d" stroke="#ff6b76" strokeWidth="2.5" />
  </svg>
);

export function TataLetakAkses({
  judul,
  keterangan,
  children,
}: {
  judul: string;
  keterangan?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="akses">
      <section className="akses-merek" aria-label="HiBudget">
        {SIRKUIT}
        <div className="akses-kata">
          Hi<b>Budget</b>
        </div>
        <div className="akses-pitch">
          <h1>
            Rencanakan,
            <br /> Pantau,
            <br /> Kendalikan.
          </h1>
          <p>
            Perencanaan dan pengendalian anggaran PT Halotec Indonesia, terhubung dengan Mekari
            Jurnal.
          </p>
        </div>
        <div className="akses-kaki">PT Halotec Indonesia</div>
      </section>
      <section className="akses-sisi">
        <div className="akses-kotak">
          <img src={logoHalotec} alt="HALOTEC Indonesia" />
          <div>
            <h2>{judul}</h2>
            {keterangan ? <p className="akses-sub">{keterangan}</p> : null}
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}

/** Tombol utama layar akses (`.go` pada mockup). `aria-disabled` hanya meredupkan. */
export function TombolAkses({
  className,
  type = 'button',
  ...sisa
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={gabung('akses-tombol', className)} {...sisa} />;
}

/** Tombol bergaya tautan (`.lnk` pada mockup). */
export function TautanAkses({
  className,
  type = 'button',
  ...sisa
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={gabung('akses-tautan', className)} {...sisa} />;
}

/** Daftar syarat kata sandi; butir hijau bila terpenuhi (FR-44g). */
export function DaftarSyarat({ syarat }: { syarat: { teks: string; ok: boolean }[] }) {
  return (
    <ul className="akses-syarat" aria-live="polite">
      {syarat.map((s) => (
        <li key={s.teks} className={s.ok ? 'ok' : undefined}>
          {s.teks}
          <span className="sr-only">{s.ok ? ' — terpenuhi' : ' — belum terpenuhi'}</span>
        </li>
      ))}
    </ul>
  );
}
