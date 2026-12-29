import { describe, expect, it } from 'vitest';
import type { Series } from '../src/engine/types';
import { modeLabel, withMode } from '../src/ui/mode';

const series: Series = { id: 's', date: '2026-01-01', teams: ['A', 'B'], bestOf: 3, mode: 'hard', games: [] };

describe('withMode', () => {
  it('changes to each supported mode without changing the original series', () => {
    for (const mode of ['hard', 'soft', 'none'] as const) {
      const updated = withMode(series, mode);
      expect(updated).toEqual({ ...series, mode });
      expect(updated.games).toBe(series.games);
      expect(series.mode).toBe('hard');
    }
  });

  it('leaves the series unchanged for invalid values', () => {
    expect(withMode(series, '')).toBe(series);
    expect(withMode(series, 'HARD')).toBe(series);
  });
});

describe('modeLabel', () => {
  it('describes each mode naturally', () => {
    expect(modeLabel('hard')).toBe('hard Fearless');
    expect(modeLabel('soft')).toBe('soft Fearless');
    expect(modeLabel('none')).toBe('standard draft (no Fearless)');
  });
});