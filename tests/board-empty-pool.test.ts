import { describe, expect, it } from 'vitest';
import type { Game, Series } from '../src/engine/types';
import { renderBoard } from '../src/ui/board';

function game(number: number, a: string, b: string): Game {
  return {
    number, sides: { blue: 'A', red: 'B' }, bans: [], picks: [
      { team: 'A', player: 'Alice', role: 'top', champion: a },
      { team: 'B', player: 'Bob', role: 'top', champion: b },
    ],
  };
}

const current: Series = {
  id: 'current', date: '2026-01-02', teams: ['A', 'B'], bestOf: 3, mode: 'hard',
  games: [game(1, 'alpha', 'beta'), game(2, 'beta', 'gamma')],
};
const history: Series = {
  ...current, id: 'past', date: '2026-01-01',
  games: [game(1, 'gamma', 'zeta'), game(2, 'delta', 'eta'), game(3, 'alpha', 'theta')],
};

function render(past: Series[]): string {
  const root = { innerHTML: '', addEventListener: () => {} };
  renderBoard(root as unknown as HTMLElement, { series: current, history: past, kind: 'own', champions: [], sourceLabel: 'Test' });
  return root.innerHTML;
}

describe('pool panel count', () => {
  it('shows neutral text for a player with no recorded games, not a red zero', () => {
    const html = render([]);
    expect(html).toContain('<td class="left none">no recorded games</td>');
    expect(html).not.toContain('0 of 0 left');
    expect(html).not.toContain('class="left out"');
  });

  it('still counts what is left for a player with recorded games', () => {
    const html = render([history]);
    expect(html).toMatch(/<td class="left[^"]*">\d+ of \d+ left<\/td>/);
    expect(html).not.toContain('class="left none"');
    expect(html).not.toContain('0 of 0 left');
  });
});
