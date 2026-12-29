import { defineConfig } from 'vitest/config';

// Build flags. Both default to on; set to 0 to leave the feature out of the bundle.
//   DL_SPONSOR_LOADER  the button that reads the hackathon sponsor's tables (off for any public hosting)
//   DL_RIOT_NAMES      the champion name list under riot/ (off for a build with no Riot content)
const on = (v: string | undefined): boolean => v !== '0';

export default defineConfig({
  // Relative asset paths, so the build works at a site root and under a sub-path (GitHub Pages).
  base: './',
  define: {
    __SPONSOR_LOADER__: JSON.stringify(on(process.env['DL_SPONSOR_LOADER'])),
    __RIOT_NAMES__: JSON.stringify(on(process.env['DL_RIOT_NAMES'])),
  },
  build: { outDir: process.env['DL_OUT_DIR'] ?? 'dist', emptyOutDir: true },
  // Test files run one after another. One test rebuilds the dist folders while another reads them
  // (the leak check); run side by side, the reader could hit a file mid-rewrite and fail at random.
  test: { globals: true, include: ['tests/**/*.test.ts', 'riot/**/*.test.ts'], testTimeout: 120_000, fileParallelism: false },
});
