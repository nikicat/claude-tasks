// Moves the rows' focus from anywhere on the page (ui.md, "Keyboard"). It moves
// the grid's own focus, so the virtualized list reaches a row it has not rendered.

import { createContext, type ContextType } from 'react';
import { ListStateContext, type Key } from 'react-aria-components';

type ListState = NonNullable<ContextType<typeof ListStateContext>>;

export class RowNav {
  #state: ListState | null = null;
  #order: Key[] = [];
  #related: ReadonlySet<Key> = new Set();

  attach(state: ListState | null): void {
    this.#state = state;
  }

  /** Sets the rows in display order, and which of them are related to the selected task. */
  setRows(order: Key[], related: ReadonlySet<Key>): void {
    this.#order = order;
    this.#related = related;
  }

  move(step: 1 | -1): void {
    const last = this.#order.length - 1;
    if (last < 0) return;
    const at = this.#current();
    const next = at === null ? (step === 1 ? 0 : last) : Math.min(Math.max(at + step, 0), last);
    this.#focus(this.#order[next]);
  }

  /** Moves to the next related row in the given direction, wrapping around. With no current row, starts before the first or after the last. */
  moveToRelated(step: 1 | -1): void {
    const n = this.#order.length;
    if (n === 0) return;
    const at = this.#current();
    const start = at ?? (step === 1 ? -1 : n);
    for (let i = 1; i <= n; i++) {
      const key = this.#order[(((start + step * i) % n) + n) % n]!;
      if (this.#related.has(key)) return this.#focus(key);
    }
  }

  // The position of the focused row, read from the page, since the state handed
  // over may be from an earlier render; otherwise of the selected row. Null when
  // neither is among the rows.
  #current(): number | null {
    const focused = document.activeElement?.closest<HTMLElement>('[role=row][data-key]')?.dataset.key;
    const key = focused ?? this.#state?.selectionManager.firstSelectedKey ?? null;
    const at = key === null ? -1 : this.#order.indexOf(key);
    return at === -1 ? null : at;
  }

  #focus(key: Key | undefined): void {
    const manager = this.#state?.selectionManager;
    if (key === undefined || !manager) return;
    manager.setFocused(true);
    manager.setFocusedKey(key);
  }
}

export const RowNavContext = createContext<RowNav>(new RowNav());
