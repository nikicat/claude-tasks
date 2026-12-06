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

export type LoadBoard = () => Promise<Board>;

// A Rescan loads its board before the router asks for one, so a failed Rescan
// keeps the last board (ui.md, "Empty and error states").
export class BoardSource {
  #next: Promise<Board> | null;
  readonly #load: LoadBoard;

  constructor(first: Promise<Board>, load: LoadBoard = loadBoard) {
    this.#next = first;
    this.#load = load;
  }

  /** Returns the board loaded ahead of time, by the constructor or by reload, and a freshly loaded board when there is none. */
  next(): Promise<Board> {
    const next = this.#next;
    this.#next = null;
    return next ?? this.#load();
  }

  /** Loads a board for the next call to `BoardSource.next`. Errors when the server is unreachable or answers with an error. */
  async reload(): Promise<void> {
    this.#next = Promise.resolve(await this.#load());
  }
}
