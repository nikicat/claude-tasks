// The browser resolves and derives, and the server only scans (fr-dp.md, rule R4).

import { API_PATHS } from '../model/api.ts';
import { buildTaskGraph } from '../model/derive.ts';
import { Snapshot } from '../model/snapshot.ts';
import { Board } from './board.ts';

export async function loadBoard(): Promise<Board> {
  const response = await fetch(API_PATHS.snapshot, { cache: 'no-store' });
  if (!response.ok) throw new Error(`the server answered ${response.status} ${response.statusText}`);
  return new Board(buildTaskGraph(Snapshot.decode(await response.json())));
}

export class BoardSource {
  #first: Promise<Board> | null;

  constructor(first: Promise<Board>) {
    this.#first = first;
  }

  /** Returns the board loaded ahead of time on the first call, and a freshly loaded board on every later call. */
  next(): Promise<Board> {
    const first = this.#first;
    this.#first = null;
    return first ?? loadBoard();
  }
}
