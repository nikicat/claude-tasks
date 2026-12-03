// The keys that work anywhere on the page (ui.md, "Keyboard").

import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import type { RowNav } from './row-nav.ts';
import { useSetSearch, useSetVisibility, useView } from './use-view.ts';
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
  selected: boolean;
  projectsFiltered: boolean;
}

export type ViewPath = '/' | '/strata';

export type HotkeyAction =
  | { kind: 'focus-search' }
  | { kind: 'move'; step: 1 | -1 }
  | { kind: 'move-related'; step: 1 | -1 }
  | { kind: 'clear-selection' }
  | { kind: 'show-all-projects' }
  | { kind: 'start-chord' }
  | { kind: 'go'; to: ViewPath };

// `g` then `l` or `s` goes to List or Strata, within this many milliseconds.
export const CHORD_MS = 1000;

const CHORD_TARGETS = new Map<string, ViewPath>([
  ['l', '/'],
  ['s', '/strata'],
]);

/** Returns what the key does on the page, or null when the page leaves the key alone. */
export function keyAction({ key, modified, target }: KeyPress, { chordPending, selected, projectsFiltered }: PageState): HotkeyAction | null {
  if (modified || target === 'field' || target === 'overlay') return null;
  const to = chordPending ? CHORD_TARGETS.get(key) : undefined;
  if (to) return { kind: 'go', to };
  switch (key) {
    case '/':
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
    case 'Escape':
      // Esc in the rail goes back to all projects (ui.md, "Visibility").
      if (projectsFiltered && target === 'rail') return { kind: 'show-all-projects' };
      return selected ? { kind: 'clear-selection' } : null;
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
export function useHotkeys(nav: RowNav, searchRef: React.RefObject<HTMLInputElement | null>): void {
  const navigate = useNavigate();
  const setSearch = useSetSearch();
  const setVisibility = useSetVisibility();
  const { search, visibility } = useView();
  const selected = search.sel !== undefined;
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
          return setSearch({ sel: undefined });
        case 'show-all-projects':
          return setVisibility({ kind: 'all' });
        case 'start-chord':
          chordAt = Date.now();
          return;
        case 'go':
          return void navigate({ to: action.to, search: withDefaults });
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const press = { key: e.key, modified: e.altKey || e.ctrlKey || e.metaKey, target: keyTargetOf(e.target) };
      const action = keyAction(press, { chordPending: Date.now() - chordAt < CHORD_MS, selected, projectsFiltered });
      chordAt = 0;
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      run(action);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [nav, navigate, setSearch, setVisibility, searchRef, selected, projectsFiltered]);
}
