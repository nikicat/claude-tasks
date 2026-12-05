// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { byId, graph, task } from '../../test/graphs.ts';
import { keyAction, keyTargetOf, type KeyPress, type PageState } from './hotkeys.ts';
import type { OpenTask } from './task-nav.ts';

const press = (key: string, more: Partial<KeyPress> = {}): KeyPress => ({ key, modified: false, target: 'page', ...more });
const state = (more: Partial<PageState> = {}): PageState => ({ chordPending: false, open: NONE, projectsFiltered: false, ...more });

const TASK = byId(graph({ api: { name: 'acme/api', tasks: { 'aaaaa-a.md': task('todo') } } }), 'api', 'aaaaa');
const NONE: OpenTask = { kind: 'none' };
const SIDE: OpenTask = { kind: 'side', task: TASK };
const PAGE: OpenTask = { kind: 'page', task: TASK };
const GONE_SIDE: OpenTask = { kind: 'gone', where: 'side' };
const GONE_PAGE: OpenTask = { kind: 'gone', where: 'page' };

describe('keyAction', () => {
  it('maps the page keys to their actions', () => {
    expect(keyAction(press('/'), state())).toEqual({ kind: 'focus-search' });
    expect(keyAction(press('j'), state())).toEqual({ kind: 'move', step: 1 });
    expect(keyAction(press('k'), state())).toEqual({ kind: 'move', step: -1 });
    expect(keyAction(press('n'), state())).toEqual({ kind: 'move-related', step: 1 });
    expect(keyAction(press('N'), state())).toEqual({ kind: 'move-related', step: -1 });
    expect(keyAction(press('r'), state())).toEqual({ kind: 'rescan' });
    expect(keyAction(press('x'), state())).toBeNull();
  });

  it('goes to a view on g then l or s, and reads the second key alone without the g', () => {
    expect(keyAction(press('g'), state())).toEqual({ kind: 'start-chord' });
    expect(keyAction(press('l'), state({ chordPending: true }))).toEqual({ kind: 'go', to: '/' });
    expect(keyAction(press('s'), state({ chordPending: true }))).toEqual({ kind: 'go', to: '/strata' });
    expect(keyAction(press('l'), state())).toBeNull();
    expect(keyAction(press('j'), state({ chordPending: true }))).toEqual({ kind: 'move', step: 1 });
  });

  it('clears the selection on Esc, and shows all projects on Esc in the rail while projects are filtered', () => {
    expect(keyAction(press('Escape'), state({ open: SIDE }))).toEqual({ kind: 'clear-selection' });
    expect(keyAction(press('Escape'), state())).toBeNull();
    expect(keyAction(press('Escape', { target: 'rail' }), state({ open: SIDE, projectsFiltered: true }))).toEqual({ kind: 'show-all-projects' });
    expect(keyAction(press('Escape', { target: 'rail' }), state({ open: SIDE }))).toEqual({ kind: 'clear-selection' });
    expect(keyAction(press('Escape'), state({ open: SIDE, projectsFiltered: true }))).toEqual({ kind: 'clear-selection' });
  });

  it('clears a selection that is gone on Esc, and leaves Esc and o to the browser in the Task view', () => {
    expect(keyAction(press('Escape'), state({ open: GONE_SIDE }))).toEqual({ kind: 'clear-selection' });
    for (const open of [PAGE, GONE_PAGE]) {
      expect(keyAction(press('Escape'), state({ open }))).toBeNull();
      expect(keyAction(press('o'), state({ open }))).toBeNull();
    }
  });

  it('maximizes on o, steps on [ and ], and copies the ref on y while a task is open', () => {
    expect(keyAction(press('o'), state({ open: SIDE }))).toEqual({ kind: 'maximize' });
    expect(keyAction(press('o'), state({ open: GONE_SIDE }))).toBeNull();
    expect(keyAction(press('['), state({ open: PAGE }))).toEqual({ kind: 'step', step: -1 });
    expect(keyAction(press(']'), state({ open: GONE_SIDE }))).toEqual({ kind: 'step', step: 1 });
    expect(keyAction(press('y'), state({ open: SIDE }))).toEqual({ kind: 'copy-ref' });
    expect(keyAction(press('y'), state({ open: GONE_SIDE }))).toBeNull();
    for (const key of ['o', '[', ']', 'y']) expect(keyAction(press(key), state())).toBeNull();
  });

  it('ignores keys in fields, menus and dialogs, and keys with a modifier', () => {
    for (const target of ['field', 'overlay'] as const) {
      expect(keyAction(press('j', { target }), state())).toBeNull();
      expect(keyAction(press('Escape', { target }), state({ open: SIDE }))).toBeNull();
    }
    expect(keyAction(press('j', { modified: true }), state())).toBeNull();
  });
});

describe('keyTargetOf', () => {
  it('tells fields, overlays and the rail from the rest of the page', () => {
    document.body.innerHTML = `
      <input id="field" />
      <div role="dialog"><nav data-part="rail"><button id="modal-rail"></button></nav></div>
      <div role="menu"><div id="menu-item"></div></div>
      <nav data-part="rail"><button id="rail"></button></nav>
      <div id="page"></div>`;
    const at = (id: string) => keyTargetOf(document.getElementById(id));
    expect(at('field')).toBe('field');
    expect(at('modal-rail')).toBe('overlay');
    expect(at('menu-item')).toBe('overlay');
    expect(at('rail')).toBe('rail');
    expect(at('page')).toBe('page');
    expect(keyTargetOf(null)).toBe('page');
  });
});
