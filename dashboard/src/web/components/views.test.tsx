// @vitest-environment jsdom

import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { graph, task } from '../../../test/graphs.ts';
import { makeRouter } from '../app.tsx';
import { Board } from '../board.ts';
import { BoardSource } from '../snapshot-source.ts';
import { ROW_LISTS } from './RowList.tsx';

// a <- b <- c in acme/api, b also waited on by d in acme/web; z unrelated.
const board = new Board(
  graph({
    api: {
      name: 'acme/api',
      tasks: {
        'aaaaa-a.md': task('doing', [], '', ['backend']),
        'bbbbb-b.md': task('todo', ['Taaaaa']),
        'ccccc-c.md': task('todo', ['Tbbbbb']),
        'zzzzz-z.md': task('todo'),
      },
    },
    web: { name: 'acme/web', tasks: { 'ddddd-d.md': task('todo', ['api#Tbbbbb']) } },
  }),
);

// The virtualizer lays out only what fits in its viewport; jsdom has no layout, so give it one.
beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(1200);
});
afterEach(cleanup);

async function open(url: string) {
  const history = createMemoryHistory({ initialEntries: [url] });
  const router = makeRouter(new BoardSource(Promise.resolve(board)), history);
  render(<RouterProvider router={router} />);
  await screen.findAllByRole('row');
  return { history, router };
}

// Maps the ref id each row of the view shows (`Taaaaa`) to the row.
const rows = (view: keyof typeof ROW_LISTS) =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>(`[data-part=${ROW_LISTS[view].row}]`)].map((r) => [
      r.querySelector('[data-part=ref-id]')!.textContent!,
      r,
    ]),
  );

describe('List', () => {
  it('groups rows by project and marks how each stands to the selected task, with a label', async () => {
    await open('/?sel=api%2Fbbbbb');
    expect([...document.querySelectorAll('[data-part=group-header] [data-part=project-name]')].map((h) => h.textContent)).toEqual([
      'acme/api',
      'acme/web',
    ]);
    const byId = rows('list');
    expect(Object.fromEntries(Object.entries(byId).map(([id, r]) => [id, r.dataset.emphasis]))).toEqual({
      Taaaaa: 'direct',
      Tzzzzz: 'none',
      Tbbbbb: 'selected',
      Tccccc: 'direct',
      Tddddd: 'direct',
    });
    expect(byId.Taaaaa!.textContent).toContain('needed by selected');
    expect(byId.Tddddd!.textContent).toContain('waits on selected');
    expect(byId.Tbbbbb!.getAttribute('aria-selected')).toBe('true');
    expect([byId.Taaaaa!.dataset.direction, byId.Tccccc!.dataset.direction, byId.Tzzzzz!.dataset.direction]).toEqual(['up', 'down', undefined]);
  });

  it('selects a clicked row through the URL, so Back returns to the previous selection', async () => {
    const { history } = await open('/?sel=api%2Fbbbbb');
    await act(async () => fireEvent.click(rows('list').Tzzzzz!));
    await waitFor(() => expect(history.location.search).toBe('?sel=api%2Fzzzzz'));
    expect(rows('list').Tbbbbb!.dataset.emphasis).toBe('none');
    await act(async () => history.back());
    await waitFor(() => expect(rows('list').Tbbbbb!.dataset.emphasis).toBe('selected'));
  });

  it('counts related tasks that the filters hide', async () => {
    await open('/?sel=api%2Fbbbbb&hide=web');
    expect(screen.getByText('+1 related hidden')).toBeTruthy();
  });

  it('shows a task that is gone as no longer open', async () => {
    await open('/?sel=api%2Fqqqqq');
    expect(screen.getByText(/no longer open/)).toBeTruthy();
  });

  it('says when no task matches, and clears the filters', async () => {
    const { history } = await open('/?q=nothing-matches');
    await act(async () => fireEvent.click(screen.getByText('Clear filters')));
    await waitFor(() => expect(history.location.search).toBe(''));
  });
});

describe('Rail', () => {
  it('takes Esc to show all projects again, and keeps the selection', async () => {
    const { history } = await open('/?sel=api%2Fbbbbb&hide=web');
    const button = document.querySelector<HTMLElement>('[data-part=rail] [data-part=rail-button]')!;
    button.focus();
    await act(async () => fireEvent.keyDown(button, { key: 'Escape' }));
    await waitFor(() => expect(history.location.search).toBe('?sel=api%2Fbbbbb'));
  });
});

describe('Strata', () => {
  it('indents each row by its stratum, in lanes', async () => {
    await open('/strata');
    const indent = Object.fromEntries(Object.entries(rows('strata')).map(([id, r]) => [id, r.style.getPropertyValue('--indent')]));
    expect(indent).toEqual({ Taaaaa: '0', Tzzzzz: '0', Tbbbbb: '1', Tccccc: '2', Tddddd: '2' });
    expect(document.querySelectorAll('[data-part=lane]')).toHaveLength(2);
  });
});

describe('styling contract', () => {
  const partsOnPage = () => new Set([...document.querySelectorAll<HTMLElement>('[data-part]')].map((e) => e.dataset.part));
  const COMMON = ['app', 'header', 'view-switch', 'search', 'rail', 'rail-row', 'rail-button', 'eye', 'toolbar', 'legend', 'status-icon', 'related-label'];

  it.each([
    ['/?sel=api%2Fbbbbb', ['list', 'group', 'group-header', 'task-row', 'task-id', 'task-title', 'chip', 'relations']],
    ['/strata?sel=api%2Fbbbbb', ['strata', 'strata-scale', 'lane', 'lane-header', 'strata-row', 'task-id', 'chip', 'relations']],
  ])('renders every documented part on %s', async (url, parts) => {
    await open(url);
    const found = partsOnPage();
    for (const part of [...COMMON, ...parts]) expect(found, part).toContain(part);
  });
});
