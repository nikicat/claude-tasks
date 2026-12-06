// What every part of the page reads: the board, the view state from the URL,
// and what follows from them.

import { getRouteApi, rootRouteId, useNavigate } from '@tanstack/react-router';
import { createContext, useCallback, useMemo } from 'react';

import { againstScan, isShown, matchesFilter, type TaskFilter, type Visibility } from '../model/filter.ts';
import type { ProjectPath } from '../model/paths.ts';
import { statusCounts, type PlanningStatus, type ResolvedTask } from '../model/task-graph.ts';
import type { Board } from './board.ts';
import { Highlight } from './emphasis.ts';
import { useProvided } from './provided.ts';
import { filterOf, filterParams, patchSearch, visibilityOf, visibilityParams, type UrlOnlySearch, type ViewSearch } from './view-search.ts';

export const rootRoute = getRouteApi(rootRouteId);

export interface View {
  board: Board;
  search: UrlOnlySearch;
  filter: TaskFilter;
  visibility: Visibility;
  // Paths in the URL that no scanned project has any more.
  missing: ProjectPath[];
  // The tasks of the visible projects, in rank order, before the other filters.
  visible: ResolvedTask[];
  // The visible tasks that pass the filters, which are the rows of the views.
  shown: ResolvedTask[];
  // Per status, what every filter but status leaves, so each total says what clicking it would show.
  totals: Record<PlanningStatus, number>;
  highlight: Highlight;
}

export const ViewContext = createContext<View | null>(null);
ViewContext.displayName = 'ViewContext';

export const useView = (): View => useProvided(ViewContext);

/** Computes the view over every scanned task. The page computes it once, in Shell, and shares it through ViewContext (fr-dp.md, DP5.4). */
export function useViewState(): View {
  const { board } = rootRoute.useLoaderData();
  const search = rootRoute.useSearch();
  const { show, hide, status, tag, only, q, sel } = search;
  const filter = useMemo(() => filterOf({ status, tag, only, q }), [status, tag, only, q]);
  const visibilityPart = useMemo(() => {
    const scanned = againstScan(visibilityOf({ show, hide }), board.projects);
    const visible = board.tasks.filter((t) => isShown(scanned.visibility, t.task.project));
    return { ...scanned, visible };
  }, [board, show, hide]);
  const filtered = useMemo(() => {
    const matching = (f: TaskFilter) => visibilityPart.visible.filter((t) => matchesFilter(f, t, board.project(t.task.project).key));
    return { shown: matching(filter), totals: statusCounts(matching({ ...filter, statuses: [] })) };
  }, [board, visibilityPart, filter]);
  const highlight = useMemo(() => new Highlight(board.relations, board.selected(sel)), [board, sel]);
  return useMemo(() => ({ board, search, filter, ...visibilityPart, ...filtered, highlight }), [board, search, filter, visibilityPart, filtered, highlight]);
}

export type SearchPatch = Partial<ViewSearch>;
export interface NavigateOptions {
  replace?: boolean;
}

/**
 * Returns a function that changes part of the view state. With replace, the
 * change replaces the current history entry instead of adding one.
 */
export function useSetSearch(): (patch: SearchPatch, options?: NavigateOptions) => void {
  const navigate = useNavigate();
  return useCallback(
    (patch, options) => {
      void navigate({ to: '.', search: patchSearch(patch), replace: options?.replace ?? false, resetScroll: false });
    },
    [navigate],
  );
}

export function useSetFilter(): (filter: TaskFilter, options?: NavigateOptions) => void {
  const setSearch = useSetSearch();
  return useCallback((filter, options) => setSearch(filterParams(filter), options), [setSearch]);
}

export function useSetVisibility(): (visibility: Visibility) => void {
  const setSearch = useSetSearch();
  return useCallback((visibility) => setSearch(visibilityParams(visibility)), [setSearch]);
}
