// @vitest-environment jsdom

import { createMemoryHistory, RouterProvider, type RouterHistory } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { graph, task } from '../../../test/graphs.ts';
import { Tag } from '../../model/task.ts';
import { makeRouter } from '../app.tsx';
import { Board } from '../board.ts';
import type { ListedView } from '../listed-view.ts';
import { PANE, PanelWidth } from '../panel-width.ts';
import { BoardSource, type LoadBoard } from '../snapshot-source.ts';
import { storedTheme } from '../theme.ts';
import themeScript from '../public/theme.js?raw';
import { tagStyle } from '../tag-colors.ts';
import { TASK_ROUTE } from '../task-nav.ts';
import { ROW_LISTS } from './RowList.tsx';

// a <- b <- c in acme/api, b also waited on by d in acme/web; z unrelated.
const PROJECTS = {
  api: {
    name: 'acme/api',
    tasks: {
      'aaaaa-a.md': task('doing', [], '', ['backend']),
      'bbbbb-b.md': task(
        'todo',
        ['Taaaaa', 'Tqqqqq'],
        '## Goal\nAfter Taaaaa, see web#Tddddd; `Tzzzzz` is code.\n\n<script>window.hacked = true</script>\n\n<b>raw</b> text\n',
      ),
      'ccccc-c.md': task('todo', ['Tbbbbb']),
      'zzzzz-z.md': task('todo'),
    },
  },
  web: { name: 'acme/web', tasks: { 'ddddd-d.md': task('todo', ['api#Tbbbbb']) } },
};
const board = new Board(graph(PROJECTS));

// The virtualizer lays out only what fits in its viewport; jsdom has no layout, so give it one.
beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(1200);
});
beforeEach(() => {
  // jsdom has no media queries, so the stub reports a wide screen.
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

// A scan whose root directory is itself a project, whose path is `.`.
const rootBoard = new Board(graph({ '.': { name: 'scratch', tasks: { 'aaaaa-a.md': task('todo') } } }));

const pane = () => document.querySelector<HTMLElement>('[data-part=pane]')!;

/** Renders the dashboard at the URL, after the URLs in `before`, and waits for the rows of a listed view or for the Task view. */
async function open(url: string, { on = board, before = [], load }: { on?: Board; before?: string[]; load?: LoadBoard } = {}) {
  const history = createMemoryHistory({ initialEntries: [...before, url], initialIndex: before.length });
  const router = makeRouter(new BoardSource(Promise.resolve(on), load), history);
  await router.load();
  render(<RouterProvider router={router} />);
  if (router.state.matches.some((m) => m.routeId === TASK_ROUTE)) await waitFor(() => expect(pane()).toBeTruthy());
  else await screen.findAllByRole('row');
  return { history, router };
}
const href = (history: RouterHistory) => `${history.location.pathname}${history.location.search}`;
const relationIds = (list: string) => [...pane().querySelectorAll(`[data-list=${list}] [data-part=dep-row] [data-part=task-id]`)].map((e) => e.textContent);

// Maps the ref id each row of the view shows (`Taaaaa`) to the row.
const rows = (view: ListedView) =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>(`[data-part=${ROW_LISTS[view].row}]`)].map((r) => [
      r.querySelector('[data-part=ref-id]')!.textContent!,
      r,
    ]),
  );

describe('Speed', () => {
  it('changes the selection without reading every scanned task', async () => {
    const hidden = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`p${String(i).padStart(4, '0')}-x.md`, task('todo', [], '', ['bulk'])]));
    const big = new Board(graph({ api: { name: 'acme/api', tasks: { 'aaaaa-a.md': task('todo'), 'bbbbb-b.md': task('todo', ['Taaaaa']) } }, vendor: { name: 'acme/vendor', tasks: hidden } }));
    const { history } = await open('/?sel=api%2Faaaaa&show=api', { on: big });
    const reads = countTaskReads(big);
    await act(async () => fireEvent.click(rows('list').Tbbbbb!));
    await waitFor(() => expect(history.location.search).toBe('?show=api&sel=api%2Fbbbbb'));
    expect(reads()).toBe(0);
  });
});

