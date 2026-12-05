// The pane's buttons and the keys act on the open task through one TaskNav, so
// they do the same thing (ui.md, "Keyboard").

import { useMatch, useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import { createContext, useEffect, useMemo, useState } from 'react';

import { taskKey, type LocatorKey, type ResolvedTask } from '../model/task-graph.ts';
import { listedViewAt, stepTarget, VIEW_PATHS, viewRows } from './listed-view.ts';
import { useProvided } from './provided.ts';
import { useSetSearch, useView, type NavigateOptions, type SearchPatch } from './use-view.ts';
import { patchSearch, selectionOf, type Selection } from './view-search.ts';

// The route of the Task view (fr-dp.md, DP4.1).
export const TASK_ROUTE = '/t/$';

// How long the Copy ref button says that it copied, in milliseconds.
const COPIED_MS = 1500;

// The side pane beside a listed view, or the Task view.
export type PaneVariant = 'side' | 'page';

// Where the Task view's back button leads. It leads to a listed view, or to the
// Task view of the task that opened this one (ui.md, "Task view").
export type BackTo = 'list' | 'task';

declare module '@tanstack/react-router' {
  interface HistoryState {
    // Set on the history entry of a Task view that the dashboard opened.
    backTo?: BackTo;
  }
}

// The task that the URL opens, and where. A gone task is one that the scan does
// not have, or that the URL cannot name (ui.md, "Empty and error states").
export type OpenTask =
  | { kind: 'none' }
  | { kind: 'side'; task: ResolvedTask }
  | { kind: 'page'; task: ResolvedTask }
  | { kind: 'gone'; where: PaneVariant };

/** Returns where the open task is shown, or null when no task is open. */
export function placeOf(open: OpenTask): PaneVariant | null {
  switch (open.kind) {
    case 'none':
      return null;
    case 'gone':
      return open.where;
    default:
      return open.kind;
  }
}

export interface TaskNav {
  opened: OpenTask;
  // The rows that `[` and `]` step through: the listed view's, and the List's in the Task view.
  rows: ResolvedTask[];
  // The open task's index in rows, or null when it is not among them.
  position: number | null;
  // The task whose ref was copied last, while the button says so.
  copied: LocatorKey | null;
  backTo: BackTo;
  // Opens the task in place of the open one. The search patch changes more of the view state in the same history entry.
  open(task: ResolvedTask, search?: SearchPatch): void;
  maximize(): void;
  step(by: 1 | -1): void;
  copyRef(): void;
  close(): void;
  // Goes back as the browser's Back does. A Task view that the dashboard did not
  // open is replaced by the List, with its task selected (ui.md, "Task view").
  back(): void;
}

export const TaskNavContext = createContext<TaskNav | null>(null);
TaskNavContext.displayName = 'TaskNavContext';

export const useTaskNav = (): TaskNav => useProvided(TaskNavContext);

interface ShowPageOptions extends NavigateOptions {
  search?: SearchPatch;
  backTo: BackTo | undefined;
}

/** Returns the task navigation for the current route. */
export function useTaskNavState(): TaskNav {
  const { board, shown, search } = useView();
  const navigate = useNavigate();
  const { history } = useRouter();
  const stored = useRouterState({ select: (s) => s.location.state.backTo });
  const setSearch = useSetSearch();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const page = useMatch({ from: TASK_ROUTE, shouldThrow: false });
  const [copied, setCopied] = useState<LocatorKey | null>(null);

  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  return useMemo(() => {
    const sel = page ? page.params.sel : search.sel;
    const task = board.selected(sel);
    const opened = openTaskOf(page ? 'page' : 'side', sel, task);
    const rows = viewRows(listedViewAt(path) ?? 'list', board, shown, search.group);
    const at = task ? rows.indexOf(task) : -1;
    const position = at === -1 ? null : at;
    const showPage = (target: ResolvedTask, { replace = false, search: patch = {}, backTo }: ShowPageOptions) =>
      void navigate({
        to: TASK_ROUTE,
        params: { sel: selectionOf(target) },
        search: patchSearch({ ...patch, sel: undefined }),
        state: backTo ? { backTo } : {},
        replace,
      });
    const open = (target: ResolvedTask, patch: SearchPatch = {}) =>
      page ? showPage(target, { search: patch, backTo: 'task' }) : setSearch({ ...patch, sel: selectionOf(target) });

    return {
      opened,
      rows,
      position,
      copied,
      backTo: stored ?? 'list',
      open,
      maximize() {
        if (task) showPage(task, { backTo: 'list' });
      },
      step(by) {
        const next = stepTarget(rows, position, by);
        if (!next) return;
        // Stepping replaces the Task view's history entry (ui.md, "Task view").
        if (page) showPage(next, { replace: true, backTo: stored });
        else open(next);
      },
      copyRef() {
        if (task) void navigator.clipboard?.writeText(board.from(null).written(task)).then(() => setCopied(taskKey(task)));
      },
      close: () => setSearch({ sel: undefined }),
      back() {
        if (stored) history.back();
        else void navigate({ to: VIEW_PATHS.list, search: patchSearch({ sel: task && selectionOf(task) }), replace: true });
      },
    };
  }, [board, shown, search, navigate, history, stored, setSearch, path, page, copied]);
}

// The Task view always has a task open, even one that its URL cannot name.
function openTaskOf(where: PaneVariant, sel: Selection | undefined, task: ResolvedTask | undefined): OpenTask {
  if (task) return { kind: where, task };
  return where === 'page' || sel ? { kind: 'gone', where } : { kind: 'none' };
}
