import type { FearlessMode, Series } from '../engine/types';

/** Change the mode only when the selected value is supported. */
export function withMode(series: Series, mode: string): Series {
  if (mode !== 'hard' && mode !== 'soft' && mode !== 'none') return series;
  return { ...series, mode };
}

export function modeLabel(mode: FearlessMode): string {
  return mode === 'none' ? 'standard draft (no Fearless)' : `${mode} Fearless`;
}