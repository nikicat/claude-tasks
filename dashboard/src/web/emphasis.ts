// How each row stands to the selected task (docs/design/dashboard/ui.md,
// "Selection and highlighting"). Only the rows shown are tinted, and the related
// tasks that are not shown are counted.

import { related, type Distance, type RelatedTask, type RelationDirection } from '../model/derive.ts';
import { locatorKey, locatorOf, taskKey, type LocatorKey, type ResolvedTask, type TaskGraph } from '../model/task-graph.ts';

export type Emphasis =
  | { level: 'selected' }
  | { level: 'direct'; direction: RelationDirection }
  | { level: 'indirect'; direction: RelationDirection; distance: Distance }
  | { level: 'none' };

const NONE: Emphasis = { level: 'none' };

type RelatedEmphasis = Extract<Emphasis, { level: 'direct' | 'indirect' }>;

export type LevelCounts = Record<RelatedEmphasis['level'], number>;

export interface RelatedCounts extends Record<RelationDirection, LevelCounts> {
  hidden: number;
}

/** Returns the direction of a direct or indirect row, and undefined for the selected row and unrelated rows. */
export function emphasisDirection(emphasis: Emphasis): RelationDirection | undefined {
  return emphasis.level === 'direct' || emphasis.level === 'indirect' ? emphasis.direction : undefined;
}

export class Highlight {
  readonly selected: ResolvedTask | undefined;
  readonly selectedKey: LocatorKey | null;
  readonly #related: RelatedTask[];
  readonly #levels: Map<LocatorKey, Emphasis>;

  constructor(graph: TaskGraph, selected: ResolvedTask | undefined) {
    this.selected = selected;
    this.selectedKey = selected ? taskKey(selected) : null;
    this.#related = selected ? related(graph, locatorOf(selected.task)) : [];
    this.#levels = new Map(this.#related.map((r) => [locatorKey(r.task), emphasisOf(r)]));
    if (this.selectedKey) this.#levels.set(this.selectedKey, { level: 'selected' });
  }

  of(key: LocatorKey): Emphasis {
    return this.#levels.get(key) ?? NONE;
  }

  /** Checks whether the task is related to the selected one, directly or further along the chain. */
  isRelated(key: LocatorKey): boolean {
    return emphasisDirection(this.of(key)) !== undefined;
  }

  /** Returns how many related tasks of each direction and level are among the given rows, and how many are not. */
  count(shown: ReadonlySet<LocatorKey>): RelatedCounts {
    const counts: RelatedCounts = { up: { direct: 0, indirect: 0 }, down: { direct: 0, indirect: 0 }, hidden: 0 };
    for (const r of this.#related) {
      if (!shown.has(locatorKey(r.task))) counts.hidden++;
      else counts[r.direction][emphasisOf(r).level]++;
    }
    return counts;
  }
}

function emphasisOf({ direction, distance }: RelatedTask): RelatedEmphasis {
  return distance === 1 ? { level: 'direct', direction } : { level: 'indirect', direction, distance };
}

// The names of a task's two sides: the tasks it depends on, and the tasks it blocks.
export const RELATION_LABEL: Record<RelationDirection, string> = { up: 'Depends on', down: 'Blocks' };

/** Returns the words for a related row's emphasis, and null for the selected row and unrelated rows (ui.md, "Selection and highlighting"). */
export function emphasisLabel(emphasis: Emphasis): string | null {
  switch (emphasis.level) {
    case 'selected':
    case 'none':
      return null;
    case 'direct':
      return emphasis.direction === 'up' ? 'needed by selected' : 'waits on selected';
    case 'indirect':
      return `${emphasis.distance} steps ${emphasis.direction === 'up' ? 'before' : 'after'} selected`;
  }
}
