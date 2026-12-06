// The resolved view of a snapshot.

import { z } from 'zod';

import { ProjectPath } from './paths.ts';
import { Ref } from './refs.ts';
import { Snapshot } from './snapshot.ts';
import { Task, TaskFilePath } from './task.ts';

// Names one task file. A project can hold two files with one task id, so the
// file, not the id, tells tasks apart.
export const TaskLocator = z.object({ project: ProjectPath, file: TaskFilePath });
export type TaskLocator = z.infer<typeof TaskLocator>;

export function locatorOf(task: Task): TaskLocator {
  return { project: task.project, file: task.file };
}

export const LocatorKey = z.templateLiteral([z.string(), '//', z.string()]).brand<'LocatorKey'>();
export type LocatorKey = z.infer<typeof LocatorKey>;
export function locatorKey({ project, file }: TaskLocator): LocatorKey {
  return LocatorKey.parse(`${project}//${file}`);
}

export function taskKey(task: Task | ResolvedTask): LocatorKey {
  return locatorKey(locatorOf('task' in task ? task.task : task));
}

// What a ref resolved to (docs/design/dashboard/data.md, "Resolution").
export const Resolution = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('open'), targets: z.array(TaskLocator).nonempty() }),
  z.object({ kind: z.literal('missing') }),
  z.object({ kind: z.literal('no-project') }),
]);
export type Resolution = z.infer<typeof Resolution>;

export const ResolvedRef = z.object({ ref: Ref, resolution: Resolution });
export type ResolvedRef = z.infer<typeof ResolvedRef>;

/** Returns the tasks the open refs resolve to, in the order the refs are given. */
export function openTargets(refs: ResolvedRef[]): TaskLocator[] {
  return refs.flatMap((r) => (r.resolution.kind === 'open' ? r.resolution.targets : []));
}

// How a ref that names no open task failed to resolve.
export type UnresolvedKind = Exclude<Resolution['kind'], 'open'>;

export interface UnresolvedRef {
  ref: Ref;
  kind: UnresolvedKind;
}

/** Returns the refs that name no open task, in the order the refs are given. */
export function unresolvedRefs(refs: ResolvedRef[]): UnresolvedRef[] {
  return refs.flatMap((r) => (r.resolution.kind === 'open' ? [] : [{ ref: r.ref, kind: r.resolution.kind }]));
}

export const ResolutionProblem = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('self-dep'), ref: Ref }),
  z.object({ kind: z.literal('duplicate-id'), files: z.array(TaskFilePath).min(2) }),
]);
export type ResolutionProblem = z.infer<typeof ResolutionProblem>;

// The planning statuses of data.md, "Derived attributes", listed in rank order.
// Other is a missing status or one the task format does not define.
export const PlanningStatus = z.enum(['doing', 'ready', 'blocked', 'other']);
export type PlanningStatus = z.infer<typeof PlanningStatus>;

/** Returns the status's place in rank order (data.md, "Derived attributes"), from 0. */
export function planningOrder(status: PlanningStatus): number {
  return PlanningStatus.options.indexOf(status);
}

/** Returns how many of the tasks have each planning status. */
export function statusCounts(tasks: ResolvedTask[]): Record<PlanningStatus, number> {
  const counts: Record<PlanningStatus, number> = { doing: 0, ready: 0, blocked: 0, other: 0 };
  for (const t of tasks) counts[t.planning]++;
  return counts;
}

export const StratumLevel = z.number().int().nonnegative().brand<'StratumLevel'>();
export type StratumLevel = z.infer<typeof StratumLevel>;

// A task's stratum (data.md, "Derived attributes"). A task on a dependency
// cycle, or waiting on one, is stuck on the cycle and has no level.
export const Stratum = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('placed'), level: StratumLevel }),
  z.object({ kind: z.literal('stuck-on-cycle') }),
]);
export type Stratum = z.infer<typeof Stratum>;

// The umbrella a task is grouped under, and the others it is also a step of.
export const Umbrellas = z.object({ primary: TaskLocator, also: z.array(TaskLocator) });
export type Umbrellas = z.infer<typeof Umbrellas>;

/** Returns all the umbrellas, the primary one first. */
export function umbrellaLocators(umbrellas: Umbrellas | null): TaskLocator[] {
  return umbrellas ? [umbrellas.primary, ...umbrellas.also] : [];
}

// A task's position in planning order, from 0.
export const Rank = z.number().int().nonnegative().brand<'Rank'>();
export type Rank = z.infer<typeof Rank>;

export const ResolvedTask = z.object({
  task: Task,
  deps: z.array(ResolvedRef),
  // The tasks with an open dep on this one.
  dependents: z.array(TaskLocator),
  umbrella: Umbrellas.nullable(),
  // The tasks that name this one as their umbrella.
  steps: z.array(TaskLocator),
  planning: PlanningStatus,
  stratum: Stratum,
  rank: Rank,
  problems: z.array(ResolutionProblem),
});
export type ResolvedTask = z.infer<typeof ResolvedTask>;

export function byRank(a: ResolvedTask, b: ResolvedTask): number {
  return a.rank - b.rank;
}

export const Resolved = ResolvedTask.pick({ deps: true, umbrella: true, problems: true });
export type Resolved = z.infer<typeof Resolved>;

// A task is an umbrella when another names it in `part of` (data.md, "Resolution").
export function isUmbrella(task: Pick<ResolvedTask, 'steps'>): boolean {
  return task.steps.length > 0;
}

export const TaskGraph = Snapshot.omit({ tasks: true }).extend({ tasks: z.array(ResolvedTask) });
export type TaskGraph = z.output<typeof TaskGraph>;
