import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rupiahDariIsian } from '@hibudget/shared';
import { IsianUang } from './IsianUang';

function Uji({ awal = '', negatif = false }: { awal?: string; negatif?: boolean }) {
  const [v, setV] = useState(awal);
  return (
    <>
      <IsianUang aria-label="Nilai" value={v} onChange={setV} bolehNegatif={negatif} />
      <output data-testid="simpan">{rupiahDariIsian(v)}</output>
    </>
  );
}
const kotak = () => screen.getByLabelText('Nilai') as HTMLInputElement;

describe('IsianUang (US-100)', () => {
  it('memformat #.### sambil mengetik dari kosong', async () => {
    render(<Uji />);
    await userEvent.type(kotak(), '1234567');
    expect(kotak()).toHaveValue('1.234.567');
    expect(screen.getByTestId('simpan')).toHaveTextContent('1234567.00');
  });

  it('mengabaikan karakter selain angka', async () => {
    render(<Uji />);
    await userEvent.type(kotak(), 'Rp 12ab.3-4');
    expect(kotak()).toHaveValue('1.234');
  });

  it('menempel teks berformat', async () => {
    render(<Uji />);
    await userEvent.click(kotak());
    await userEvent.paste('15.000.000.000');
    expect(kotak()).toHaveValue('15.000.000.000');
    expect(screen.getByTestId('simpan')).toHaveTextContent('15000000000.00');
  });

  it('menyisipkan angka di tengah menjaga kursor', async () => {
    render(<Uji awal="1.234" />);
    kotak().focus();
    kotak().setSelectionRange(1, 1); // setelah "1"
    await userEvent.keyboard('9');
    expect(kotak()).toHaveValue('19.234');
    expect(kotak().selectionStart).toBe(2);
    await userEvent.keyboard('8');
    expect(kotak()).toHaveValue('198.234');
    expect(kotak().selectionStart).toBe(3);
  });

  it('menghapus angka di tengah merapikan titik dan kursor', async () => {
    render(<Uji awal="12.345" />);
    kotak().focus();
    kotak().setSelectionRange(3, 3); // setelah "12."
    await userEvent.keyboard('{Backspace}'); // menghapus titik → "12345"
    expect(kotak()).toHaveValue('12.345');
  });

  it('kosong berarti nol; nol tetap nol', async () => {
    render(<Uji awal="500" />);
    await userEvent.clear(kotak());
    expect(kotak()).toHaveValue('');
    expect(screen.getByTestId('simpan')).toHaveTextContent('0.00');
    await userEvent.type(kotak(), '0');
    expect(kotak()).toHaveValue('0');
  });

  it('nilai bersen dari server tetap utuh sampai diubah; minus hanya bila diizinkan', async () => {
    render(<Uji awal="1.500,50" negatif />);
    expect(kotak()).toHaveValue('1.500,50');
    expect(screen.getByTestId('simpan')).toHaveTextContent('1500.50');
    await userEvent.clear(kotak());
    await userEvent.type(kotak(), '-2500');
    expect(kotak()).toHaveValue('-2.500');
    expect(screen.getByTestId('simpan')).toHaveTextContent('-2500.00');
  });
});
