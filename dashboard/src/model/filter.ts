// The filters of a view (docs/design/dashboard/fr-dp.md, DP4). They only narrow
// what is shown (rule R1).

import { z } from 'zod';

import { ProjectPath } from './paths.ts';
import type { ProjectKey } from './project-name.ts';
import type { Project } from './project.ts';
import { idText } from './refs.ts';
import { isUmbrella, PlanningStatus, type ResolvedTask } from './task-graph.ts';
import { Tag } from './task.ts';

export const QuickFilter = z.enum(['umbrellas']);
export type QuickFilter = z.infer<typeof QuickFilter>;

// Matched, ignoring case, against the id, title, tags and project. Blank text does not filter.
export const SearchText = z.string().brand<'SearchText'>();
export type SearchText = z.infer<typeof SearchText>;

export const NO_SEARCH = SearchText.parse('');

// An empty list of statuses or tags does not filter.
export const TaskFilter = z.object({
  statuses: z.array(PlanningStatus),
  // A task is kept only when it has every one of the tags
  // (docs/design/dashboard/ui.md, "Tag filter").
  tags: z.array(Tag),
  only: QuickFilter.optional(),
  text: SearchText,
});
export type TaskFilter = z.infer<typeof TaskFilter>;

export function matchesFilter(filter: TaskFilter, resolved: ResolvedTask, projectKey: ProjectKey): boolean {
  const { task } = resolved;
  if (filter.statuses.length > 0 && !filter.statuses.includes(resolved.planning)) return false;
  if (!filter.tags.every((t) => task.tags.includes(t))) return false;
  if (filter.only === 'umbrellas' && !isUmbrella(resolved)) return false;
  const needle = filter.text.trim().toLowerCase();
  if (needle === '') return true;
  const haystack = [idText(task.id), task.title, ...task.tags, task.project, projectKey];
  return haystack.some((text) => text.toLowerCase().includes(needle));
}

/** Checks whether the filter keeps exactly the one given status. */
export function onlyStatus(filter: TaskFilter, status: PlanningStatus): boolean {
  return filter.statuses.length === 1 && filter.statuses[0] === status;
}

/** Returns the filter that keeps only the given status, or every status when the filter already keeps only it. */
export function toggleOnlyStatus(filter: TaskFilter, status: PlanningStatus): TaskFilter {
  return { ...filter, statuses: onlyStatus(filter, status) ? [] : [status] };
}

/** Checks whether the filter keeps only umbrellas. */
export function onlyUmbrellas(filter: TaskFilter): boolean {
  return filter.only === 'umbrellas';
}

/** Returns the filter that keeps only umbrellas, or every task when the filter already keeps only umbrellas. */
export function toggleOnlyUmbrellas(filter: TaskFilter): TaskFilter {
  return { ...filter, only: onlyUmbrellas(filter) ? undefined : 'umbrellas' };
}

/**
 * Returns the filter after a plain click on the given tag in the rail
 * (docs/design/dashboard/ui.md, "Layout").
 */
export function keepOnlyTag(filter: TaskFilter, tag: Tag): TaskFilter {
  return { ...filter, tags: [tag] };
}

export function hasTag(filter: TaskFilter, tag: Tag): boolean {
  return filter.tags.includes(tag);
}

/**
 * Returns the filter after a tag chip or a Ctrl/⌘-click on a rail tag toggles the given tag
 * (docs/design/dashboard/ui.md, "Tag filter" and "Layout").
 */
export function toggleTag(filter: TaskFilter, tag: Tag): TaskFilter {
  return { ...filter, tags: toggled(filter.tags, tag) };
}

export interface TagCount {
  tag: Tag;
  count: number;
}

/** Returns each tag of the tasks with how many tasks carry it, in tag order. */
export function tagCounts(tasks: ResolvedTask[]): TagCount[] {
  const byTag = Map.groupBy(tasks.flatMap((t) => t.task.tags), (tag) => tag);
  return [...byTag].map(([tag, all]) => ({ tag, count: all.length })).sort((a, b) => a.tag.localeCompare(b.tag));
}

/** Returns the items with the item added, or removed when they hold it. */
export function toggled<T>(items: T[], item: T): T[] {
  return items.includes(item) ? items.filter((i) => i !== item) : [...items, item];
}

// The projects whose tasks a view shows (docs/design/dashboard/ui.md, "Visibility").
export const Visibility = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('all') }),
  z.object({ kind: z.literal('except'), hidden: z.array(ProjectPath).min(1) }),
  z.object({ kind: z.literal('only'), shown: z.array(ProjectPath).min(1) }),
]);
export type Visibility = z.infer<typeof Visibility>;

// A visibility checked against the scanned projects.
export const ScannedVisibility = z.object({
  visibility: Visibility,
  // The paths that no scanned project has, such as a removed worktree.
  missing: z.array(ProjectPath),
});
export type ScannedVisibility = z.infer<typeof ScannedVisibility>;

export function isShown(visibility: Visibility, project: ProjectPath): boolean {
  switch (visibility.kind) {
    case 'all':
      return true;
    case 'except':
      return !visibility.hidden.includes(project);
    case 'only':
      return visibility.shown.includes(project);
  }
}

/** Checks whether the visibility shows only some projects, the given one among them. */
export function isOnlyShown(visibility: Visibility, project: ProjectPath): boolean {
  return visibility.kind === 'only' && visibility.shown.includes(project);
}

/** Returns the visibility without the paths that no scanned project has, and those paths. A visibility left with no paths is `all`. */
export function againstScan(visibility: Visibility, projects: Project[]): ScannedVisibility {
  const known = new Set(projects.map((p) => p.path));
  const listed = listedPaths(visibility);
  const missing = listed.filter((path) => !known.has(path));
  if (visibility.kind === 'all') return { visibility, missing };
  return { visibility: narrowed(visibility.kind, listed.filter((path) => known.has(path))), missing };
}

/** Returns the visibility after the eye toggle on the given project (docs/design/dashboard/ui.md, "Visibility", rail actions). */
export function toggleEye(visibility: Visibility, project: ProjectPath): Visibility {
  const kind = visibility.kind === 'only' ? 'only' : 'except';
  return narrowed(kind, toggled(listedPaths(visibility), project));
}

/** Returns the visibility after a plain click on the given project's rail row (docs/design/dashboard/ui.md, "Visibility", rail actions). */
export function showOnly(project: ProjectPath): Visibility {
  return { kind: 'only', shown: [project] };
}

/** Returns the visibility after a Ctrl/⌘-click on the given project's rail row (docs/design/dashboard/ui.md, "Visibility", rail actions). */
export function toggleShown(visibility: Visibility, project: ProjectPath): Visibility {
  return narrowed('only', toggled(visibility.kind === 'only' ? visibility.shown : [], project));
}

// The hidden paths in `except` mode, the shown ones in `only` mode.
function listedPaths(visibility: Visibility): ProjectPath[] {
  switch (visibility.kind) {
    case 'all':
      return [];
    case 'except':
      return visibility.hidden;
    case 'only':
      return visibility.shown;
  }
}

// Either mode left with no paths is `all`.
function narrowed(kind: 'except' | 'only', paths: ProjectPath[]): Visibility {
  if (paths.length === 0) return { kind: 'all' };
  return kind === 'except' ? { kind, hidden: paths } : { kind, shown: paths };
}
