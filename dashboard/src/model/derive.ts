// Every derived value is computed over all tasks, never over the shown ones
// (docs/design/dashboard/fr-dp.md, R1; data.md, "Derived attributes").

import { z } from 'zod';

import { Digraph, type Direction } from './graph.ts';
import { compareProjects } from './project.ts';
import { ProjectIndex } from './resolve.ts';
import type { Snapshot } from './snapshot.ts';
import {
  locatorKey,
  locatorOf,
  openTargets,
  planningOrder,
  Rank,
  StratumLevel,
  taskKey,
  umbrellaLocators,
  type LocatorKey,
  type PlanningStatus,
  type Resolved,
  type Stratum,
  type TaskGraph,
  type TaskLocator,
} from './task-graph.ts';
import type { Task } from './task.ts';

// One task with its refs looked up.
interface Entry extends Resolved {
  key: LocatorKey;
  task: Task;
  planning: PlanningStatus;
}

export function buildTaskGraph(snapshot: Snapshot): TaskGraph {
  const index = new ProjectIndex(snapshot.projects, snapshot.tasks);
  const entries = resolveAll(index, snapshot.tasks);
  const graph = dependencyGraph(entries);
  const layers = graph.layers();
  const steps = stepsByUmbrella(entries);
  const ranks = planningRanks(entries, graph, index);
  const locators = locatorsByKey(entries);
  const { tasks: _tasks, ...rest } = snapshot;
  return {
    ...rest,
    tasks: entries.map((e) => ({
      task: e.task,
      deps: e.deps,
      dependents: [...graph.next(e.key, 'forward')].sort().map((k) => locators.get(k)!),
      umbrella: e.umbrella,
      steps: steps.get(e.key) ?? [],
      planning: e.planning,
      stratum: stratumOf(layers.get(e.key) ?? null),
      rank: ranks.get(e.key)!,
      problems: e.problems,
    })),
  };
}

function resolveAll(index: ProjectIndex, tasks: Task[]): Entry[] {
  return tasks.map((task) => {
    const resolved = index.resolveTask(task);
    return { ...resolved, key: taskKey(task), task, planning: planningStatus(task, resolved) };
  });
}

// A todo task is ready when none of its deps is open, and blocked otherwise
// (data.md, "Derived attributes").
function planningStatus(task: Task, { deps }: Resolved): PlanningStatus {
  if (task.status.kind !== 'set') return 'other';
  if (task.status.status === 'doing') return 'doing';
  return openTargets(deps).length === 0 ? 'ready' : 'blocked';
}

function stratumOf(layer: number | null): Stratum {
  return layer === null ? { kind: 'stuck-on-cycle' } : { kind: 'placed', level: StratumLevel.parse(layer) };
}

// An edge runs from a dep to the task that waits on it.
function dependencyGraph(entries: { task: Task; deps: Resolved['deps'] }[]): Digraph<LocatorKey> {
  const edges = entries.flatMap(({ task, deps }) => openTargets(deps).map((target) => [locatorKey(target), taskKey(task)] as const));
  return new Digraph(
    entries.map((e) => taskKey(e.task)),
    edges,
  );
}

function locatorsByKey(tasks: { task: Task }[]): Map<LocatorKey, TaskLocator> {
  return new Map(tasks.map((t) => [taskKey(t.task), locatorOf(t.task)]));
}

function stepsByUmbrella(entries: Entry[]): Map<LocatorKey, TaskLocator[]> {
  const links = entries.flatMap((e) =>
    umbrellaLocators(e.umbrella).map((umbrella) => ({ umbrella: locatorKey(umbrella), step: locatorOf(e.task) })),
  );
  return new Map(Map.groupBy(links, (l) => l.umbrella).entries().map(([umbrella, ls]) => [umbrella, ls.map((l) => l.step)]));
}

// The rank order of data.md, "Derived attributes".
function planningRanks(entries: Entry[], graph: Digraph<LocatorKey>, index: ProjectIndex): Map<LocatorKey, Rank> {
  const dependents = new Map(entries.map((e) => [e.key, graph.reachable(e.key, 'forward').size]));
  const order = entries.toSorted(
    (a, b) =>
      planningOrder(a.planning) - planningOrder(b.planning) ||
      dependents.get(b.key)! - dependents.get(a.key)! ||
      compareProjects(index.project(a.task.project), index.project(b.task.project)) ||
      a.task.id.localeCompare(b.task.id) ||
      a.task.file.localeCompare(b.task.file),
  );
  return new Map(order.map((e, i) => [e.key, Rank.parse(i)]));
}

// How a related task stands to the given task. Up: the given task needs it.
// Down: it waits on the given task.
export const RelationDirection = z.enum(['up', 'down']);
export type RelationDirection = z.infer<typeof RelationDirection>;

function graphDirection(direction: RelationDirection): Direction {
  return direction === 'up' ? 'backward' : 'forward';
}

// How many deps apart two related tasks are: 1 for a direct relation.
export const Distance = z.number().int().positive().brand<'Distance'>();
export type Distance = z.infer<typeof Distance>;

export interface RelatedTask {
  task: TaskLocator;
  direction: RelationDirection;
  distance: Distance;
}

export class Relations {
  readonly #digraph: Digraph<LocatorKey>;
  readonly #locators: Map<LocatorKey, TaskLocator>;

  constructor(graph: TaskGraph) {
    this.#digraph = dependencyGraph(graph.tasks);
    this.#locators = locatorsByKey(graph.tasks);
  }

  /** Returns the given task's related tasks (data.md, "Derived attributes"). */
  of(task: TaskLocator): RelatedTask[] {
    const found = new Map<LocatorKey, RelatedTask>();
    for (const direction of RelationDirection.options) {
      for (const [key, edges] of this.#digraph.reachable(locatorKey(task), graphDirection(direction))) {
        const distance = Distance.parse(edges);
        const known = found.get(key);
        if (!known || distance < known.distance) found.set(key, { task: this.#locators.get(key)!, direction, distance });
      }
    }
    return [...found.values()].sort((a, b) => a.distance - b.distance || locatorKey(a.task).localeCompare(locatorKey(b.task)));
  }
}
