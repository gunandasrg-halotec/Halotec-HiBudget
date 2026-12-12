import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

// Uji API (ujung ke ujung) — SRS-T02.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.e2e-spec.ts'],
    root: './',
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
