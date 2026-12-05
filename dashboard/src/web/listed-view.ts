// `[` and `]` step through a listed view's rows in the order the view shows them (ui.md, "Keyboard").

import { z } from 'zod';

import type { ResolvedTask } from '../model/task-graph.ts';
import { listSections, strataLanes, type Section } from './arrange.ts';
import type { Board } from './board.ts';
import type { Grouping } from './view-search.ts';

export const ListedView = z.enum(['list', 'strata']);
export type ListedView = z.infer<typeof ListedView>;

export const VIEW_PATHS = { list: '/', strata: '/strata' } as const satisfies Record<ListedView, string>;
export type ViewPath = (typeof VIEW_PATHS)[ListedView];

/** Returns the listed view at the route path, or null for another route. */
export function listedViewAt(path: string): ListedView | null {
  return ListedView.options.find((view) => VIEW_PATHS[view] === path) ?? null;
}

/** Returns the view's sections. Strata ignores the grouping. */
export function viewSections(view: ListedView, board: Board, shown: ResolvedTask[], group: Grouping): Section[] {
  return view === 'list' ? listSections(board.projects, shown, group) : strataLanes(board.projects, shown);
}

/** Returns the view's rows, in the order it shows them. */
export function viewRows(view: ListedView, board: Board, shown: ResolvedTask[], group: Grouping): ResolvedTask[] {
  return viewSections(view, board, shown, group).flatMap((s) => s.rows.map((r) => r.task));
}

/** Returns the row that a step lands on. From no position it lands on the first or the last row. Past either end it lands on none. */
export function stepTarget<T>(rows: readonly T[], position: number | null, by: 1 | -1): T | undefined {
  if (position === null) return by === 1 ? rows[0] : rows.at(-1);
  return rows[position + by];
}
