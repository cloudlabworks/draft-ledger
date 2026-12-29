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

describe('board mode selector', () => {
  it('selects the current series mode and explains the choices', () => {
    for (const mode of ['hard', 'soft', 'none'] as const) {
      const root = { innerHTML: '', addEventListener: () => {} };
      renderBoard(root as unknown as HTMLElement, { series: { ...current, mode }, history: [], kind: 'own', champions: [], sourceLabel: 'Test' });
      expect(root.innerHTML).toContain(`<option value="${mode}" selected>`);
      expect(root.innerHTML.match(/<option value="(?:hard|soft|none)" selected>/g)).toHaveLength(1);
      expect(root.innerHTML).toContain('Hard: a champion picked by either team is gone for both');
      expect(root.innerHTML).toContain('Soft: a team cannot repeat its own picks');
      expect(root.innerHTML).toContain('None: standard draft');
    }
  });

  it('redraws the heading, violations, pool and short list when the mode changes', () => {
    const listeners: Record<string, (event: Event) => void> = {};
    let focused = 0;
    const root = {
      innerHTML: '',
      addEventListener: (type: string, listener: (event: Event) => void) => { listeners[type] = listener; },
      querySelector: () => ({ focus: () => { focused += 1; } }),
    };
    renderBoard(root as unknown as HTMLElement, { series: current, history: [history], kind: 'own', champions: [], sourceLabel: 'Test' });
    const change = (id: string, value: string): void => listeners['change']!({ target: { id, value } } as unknown as Event);

    expect(root.innerHTML).toContain('hard Fearless</h2>');
    expect(root.innerHTML).toContain('<option value="hard" selected>');
    expect(root.innerHTML).toContain('beta was already used');
    expect(root.innerHTML).toContain('1 of 3 left');
    expect(root.innerHTML).toContain('class="likely">delta</td>');

    change('mode', 'soft');
    expect(root.innerHTML).toContain('soft Fearless</h2>');
    expect(root.innerHTML).toContain('<option value="soft" selected>');
    expect(root.innerHTML).not.toContain('beta was already used');
    expect(root.innerHTML).toContain('2 of 3 left');
    expect(root.innerHTML).toContain('class="likely">delta, gamma</td>');

    change('mode', 'none');
    expect(root.innerHTML).toContain('standard draft (no Fearless)</h2>');
    expect(root.innerHTML).toContain('<option value="none" selected>');
    expect(root.innerHTML).toContain('3 of 3 left');
    expect(root.innerHTML).toContain('class="likely">alpha, delta, gamma</td>');

    change('next-bans', 'delta');
    expect(root.innerHTML).toContain('2 of 3 left');
    expect(root.innerHTML).toContain('class="likely">alpha, gamma</td>');
    change('mode', 'hard');
    expect(root.innerHTML).toContain('0 of 3 left');
    expect(root.innerHTML).toContain('value="delta"');
    expect(focused).toBe(3);
  });
});