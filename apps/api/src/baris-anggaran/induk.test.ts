import { describe, expect, it } from 'vitest';
import { kodeIndukAkun } from './baris-anggaran.service.js';

describe('kodeIndukAkun (US-21)', () => {
  it('mengelompokkan akun ke induk dua digit', () => {
    expect(kodeIndukAkun('5-31100')).toBe('5-30000');
    expect(kodeIndukAkun('5-12000')).toBe('5-10000');
    expect(kodeIndukAkun('6-61000')).toBe('6-60000');
    expect(kodeIndukAkun('5-40000')).toBe('5-40000');
    expect(kodeIndukAkun('9-10000')).toBe('9-00000');
    expect(kodeIndukAkun('8-30000')).toBe('8-00000');
    expect(kodeIndukAkun('X-1')).toBe('X-1');
  });
});
