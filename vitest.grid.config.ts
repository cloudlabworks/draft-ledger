import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { globals: true, include: ['scripts/grid-backtest.ts'] } });
