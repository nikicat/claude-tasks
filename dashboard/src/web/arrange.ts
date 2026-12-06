// How the shown tasks are laid out: List sections and Strata lanes
// (docs/design/dashboard/fr-dp.md, DP5.1 and DP5.2; ui.md, "Views").

import { z } from 'zod';

import { Digraph } from '../model/graph.ts';
import type { ProjectPath } from '../model/paths.ts';
import type { Project } from '../model/project.ts';
import { isUmbrella, locatorKey, taskKey, type LocatorKey, type ResolvedTask } from '../model/task-graph.ts';
import type { Grouping } from './view-search.ts';

// How many umbrellas a List row is nested under.
export const NestingDepth = z.number().int().nonnegative().brand<'NestingDepth'>();
export type NestingDepth = z.infer<typeof NestingDepth>;

const TOP = NestingDepth.parse(0);
const STEP = NestingDepth.parse(1);

// What a row's indent measures: its nesting in the List, its task's stratum in Strata.
export type Indent = { by: 'nesting'; depth: NestingDepth } | { by: 'stratum' };

export interface Row {
  key: LocatorKey;
  task: ResolvedTask;
  indent: Indent;
  // The project a short ref is read from; null in a section of several projects.
  context: ProjectPath | null;
}

// A row of a project's section, whose short refs are read from that project.
type ProjectRow = Row & { context: ProjectPath };

export type SectionHead =
  | { kind: 'project'; project: ProjectPath }
  | { kind: 'umbrella'; umbrella: ResolvedTask }
  | { kind: 'no-umbrella' }
  // Strata only: tasks on a dependency cycle, or waiting on one.
  | { kind: 'cycle' };

export const SectionKey = z.string().brand<'SectionKey'>();
export type SectionKey = z.infer<typeof SectionKey>;

// Whether a section can be folded to its heading, and whether it is. Only Strata's
// project lanes fold (ui.md, "Strata").
export type Fold = 'fixed' | 'open' | 'folded';

export interface Section {
  key: SectionKey;
  head: SectionHead;
  // Every row of the section, drawn or not, so a folded heading keeps its counts.
  rows: Row[];
  fold: Fold;
}

/** Returns the rows that the section draws: none while it is folded. */
export function drawnRows({ rows, fold }: Section): Row[] {
  return fold === 'folded' ? [] : rows;
}

/**
 * Arranges the shown tasks, given in rank order, for the List. Under Group by
 * Project an umbrella's steps are nested beneath it. A task appears once: a step
 * of two umbrellas goes under its primary one.
 */
export function listSections(projects: Project[], shown: ResolvedTask[], group: Grouping): Section[] {
  switch (group) {
    case 'project':
      return byProject(projects, nestSteps(shown));
    case 'umbrella':
      return byUmbrella(shown, singleProject(shown));
  }
}

/**
 * Arranges the shown tasks, given in rank order, for Strata: one lane per project, its rows in the order
 * that ui.md, "Strata" gives, and a final Cycle lane. The lanes of the folded projects are folded.
 */
export function strataLanes(projects: Project[], shown: ResolvedTask[], folded: readonly ProjectPath[]): Section[] {
  const placed = shown.filter((t) => t.stratum.kind === 'placed');
  const cycle = shown.filter((t) => t.stratum.kind === 'stuck-on-cycle');
  const lanes = byProject(projects, placed.map((task) => row(task, BY_STRATUM, task.task.project)));
  return nonEmpty([
    ...lanes.map(
      (lane) =>
        ({
          ...lane,
          rows: laneOrder(lane.rows),
          fold: lane.head.kind === 'project' && folded.includes(lane.head.project) ? 'folded' : 'open',
        }) as const,
    ),
    section({ kind: 'cycle' }, cycle.map((t) => row(t, BY_STRATUM, singleProject(shown)))),
  ]);
}

/** Orders a lane's rows, given in rank order, as ui.md, "Strata" gives. */
function laneOrder(rows: Row[]): Row[] {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const edges = rows.flatMap((r) => r.task.dependents.map(locatorKey).filter((d) => byKey.has(d)).map((d) => [r.key, d] as const));
  return new Digraph(byKey.keys(), edges).topologicalOrder().map((key) => byKey.get(key)!);
}

