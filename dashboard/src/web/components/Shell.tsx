// The frame that every view shares (ui.md, "Layout").

import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogTrigger,
  Input,
  Label,
  Modal,
  SearchField,
  Text,
  UNSTABLE_Toast as Toast,
  UNSTABLE_ToastContent as ToastContent,
  UNSTABLE_ToastRegion as ToastRegion,
  type UNSTABLE_ToastQueue as ToastQueue,
} from 'react-aria-components';

import { isShown, NO_SEARCH, SearchText } from '../../model/filter.ts';
import { HINTED_KEYS, useHotkeys } from '../hotkeys.ts';
import { rememberView, ViewHref } from '../last-view.ts';
import { VIEW_PATHS } from '../listed-view.ts';
import { PANE, RAIL } from '../panel-width.ts';
import { useRescan, type Rescan } from '../rescan.ts';
import { RowNav, RowNavContext } from '../row-nav.ts';
import { useSetFilter, useSetVisibility, useView, useViewState, ViewContext } from '../use-view.ts';
import { counted, plural } from '../text.ts';
import { filterParams, withDefaults } from '../view-search.ts';
import { TaskNavContext, useTaskNav, useTaskNavState } from '../task-nav.ts';
import { Rail } from './Rail.tsx';
import { Resizer, usePanelSize } from './Resizer.tsx';
import { SidePane } from './TaskPane.tsx';
import { ThemeSwitch } from './ThemeSwitch.tsx';

export function Shell() {
  return (
    <ViewContext.Provider value={useViewState()}>
      <Frame />
    </ViewContext.Provider>
  );
}

function Frame() {
  const { board } = useView();
  const [nav] = useState(() => new RowNav());
  const search = useRef<HTMLInputElement>(null);
  const railSize = usePanelSize(RAIL);
  const paneSize = usePanelSize(PANE);
  const taskNav = useTaskNavState();
  const rescan = useRescan();
  useHotkeys(nav, taskNav, search, rescan.run);

  const href = useRouterState({ select: (s) => ViewHref.parse(s.location.href) });
  useEffect(() => rememberView(board.graph.root, href), [board, href]);

  return (
    <RowNavContext.Provider value={nav}>
      <TaskNavContext.Provider value={taskNav}>
      <div data-part="app">
        <Header searchRef={search} rescan={rescan} />
        <div data-part="body" style={{ ...railSize.style, ...paneSize.style }}>
          <aside data-part="rail-frame">
            <Rail />
          </aside>
          <Resizer size={railSize} />
          <main data-part="main">
            <Outlet />
          </main>
          <SidePane size={paneSize} />
        </div>
        <RescanFailures queue={rescan.failures} />
      </div>
      </TaskNavContext.Provider>
    </RowNavContext.Provider>
  );
}

function Header({ searchRef, rescan }: { searchRef: React.RefObject<HTMLInputElement | null>; rescan: Rescan }) {
  const { board, filter, visibility, missing } = useView();
  const taskNav = useTaskNav();
  const setFilter = useSetFilter();
  const setVisibility = useSetVisibility();
  const shownProjects = board.projects.filter((p) => isShown(visibility, p.path)).length;

  // Enter opens the task of a typed ref and clears the search (fr-dp.md, FR4.4).
  const jump = (text: string) => {
    const task = board.findRef(text);
    if (task) taskNav.open(task, filterParams({ ...filter, text: NO_SEARCH }));
  };

  return (
    <header data-part="header">
      <span data-part="logo">
        <svg viewBox="0 0 18 18" aria-hidden="true">
          <rect x="1" y="1" width="7" height="7" rx="1.5" data-fill="" />
          <rect x="10" y="1" width="7" height="7" rx="1.5" />
          <rect x="1" y="10" width="7" height="7" rx="1.5" />
          <rect x="10" y="10" width="7" height="7" rx="1.5" data-fill="" data-tone="blocked" />
        </svg>
        tasks
      </span>
      <DialogTrigger>
        <Button data-part="rail-menu-button">Projects</Button>
        <Modal data-part="rail-modal" isDismissable>
          <Dialog aria-label="Projects and filters">
            <Rail />
          </Dialog>
        </Modal>
      </DialogTrigger>
      <nav data-part="view-switch" aria-label="View">
        <Link to={VIEW_PATHS.list} search={withDefaults} data-part="segment" activeOptions={{ exact: true, includeSearch: false }}>
          List
        </Link>
        <Link to={VIEW_PATHS.strata} search={withDefaults} data-part="segment" activeOptions={{ includeSearch: false }}>
          Strata
        </Link>
      </nav>
      <SearchField
        data-part="search"
        value={filter.text}
        onChange={(text) => setFilter({ ...filter, text: SearchText.parse(text) }, { replace: true })}
        onSubmit={jump}
      >
        <Label data-part="visually-hidden">Search tasks, or jump to a ref</Label>
        <Input ref={searchRef} placeholder="Search, or jump to T7kq2x / api#Tm3xaj" />
        <kbd data-part="key-hint">{HINTED_KEYS.search}</kbd>
      </SearchField>
      <div data-part="header-end">
        {visibility.kind !== 'all' && (
          <span data-part="visibility-note">
            {shownProjects} of {board.projects.length} projects ·{' '}
            <Button data-part="link-button" onPress={() => setVisibility({ kind: 'all' })}>
              Reset
            </Button>
          </span>
        )}
        {missing.length > 0 && (
          <span data-part="chip" data-chip="missing-projects">
            {counted(missing.length, 'project')} in this view no longer {plural(missing.length, 'exists', 'exist')} ·{' '}
            <Button data-part="link-button" onPress={() => setVisibility(visibility)}>
              Remove
            </Button>
          </span>
        )}
        <ThemeSwitch />
        <span data-part="scanned" title={board.graph.root}>
          Scanned {board.graph.scannedAt.toLocaleString(undefined, { hour: '2-digit', minute: '2-digit' })}
        </span>
        <Button data-part="rescan" aria-label="Rescan" isPending={rescan.scanning} onPress={rescan.run}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M13 8 A5 5 0 1 1 11.5 4.5 M13 2 V5 H10" />
          </svg>
          <kbd data-part="key-hint">{HINTED_KEYS.rescan}</kbd>
        </Button>
      </div>
    </header>
  );
}

function RescanFailures({ queue }: { queue: ToastQueue<string> }) {
  return (
    <ToastRegion queue={queue} data-part="toast-region">
      {({ toast }) => (
        <Toast toast={toast} data-part="toast">
          <ToastContent>
            <Text slot="title" data-part="toast-title">
              Rescan failed
            </Text>
            <Text slot="description" data-part="toast-detail">
              {toast.content}
            </Text>
          </ToastContent>
          <Button slot="close" data-part="button" aria-label="Dismiss">
            ✕
          </Button>
        </Toast>
      )}
    </ToastRegion>
  );
}
