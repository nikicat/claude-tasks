// The keys that work anywhere on the page (ui.md, "Keyboard").

import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { VIEW_PATHS, type ViewPath } from './listed-view.ts';
import type { RowNav } from './row-nav.ts';
import { placeOf, type OpenTask, type TaskNav } from './task-nav.ts';
import { useSetVisibility, useView } from './use-view.ts';
import { withDefaults } from './view-search.ts';

// Where a key was pressed. Fields, menus, popovers and dialogs handle their own
// keys, Esc included.
export type KeyTarget = 'field' | 'overlay' | 'rail' | 'page';

export interface KeyPress {
  key: string;
  // True if Alt, Ctrl or Meta is held. False otherwise.
  modified: boolean;
  target: KeyTarget;
}

export interface PageState {
  // True if `g` was pressed within CHORD_MS before this key. False otherwise.
  chordPending: boolean;
  open: OpenTask;
  projectsFiltered: boolean;
}

export type HotkeyAction =
  | { kind: 'focus-search' }
  | { kind: 'move'; step: 1 | -1 }
  | { kind: 'move-related'; step: 1 | -1 }
  | { kind: 'clear-selection' }
  | { kind: 'maximize' }
  | { kind: 'step'; step: 1 | -1 }
  | { kind: 'copy-ref' }
  | { kind: 'show-all-projects' }
  | { kind: 'rescan' }
  | { kind: 'start-chord' }
  | { kind: 'go'; to: ViewPath };

// The keys that the page also shows as hints, beside the controls they press.
export const HINTED_KEYS = { search: '/', rescan: 'r' } as const;

// `g` then `l` or `s` goes to List or Strata, within this many milliseconds.
export const CHORD_MS = 1000;

const CHORD_TARGETS = new Map<string, ViewPath>([
  ['l', VIEW_PATHS.list],
  ['s', VIEW_PATHS.strata],
]);

/** Returns what the key does on the page, or null when the page leaves the key alone. */
export function keyAction({ key, modified, target }: KeyPress, { chordPending, open, projectsFiltered }: PageState): HotkeyAction | null {
  if (modified || target === 'field' || target === 'overlay') return null;
  const to = chordPending ? CHORD_TARGETS.get(key) : undefined;
  if (to) return { kind: 'go', to };
  switch (key) {
    case HINTED_KEYS.search:
      return { kind: 'focus-search' };
    case 'j':
      return { kind: 'move', step: 1 };
    case 'k':
      return { kind: 'move', step: -1 };
    case 'n':
      return { kind: 'move-related', step: 1 };
    case 'N':
      return { kind: 'move-related', step: -1 };
    case 'g':
      return { kind: 'start-chord' };
    case HINTED_KEYS.rescan:
      return { kind: 'rescan' };
    case 'Escape':
      // Esc in the rail goes back to all projects (ui.md, "Visibility").
      if (projectsFiltered && target === 'rail') return { kind: 'show-all-projects' };
      return placeOf(open) === 'side' ? { kind: 'clear-selection' } : null;
    case 'o':
      return open.kind === 'side' ? { kind: 'maximize' } : null;
    case '[':
      return open.kind === 'none' ? null : { kind: 'step', step: -1 };
    case ']':
      return open.kind === 'none' ? null : { kind: 'step', step: 1 };
    case 'y':
      return open.kind === 'side' || open.kind === 'page' ? { kind: 'copy-ref' } : null;
    default:
      return null;
  }
}

export function keyTargetOf(target: EventTarget | null): KeyTarget {
  if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return 'field';
  if (!(target instanceof Element)) return 'page';
  if (target.closest('[role=menu], [role=dialog], [data-part=popover]')) return 'overlay';
  return target.closest('[data-part=rail]') ? 'rail' : 'page';
}

/**
 * Sets up the page's keys. They run in the capture phase, before the row grid,
 * which would otherwise take letters and Esc for itself.
 */
export function useHotkeys(nav: RowNav, taskNav: TaskNav, searchRef: React.RefObject<HTMLInputElement | null>, rescan: () => void): void {
  const navigate = useNavigate();
  const setVisibility = useSetVisibility();
  const { visibility } = useView();
  const projectsFiltered = visibility.kind !== 'all';
  useEffect(() => {
    let chordAt = 0;
    const run = (action: HotkeyAction) => {
      switch (action.kind) {
        case 'focus-search':
          return searchRef.current?.focus();
        case 'move':
          return nav.move(action.step);
        case 'move-related':
          return nav.moveToRelated(action.step);
        case 'clear-selection':
          return taskNav.close();
        case 'maximize':
          return taskNav.maximize();
        case 'step':
          return taskNav.step(action.step);
        case 'copy-ref':
          return taskNav.copyRef();
        case 'show-all-projects':
          return setVisibility({ kind: 'all' });
        case 'rescan':
          return rescan();
        case 'start-chord':
          chordAt = Date.now();
          return;
        case 'go':
          return void navigate({ to: action.to, search: withDefaults });
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const press = { key: e.key, modified: e.altKey || e.ctrlKey || e.metaKey, target: keyTargetOf(e.target) };
      const action = keyAction(press, { chordPending: Date.now() - chordAt < CHORD_MS, open: taskNav.opened, projectsFiltered });
      chordAt = 0;
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      run(action);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [nav, taskNav, navigate, setVisibility, searchRef, rescan, projectsFiltered]);
}