/** Returns the row's indent in steps, the value of its `--indent` custom property (ui.md, "Customizing the look"). A task stuck on a cycle is not indented. */
export function indentSteps({ indent, task }: Row): number {
  if (indent.by === 'nesting') return indent.depth;
  return task.stratum.kind === 'placed' ? task.stratum.level : 0;
}

const BY_STRATUM: Indent = { by: 'stratum' };

function nested(depth: NestingDepth): Indent {
  return { by: 'nesting', depth };
}

function row<C extends ProjectPath | null>(task: ResolvedTask, indent: Indent, context: C): Row & { context: C } {
  return { key: taskKey(task), task, indent, context };
}

function section(head: SectionHead, rows: Row[]): Section {
  return { key: sectionKey(head), head, rows, fold: 'fixed' };
}

function sectionKey(head: SectionHead): SectionKey {
  switch (head.kind) {
    case 'project':
      return SectionKey.parse(`project:${head.project}`);
    case 'umbrella':
      return SectionKey.parse(`umbrella:${taskKey(head.umbrella)}`);
    case 'no-umbrella':
    case 'cycle':
      return SectionKey.parse(head.kind);
  }
}

// The key of the task's primary umbrella, when that umbrella is among the given keys.
function primaryIn(task: ResolvedTask, keys: ReadonlySet<LocatorKey>): LocatorKey | null {
  const primary = task.umbrella && locatorKey(task.umbrella.primary);
  return primary && keys.has(primary) ? primary : null;
}

// The rows of the List's project grouping: each task that is not nested, followed
// by its nested steps, depth first. A row's context is the project of the
// section it lands in, so a step from another project shows a qualified ref.
function nestSteps(shown: ResolvedTask[]): ProjectRow[] {
  const tasks = new Map(shown.map((t) => [taskKey(t), t]));
  const keys = new Set(tasks.keys());
  const parents = shown.flatMap((t) => {
    const parent = primaryIn(t, keys);
    return parent ? [{ parent, step: taskKey(t) }] : [];
  });
  const steps = new Set(parents.map((p) => p.step));
  const tops = [...keys].filter((k) => !steps.has(k));
  // Umbrellas that are steps of each other have no top; each such task starts its own nesting.
  const visits = new Digraph(keys, parents.map((p) => [p.parent, p.step] as const)).preorder([...tops, ...keys], 'forward');
  return visits.map(({ node, root, depth }) => row(tasks.get(node)!, nested(NestingDepth.parse(depth)), tasks.get(root)!.task.project));
}

// Sections of one project each, in the snapshot's project order. A row belongs
// to the project of its context, so nested steps stay under their umbrella.
function byProject(projects: Project[], rows: ProjectRow[]): Section[] {
  const groups = Map.groupBy(rows, (r) => r.context);
  return projects.flatMap((p) => {
    const inProject = groups.get(p.path);
    return inProject ? [section({ kind: 'project', project: p.path }, inProject)] : [];
  });
}

// One section per shown umbrella, in the order of the tasks given: the umbrella,
// then the steps whose primary umbrella it is. The rest go in a final section.
function byUmbrella(tasks: ResolvedTask[], context: ProjectPath | null): Section[] {
  const umbrellas = tasks.filter(isUmbrella);
  const umbrellaKeys = new Set(umbrellas.map(taskKey));
  const under = (t: ResolvedTask) => (umbrellaKeys.has(taskKey(t)) ? null : primaryIn(t, umbrellaKeys));
  const steps = Map.groupBy(tasks.filter((t) => under(t) !== null), (t) => under(t)!);
  const rest = tasks.filter((t) => !umbrellaKeys.has(taskKey(t)) && under(t) === null);
  return nonEmpty([
    ...umbrellas.map((u) =>
      section({ kind: 'umbrella', umbrella: u }, [row(u, nested(TOP), context), ...(steps.get(taskKey(u)) ?? []).map((t) => row(t, nested(STEP), context))]),
    ),
    section({ kind: 'no-umbrella' }, rest.map((t) => row(t, nested(TOP), context))),
  ]);
}

/** Returns the project that every shown task is in, and null otherwise. Refs are read from it. */
function singleProject(shown: ResolvedTask[]): ProjectPath | null {
  const projects = new Set(shown.map((t) => t.task.project));
  return projects.size === 1 ? [...projects][0]! : null;
}

function nonEmpty(sections: Section[]): Section[] {
  return sections.filter((s) => s.rows.length > 0);
}
