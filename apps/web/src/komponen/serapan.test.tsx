import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Serapan } from './Serapan';

describe('Serapan (K-23)', () => {
  it('merah dan peringatan di bawah 50%', () => {
    render(<Serapan rasio={0.4} />);
    expect(screen.getByText('40%').dataset.warna).toBe('merah');
    expect(screen.getByText('serapan rendah')).toBeTruthy();
  });
  it('kuning 70–90% tanpa peringatan', () => {
    render(<Serapan rasio={0.8} />);
    expect(screen.getByText('80%').dataset.warna).toBe('kuning');
    expect(screen.queryByText('serapan rendah')).toBeNull();
  });
  it('hijau di atas 90%', () => {
    render(<Serapan rasio={0.95} />);
    expect(screen.getByText('95%').dataset.warna).toBe('hijau');
  });
  it('rasio kosong tampil "—"', () => {
    render(<Serapan rasio={null} />);
    expect(screen.getByText('—')).toBeTruthy();
  });
});
