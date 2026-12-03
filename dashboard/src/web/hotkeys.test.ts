// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { keyAction, keyTargetOf, type KeyPress, type PageState } from './hotkeys.ts';

const press = (key: string, more: Partial<KeyPress> = {}): KeyPress => ({ key, modified: false, target: 'page', ...more });
const state = (more: Partial<PageState> = {}): PageState => ({ chordPending: false, selected: false, projectsFiltered: false, ...more });

describe('keyAction', () => {
  it('maps the page keys to their actions', () => {
    expect(keyAction(press('/'), state())).toEqual({ kind: 'focus-search' });
    expect(keyAction(press('j'), state())).toEqual({ kind: 'move', step: 1 });
    expect(keyAction(press('k'), state())).toEqual({ kind: 'move', step: -1 });
    expect(keyAction(press('n'), state())).toEqual({ kind: 'move-related', step: 1 });
    expect(keyAction(press('N'), state())).toEqual({ kind: 'move-related', step: -1 });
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
    expect(keyAction(press('Escape'), state({ selected: true }))).toEqual({ kind: 'clear-selection' });
    expect(keyAction(press('Escape'), state())).toBeNull();
    expect(keyAction(press('Escape', { target: 'rail' }), state({ selected: true, projectsFiltered: true }))).toEqual({ kind: 'show-all-projects' });
    expect(keyAction(press('Escape', { target: 'rail' }), state({ selected: true }))).toEqual({ kind: 'clear-selection' });
    expect(keyAction(press('Escape'), state({ selected: true, projectsFiltered: true }))).toEqual({ kind: 'clear-selection' });
  });

  it('ignores keys in fields, menus and dialogs, and keys with a modifier', () => {
    for (const target of ['field', 'overlay'] as const) {
      expect(keyAction(press('j', { target }), state())).toBeNull();
      expect(keyAction(press('Escape', { target }), state({ selected: true }))).toBeNull();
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