/** Counts, from now on, how many times anything reads an element of the board's lists of all tasks. */
function countTaskReads(on: Board): () => number {
  let reads = 0;
  const counted = <T extends object>(list: T[]) =>
    new Proxy(list, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
  Object.assign(on, { tasks: counted(on.tasks) });
  Object.assign(on.graph, { tasks: counted(on.graph.tasks) });
  return () => reads;
}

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

describe('Tag chips', () => {
  const chipIn = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-chip=tag]')!;

  it('toggles its tag in the filter from a row, and leaves the selection alone', async () => {
    const user = userEvent.setup();
    const { history } = await open('/?sel=api%2Fbbbbb');
    await user.click(chipIn(rows('list').Taaaaa!));
    await waitFor(() => expect(history.location.search).toBe('?tag=backend&sel=api%2Fbbbbb'));
    expect(chipIn(rows('list').Taaaaa!).getAttribute('aria-pressed')).toBe('true');
    await user.click(chipIn(rows('list').Taaaaa!));
    await waitFor(() => expect(history.location.search).toBe('?sel=api%2Fbbbbb'));
  });

  it('is reached with Right from its row, and toggles its tag with Enter', async () => {
    const user = userEvent.setup();
    const { history } = await open('/');
    const row = rows('list').Taaaaa!;
    await act(async () => row.focus());
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(chipIn(row));
    await user.keyboard('{Enter}');
    await waitFor(() => expect(history.location.search).toBe('?tag=backend'));
  });

  it('toggles its tag from the pane', async () => {
    const user = userEvent.setup();
    const { history } = await open('/?sel=api%2Faaaaa');
    await user.click(chipIn(pane()));
    await waitFor(() => expect(history.location.search).toBe('?tag=backend&sel=api%2Faaaaa'));
  });
});

