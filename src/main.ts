import { ownBoardData } from './adapters/own/load';
import { bundledNames } from './data/names';
import type { BoardHooks } from './ui/board';
import { renderBoard } from './ui/board';
import { sampleData } from './ui/sample';

async function start(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  const names = await bundledNames();
  const hooks: BoardHooks = { names, riotContent: names.length > 0, loadOwn: (text) => ownBoardData(text, names.length ? names : undefined) };
  if (__SPONSOR_LOADER__) {
    const grid = await import('./adapters/grid/load');
    hooks.loadSponsor = { label: grid.SPONSOR_LABEL, notice: grid.SPONSOR_NOTICE, load: () => grid.loadSponsorBoardData(names) };
  }
  renderBoard(root, sampleData(), hooks);
}

void start();
