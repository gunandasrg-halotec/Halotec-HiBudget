/** FR-36b — penanda sumber data realisasi. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as api from '../api';
import { PenandaSumberData } from './PenandaSumber';

const dasar: api.SumberData = {
  sumber: 'csv',
  mcpTersedia: false,
  diperbarui: '2027-04-05T02:41:00.000Z',
  periodeDari: '2027-01-01',
  periodeSampai: '2027-03-31',
  berkas: 'bb.csv',
  oleh: 'Rina Sari',
};

function gambar(d: api.SumberData) {
  vi.spyOn(api, 'ambilSumberData').mockResolvedValue(d);
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PenandaSumberData />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('PenandaSumberData', () => {
  it('menandai impor CSV beserta berkas, periode, dan pengimpor', async () => {
    gambar(dasar);
    expect(await screen.findByTestId('penanda-sumber')).toHaveTextContent(
      'MCP Jurnal tidak tersedia — data realisasi berasal dari impor CSV buku besar.',
    );
    expect(screen.getByTestId('penanda-sumber')).toHaveTextContent('Jan–Mar 2027');
    expect(screen.getByTestId('penanda-sumber')).toHaveTextContent('bb.csv');
    expect(screen.getByTestId('penanda-sumber')).toHaveTextContent('Rina Sari');
  });

  it('tidak tampil bila sumbernya MCP', async () => {
    gambar({ ...dasar, sumber: 'mcp', mcpTersedia: true, berkas: null });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('penanda-sumber')).not.toBeInTheDocument();
  });
});
