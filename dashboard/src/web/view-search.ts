// The view state: every part of a view lives in the URL's search parameters, so
// Back undoes a change and a link captures the view (docs/design/dashboard/fr-dp.md, DP4).
// One schema reads the parameters and writes them back.

import { z } from 'zod';

import { NO_SEARCH, QuickFilter, SearchText, type TaskFilter, type Visibility } from '../model/filter.ts';
import { ProjectPath } from '../model/paths.ts';
import { TaskId } from '../model/refs.ts';
import { PlanningStatus, type ResolvedTask } from '../model/task-graph.ts';
import { Tag } from '../model/task.ts';

// A parameter that may be repeated in the URL, such as `hide=a&hide=b`, read as
// a list whether it was given once, several times or not at all.
function repeated<T extends z.ZodType<string, string>>(item: T) {
  return z.codec(z.union([z.string(), z.array(z.string())]).optional(), z.array(item), {
    // Every item schema reads a string, so the strings are its input.
    decode: (value) => (value === undefined ? [] : [value].flat()) as z.input<T>[],
    encode: (values) => values,
  });
}

// The parameter names are recorded in docs/design/dashboard/fr-dp.md, DP4.3 and DP4.4.
const FilterParams = z.object({
  status: repeated(PlanningStatus),
  tag: repeated(Tag),
  only: QuickFilter.optional(),
  q: SearchText.default(NO_SEARCH),
});
type FilterParams = z.output<typeof FilterParams>;

const VisibilityParams = z.object({ show: repeated(ProjectPath), hide: repeated(ProjectPath) });
type VisibilityParams = z.output<typeof VisibilityParams>;

export function filterOf({ status, tag, only, q }: FilterParams): TaskFilter {
  return { statuses: status, tags: tag, only, text: q };
}

export function filterParams({ statuses, tags, only, text }: TaskFilter): FilterParams {
  return { status: statuses, tag: tags, only, q: text };
}

/** Returns the visibility that the URL parameters name. When both `show` and `hide` are given, `show` wins. */
export function visibilityOf({ show, hide }: VisibilityParams): Visibility {
  if (show.length > 0) return { kind: 'only', shown: show };
  if (hide.length > 0) return { kind: 'except', hidden: hide };
  return { kind: 'all' };
}

export function visibilityParams(visibility: Visibility): VisibilityParams {
  switch (visibility.kind) {
    case 'all':
      return { show: [], hide: [] };
    case 'except':
      return { show: [], hide: visibility.hidden };
    case 'only':
      return { show: visibility.shown, hide: [] };
  }
}

// How the List groups its rows.
export const Grouping = z.enum(['project', 'umbrella']);
export type Grouping = z.infer<typeof Grouping>;

// The selected task, in the form of the Task view's route (docs/design/dashboard/fr-dp.md, DP4.6).
const SELECTION = /^(?<project>.+)\/(?<id>[^/]+)$/;
export const Selection = z.codec(z.string().regex(SELECTION), z.object({ project: ProjectPath, id: TaskId }), {
  decode: (text) => {
    const { project, id } = SELECTION.exec(text)!.groups!;
    return { project: project!, id: id! };
  },
  encode: ({ project, id }) => `${project}/${id}`,
});
export type Selection = z.output<typeof Selection>;

export function selectionOf({ task }: ResolvedTask): Selection {
  return { project: task.project, id: task.id };
}

export const ViewSearch = FilterParams.extend(VisibilityParams.shape).extend({
  group: Grouping.default('project'),
  // The projects whose Strata lanes are folded to their headings (ui.md, "Strata").
  fold: repeated(ProjectPath),
  sel: Selection.optional(),
});
export type ViewSearch = z.output<typeof ViewSearch>;

// The parts of the view state that have no type of their own in the model. The
// filter and the visibility are read through filterOf and visibilityOf.
export type UrlOnlySearch = Pick<ViewSearch, 'group' | 'fold' | 'sel'>;

type RawSearch = Record<string, string | string[]>;

const DEFAULT_VIEW = ViewSearch.decode({});
const DEFAULTS = encoded(DEFAULT_VIEW);

/** Reads the search parameters. A parameter with a value it cannot read is left out, so a stale or hand-edited link still opens. */
export function decodeSearch(raw: RawSearch): ViewSearch {
  const params = { ...raw };
  for (;;) {
    const result = ViewSearch.safeDecode(params);
    if (result.success) return result.data;
    const bad = new Set(result.error.issues.map((issue) => String(issue.path[0])));
    for (const key of bad) delete params[key];
    if (bad.size === 0) return DEFAULT_VIEW;
  }
}

export function parseSearch(text: string): RawSearch {
  const params = new URLSearchParams(text);
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const values = params.getAll(key);
      return [key, values.length === 1 ? values[0]! : values];
    }),
  );
}

export function withDefaults(search: Partial<ViewSearch>): ViewSearch {
  return { ...DEFAULT_VIEW, ...search };
}

/**
 * Returns a router search update that changes the patched parameters and keeps the others.
 * A task that the patch selects unfolds its project's lane, so the selected row is drawn (ui.md, "Strata").
 */
export function patchSearch(patch: Partial<ViewSearch>): (prev: Partial<ViewSearch>) => ViewSearch {
  return (prev) => {
    const next = { ...withDefaults(prev), ...patch };
    const { sel } = patch;
    return sel ? { ...next, fold: next.fold.filter((path) => path !== sel.project) } : next;
  };
}

/** Returns the view state with every filter and the visibility at their defaults. */
export function withoutFilters({ group, fold, sel }: UrlOnlySearch): ViewSearch {
  return withDefaults({ group, fold, ...(sel && { sel }) });
}

/**
 * Returns the view state as a search string without its default values, so links stay short (fr-dp.md, DP4).
 * The router passes either a view state, whose missing keys take their defaults,
 * or the raw parameters it has just parsed, to normalize them.
 */
export function stringifySearch(search: Partial<ViewSearch> | RawSearch): string {
  const result = ViewSearch.safeEncode(withDefaults(search as Partial<ViewSearch>));
  const values = result.success ? (result.data as Record<string, unknown>) : encoded(decodeSearch(search as RawSearch));
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || JSON.stringify(value) === JSON.stringify(DEFAULTS[key])) continue;
    for (const item of [value].flat()) params.append(key, String(item));
  }
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

function encoded(view: ViewSearch): Record<string, unknown> {
  return ViewSearch.encode(view) as Record<string, unknown>;
}