describe('Task pane', () => {
  it('shows the selected task with its open deps and dependents', async () => {
    await open('/?sel=api%2Fbbbbb');
    expect(pane().dataset.variant).toBe('side');
    expect(relationIds('depends-on')).toEqual(['Taaaaa']);
    expect(relationIds('blocks')).toEqual(['Tccccc', 'web#Tddddd']);
    expect(pane().querySelector('[data-part=pane-path]')!.textContent).toBe('/root/api/.tasks/bbbbb-b.md');
  });

  it('links the refs in prose, not in code, and renders no raw HTML', async () => {
    await open('/?sel=api%2Fbbbbb');
    const body = pane().querySelector('[data-part=task-body]')!;
    expect([...body.querySelectorAll('[data-part=task-link]')].map((a) => a.textContent)).toEqual(['Taaaaa', 'web#Tddddd']);
    expect(body.querySelector('code')!.textContent).toBe('Tzzzzz');
    expect(body.querySelector('script, b')).toBeNull();
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('puts the body headings below the title, a second level-1 heading too', async () => {
    const headed = new Board(graph({ '.': { name: 'scratch', tasks: { 'aaaaa-a.md': task('todo', [], '# Again\n## Sub\n') } } }));
    const levels = () => [...pane().querySelectorAll('[data-part=task-body] :is(h1, h2, h3, h4, h5, h6)')].map((h) => h.tagName);
    await open('/?sel=.%2Faaaaa', { on: headed });
    expect(levels()).toEqual(['H3', 'H3']);
    cleanup();
    await open('/t/./aaaaa', { on: headed });
    expect(levels()).toEqual(['H2', 'H2']);
  });

  it('opens a linked task in the pane', async () => {
    const { history } = await open('/?sel=api%2Fbbbbb');
    await act(async () => fireEvent.click(screen.getByText('web#Tddddd')));
    await waitFor(() => expect(history.location.search).toBe('?sel=web%2Fddddd'));
  });

  it('lists the deps that name no open task on request', async () => {
    await open('/?sel=api%2Fbbbbb');
    await act(async () => fireEvent.click(screen.getByText('Show 1 unresolved ref')));
    expect(pane().querySelector('[data-resolution=missing]')!.textContent).toBe('Tqqqqqnot open: closed, or a typo');
  });

  it('maximizes into the Task view', async () => {
    const { history } = await open('/?sel=api%2Fbbbbb');
    await act(async () => fireEvent.click(screen.getByLabelText('Maximize to Task view')));
    await waitFor(() => expect(history.location.pathname).toBe('/t/api/bbbbb'));
    expect(pane().dataset.variant).toBe('page');
    expect(relationIds('steps')).toEqual([]);
  });

  it('takes its stored width, and double-click on its splitter gives back the default', async () => {
    PANE.stored.set(PanelWidth.parse(500));
    await open('/?sel=api%2Fbbbbb');
    const body = document.querySelector<HTMLElement>('[data-part=body]')!;
    expect(body.style.getPropertyValue('--pane-width-chosen')).toBe('500px');
    await act(async () => fireEvent.doubleClick(screen.getByRole('separator', { name: 'Resize selected task' })));
    expect(body.style.getPropertyValue('--pane-width-chosen')).toBe('');
    expect(PANE.stored.get()).toBeNull();
  });

  it('stores no width when Up or Down is pressed on its splitter', async () => {
    const user = userEvent.setup();
    await open('/?sel=api%2Fbbbbb');
    const splitter = screen.getByRole('separator', { name: 'Resize selected task' });
    // jsdom loads no stylesheet, so the splitter gets its tokens inline.
    splitter.style.setProperty(PANE.tokens.preset, '440px');
    splitter.style.setProperty(PANE.tokens.min, '320px');
    splitter.style.setProperty(PANE.tokens.max, '720px');
    await act(async () => splitter.focus());
    await user.keyboard('{ArrowUp}');
    expect(PANE.stored.get()).toBeNull();
  });

  it('has no splitter while no task is selected', async () => {
    await open('/');
    expect(screen.queryByRole('separator', { name: 'Resize selected task' })).toBeNull();
  });

  it('opens the Task view of a task in the root project', async () => {
    await open('/t/./aaaaa', { on: rootBoard });
    expect(pane().querySelector('[data-part=pane-title]')!.textContent).toBe('T');
  });
});

describe('Task view', () => {
  it("steps through the List's rows, replacing the history entry", async () => {
    const { history } = await open('/t/api/bbbbb', { before: ['/strata?sel=api%2Fbbbbb'] });
    expect(pane().querySelector('[data-part=pane-position]')!.textContent).toContain('3 of 5');
    await act(async () => fireEvent.keyDown(document.body, { key: ']' }));
    await waitFor(() => expect(href(history)).toBe('/t/api/ccccc'));
    await act(async () => history.back());
    await waitFor(() => expect(href(history)).toBe('/strata?sel=api%2Fbbbbb'));
  });

  describe('back button', () => {
    const backButton = () => pane().querySelector<HTMLElement>('[data-part=pane-bar] [data-part=pane-actions] button:last-child')!;
    const press = async (el: HTMLElement) => userEvent.setup().click(el);

    it('goes Back to the listed view that was maximized, also after a step', async () => {
      const { history } = await open('/strata?sel=api%2Fbbbbb');
      await press(screen.getByLabelText('Maximize to Task view'));
      await waitFor(() => expect(href(history)).toBe('/t/api/bbbbb'));
      await act(async () => fireEvent.keyDown(document.body, { key: ']' }));
      await waitFor(() => expect(href(history)).toBe('/t/api/ccccc'));
      expect(backButton().getAttribute('aria-label')).toBe('Back to the list');
      await press(backButton());
      await waitFor(() => expect(href(history)).toBe('/strata?sel=api%2Fbbbbb'));
    });

    it('goes Back to the task that opened this one', async () => {
      const { history } = await open('/?sel=api%2Fbbbbb');
      await press(screen.getByLabelText('Maximize to Task view'));
      await waitFor(() => expect(href(history)).toBe('/t/api/bbbbb'));
      await press(pane().querySelector<HTMLElement>('[data-list=depends-on] [data-part=task-link]')!);
      await waitFor(() => expect(href(history)).toBe('/t/api/aaaaa'));
      expect(backButton().getAttribute('aria-label')).toBe('Back');
      await press(backButton());
      await waitFor(() => expect(href(history)).toBe('/t/api/bbbbb'));
      expect(backButton().getAttribute('aria-label')).toBe('Back to the list');
      await press(backButton());
      await waitFor(() => expect(href(history)).toBe('/?sel=api%2Fbbbbb'));
    });

    it('leads a Task view opened from a link to the List, with the task selected', async () => {
      const { history } = await open('/t/api/bbbbb', { before: ['/strata'] });
      expect(backButton().getAttribute('aria-label')).toBe('Back to the list');
      await press(backButton());
      await waitFor(() => expect(href(history)).toBe('/?sel=api%2Fbbbbb'));
      // It replaced the Task view's entry.
      await act(async () => history.back());
      await waitFor(() => expect(href(history)).toBe('/strata'));
    });

    it('leads a Task view of a gone task to the List', async () => {
      const { history } = await open('/t/garbage');
      await press(backButton());
      await waitFor(() => expect(href(history)).toBe('/'));
    });
  });

  it('shows a URL that names no task as no longer open', async () => {
    await open('/t/garbage');
    expect(screen.getByText(/no longer open/)).toBeTruthy();
  });

  it('opens a ref typed in the search in the Task view, and clears the search', async () => {
    const { history } = await open('/t/api/bbbbb');
    const search = screen.getByRole('searchbox');
    await act(async () => fireEvent.change(search, { target: { value: 'web#Tddddd' } }));
    await waitFor(() => expect(history.location.search).not.toBe(''));
    await act(async () => fireEvent.keyDown(search, { key: 'Enter' }));
    await waitFor(() => expect(href(history)).toBe('/t/web/ddddd'));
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

describe('Rail tags', () => {
  const tagged = new Board(graph({ '.': { name: 'scratch', tasks: { 'aaaaa-a.md': task('todo', [], '', ['x']), 'bbbbb-b.md': task('todo', [], '', ['x', 'y']) } } }));
  const railTag = (tag: string) => [...document.querySelectorAll<HTMLElement>('[data-part=rail] [data-part=rail-button]')].find((b) => b.querySelector(`[data-tag=${tag}]`))!;

  it('filters by the clicked tag alone', async () => {
    const user = userEvent.setup();
    const { history } = await open('/?tag=x', { on: tagged });
    await user.click(railTag('y'));
    await waitFor(() => expect(history.location.search).toBe('?tag=y'));
    await user.click(railTag('y'));
    expect(history.location.search).toBe('?tag=y');
  });

  it('adds or removes the tag on a Ctrl or ⌘ click', async () => {
    const user = userEvent.setup();
    const { history } = await open('/?tag=y', { on: tagged });
    await user.keyboard('{Control>}');
    await user.click(railTag('x'));
    await user.keyboard('{/Control}');
    await waitFor(() => expect(history.location.search).toBe('?tag=y&tag=x'));
    await user.keyboard('{Meta>}');
    await user.click(railTag('y'));
    await user.keyboard('{/Meta}');
    await waitFor(() => expect(history.location.search).toBe('?tag=x'));
  });
});

describe('Strata', () => {
  it('indents each row by its stratum, in lanes', async () => {
    await open('/strata');
    const indent = Object.fromEntries(Object.entries(rows('strata')).map(([id, r]) => [id, r.style.getPropertyValue('--indent')]));
    expect(indent).toEqual({ Taaaaa: '0', Tzzzzz: '0', Tbbbbb: '1', Tccccc: '2', Tddddd: '2' });
    expect(document.querySelectorAll('[data-part=lane]')).toHaveLength(2);
  });

  describe('folded lanes', () => {
    const toggle = (name: string) =>
      [...document.querySelectorAll<HTMLElement>('[data-part=lane-toggle]')].find((b) => b.textContent!.startsWith(name))!;
    const lane = (name: string) => toggle(name).closest<HTMLElement>('[data-part=lane]')!;

    it('folds a lane to its heading on a click, keeping its counts, and unfolds it again', async () => {
      const user = userEvent.setup();
      const { history } = await open('/strata');
      await user.click(toggle('acme/web'));
      await waitFor(() => expect(history.location.search).toBe('?fold=web'));
      expect(toggle('acme/web').getAttribute('aria-expanded')).toBe('false');
      expect(lane('acme/web').dataset.collapsed).toBe('true');
      expect(lane('acme/web').querySelector('[data-part=group-counts]')!.textContent).toBe('1 open');
      expect(Object.keys(rows('strata')).sort()).toEqual(['Taaaaa', 'Tbbbbb', 'Tccccc', 'Tzzzzz']);
      await user.click(toggle('acme/web'));
      await waitFor(() => expect(history.location.search).toBe(''));
      expect(rows('strata').Tddddd).toBeTruthy();
    });

    it('toggles from the keyboard', async () => {
      const user = userEvent.setup();
      const { history } = await open('/strata?fold=web');
      act(() => toggle('acme/web').focus());
      await user.keyboard('{Enter}');
      await waitFor(() => expect(history.location.search).toBe(''));
      act(() => toggle('acme/api').focus());
      await user.keyboard(' ');
      await waitFor(() => expect(history.location.search).toBe('?fold=api'));
    });

    it('counts the related tasks of a folded lane as hidden', async () => {
      await open('/strata?fold=web&sel=api%2Fbbbbb');
      expect(document.querySelector('[data-part=legend-hidden]')!.textContent).toBe('+1 related hidden');
    });

    it('unfolds the lane of a task that the pane selects', async () => {
      const user = userEvent.setup();
      const { history } = await open('/strata?fold=web&sel=api%2Fbbbbb');
      await user.click(within(pane().querySelector<HTMLElement>('[data-list=blocks]')!).getByText(/Tddddd/));
      await waitFor(() => expect(history.location.search).toBe('?sel=web%2Fddddd'));
      expect(rows('strata').Tddddd!.dataset.emphasis).toBe('selected');
    });
  });
});

describe('Theme', () => {
  const segment = (name: string) => within(document.querySelector<HTMLElement>('[data-part=theme-switch]')!).getByRole('radio', { name });

  it('sets data-theme on the page and keeps the choice, and Auto clears both', async () => {
    const user = userEvent.setup();
    await open('/');
    expect(segment('Auto').getAttribute('aria-checked')).toBe('true');
    await user.click(segment('Dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(storedTheme.get()).toBe('dark');
    await user.click(segment('Auto'));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(storedTheme.get()).toBeNull();
  });

  it('applies the stored theme before the app loads', async () => {
    storedTheme.set('light');
    new Function(themeScript)();
    expect(document.documentElement.dataset.theme).toBe('light');
    await open('/');
    expect(segment('Light').getAttribute('aria-checked')).toBe('true');
  });
});

describe('Rescan', () => {
  // The same board with one more task in acme/api.
  const rescanned = new Board(graph({ ...PROJECTS, api: { ...PROJECTS.api, tasks: { ...PROJECTS.api.tasks, 'eeeee-e.md': task('todo') } } }));

  it('reloads the board on r and on the button, keeping the URL', async () => {
    const user = userEvent.setup();
    const load = vi.fn(() => Promise.resolve(rescanned));
    const { history } = await open('/strata?sel=api%2Fbbbbb', { load });
    expect(rows('strata').Teeeee).toBeUndefined();
    await user.keyboard('r');
    await waitFor(() => expect(rows('strata').Teeeee).toBeTruthy());
    expect(href(history)).toBe('/strata?sel=api%2Fbbbbb');
    expect(rows('strata').Tbbbbb!.dataset.emphasis).toBe('selected');
    await user.click(screen.getByRole('button', { name: 'Rescan' }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });

  it('keeps the last board and shows a toast when the server is unreachable', async () => {
    const user = userEvent.setup();
    await open('/strata', { load: () => Promise.reject(new Error('Failed to fetch')) });
    await user.keyboard('r');
    const toast = await screen.findByRole('alertdialog');
    expect(toast.textContent).toContain('Rescan failed');
    expect(toast.textContent).toContain('Failed to fetch');
    expect(toast.closest('[data-part=toast]')?.parentElement?.closest('[data-part=toast-region]')).toBeTruthy();
    expect(rows('strata').Taaaaa).toBeTruthy();
  });
});

describe('styling contract', () => {
  const partsOnPage = () => new Set([...document.querySelectorAll<HTMLElement>('[data-part]')].map((e) => e.dataset.part));
  const COMMON = ['app', 'header', 'view-switch', 'search', 'theme-switch', 'scanned', 'rescan', 'rail', 'resizer', 'rail-row', 'rail-button', 'eye', 'toolbar', 'legend', 'status-icon', 'related-label'];

  const PANE_PARTS = ['pane', 'pane-bar', 'pane-actions', 'pane-heading', 'pane-title', 'pane-chips', 'pane-path', 'dep-list', 'dep-heading', 'dep-rows', 'dep-row', 'task-body', 'task-link'];

  it('renders the main parts of the Task view', async () => {
    await open('/t/api/bbbbb');
    const found = partsOnPage();
    for (const part of [...PANE_PARTS, 'pane-main', 'pane-relations', 'pane-position']) expect(found, part).toContain(part);
  });

  it.each([
    ['/?sel=api%2Fbbbbb', ['list', 'group', 'group-header', 'task-row', 'task-id', 'task-title', 'chip', 'relations']],
    ['/strata?sel=api%2Fbbbbb', ['strata', 'strata-scale', 'lane', 'lane-header', 'strata-row', 'task-id', 'chip', 'relations']],
  ])('renders the main parts on %s', async (url, parts) => {
    await open(url);
    const found = partsOnPage();
    for (const part of [...COMMON, ...PANE_PARTS, ...parts]) expect(found, part).toContain(part);
    const panels = [...document.querySelectorAll<HTMLElement>('[data-part=resizer]')].map((e) => e.dataset.panel);
    expect(panels.sort()).toEqual(['pane', 'rail']);
  });

  it('marks each tag chip with its tag and its hue', async () => {
    await open('/');
    const chips = [...document.querySelectorAll<HTMLElement>('[data-chip=tag]')];
    expect(chips.length).toBeGreaterThan(1);
    const style = Object.entries(tagStyle(Tag.parse('backend')));
    for (const chip of chips) {
      expect(chip.dataset.tag).toBe('backend');
      for (const [property, value] of style) expect(chip.style.getPropertyValue(property)).toBe(String(value));
    }
  });
});
