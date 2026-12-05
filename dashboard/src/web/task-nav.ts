// The pane's buttons and the keys act on the open task through one TaskNav, so
// they do the same thing (ui.md, "Keyboard").

import { useMatch, useNavigate, useRouterState } from '@tanstack/react-router';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { taskKey, type LocatorKey, type ResolvedTask } from '../model/task-graph.ts';
import { listedViewAt, stepTarget, viewRows } from './listed-view.ts';
import { useSetSearch, useView, type NavigateOptions, type SearchPatch } from './use-view.ts';
import { patchSearch, selectionOf, type Selection } from './view-search.ts';

// The route of the Task view (fr-dp.md, DP4.1).
export const TASK_ROUTE = '/t/$';

// How long the Copy ref button says that it copied, in milliseconds.
const COPIED_MS = 1500;

// The side pane beside a listed view, or the Task view.
export type PaneVariant = 'side' | 'page';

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
  // Opens the task in place of the open one. The search patch changes more of the view state in the same history entry.
  open(task: ResolvedTask, search?: SearchPatch): void;
  maximize(): void;
  step(by: 1 | -1): void;
  copyRef(): void;
  close(): void;
}

export const TaskNavContext = createContext<TaskNav | null>(null);

export function useTaskNav(): TaskNav {
  const nav = useContext(TaskNavContext);
  if (!nav) throw new Error('useTaskNav needs the TaskNavContext that Shell provides');
  return nav;
}

interface ShowPageOptions extends NavigateOptions {
  search?: SearchPatch;
}

/** Returns the task navigation for the current route. */
export function useTaskNavState(): TaskNav {
  const { board, shown, search } = useView();
  const navigate = useNavigate();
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
    const showPage = (target: ResolvedTask, { replace = false, search: patch = {} }: ShowPageOptions = {}) =>
      void navigate({ to: TASK_ROUTE, params: { sel: selectionOf(target) }, search: patchSearch({ ...patch, sel: undefined }), replace });
    const open = (target: ResolvedTask, patch: SearchPatch = {}) =>
      page ? showPage(target, { search: patch }) : setSearch({ ...patch, sel: selectionOf(target) });

    return {
      opened,
      rows,
      position,
      copied,
      open,
      maximize() {
        if (task) showPage(task);
      },
      step(by) {
        const next = stepTarget(rows, position, by);
        if (!next) return;
        // Stepping in the Task view replaces its history entry, so Back skips the steps.
        if (page) showPage(next, { replace: true });
        else open(next);
      },
      copyRef() {
        if (task) void navigator.clipboard?.writeText(board.writtenRef(task, null)).then(() => setCopied(taskKey(task)));
      },
      close: () => setSearch({ sel: undefined }),
    };
  }, [board, shown, search, navigate, setSearch, path, page, copied]);
}

// The Task view always has a task open, even one that its URL cannot name.
function openTaskOf(where: PaneVariant, sel: Selection | undefined, task: ResolvedTask | undefined): OpenTask {
  if (task) return { kind: where, task };
  return where === 'page' || sel ? { kind: 'gone', where } : { kind: 'none' };
}
