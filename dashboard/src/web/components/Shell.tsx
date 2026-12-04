// The frame every view shares: header, rail and main area (ui.md, "Layout").

import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, DialogTrigger, Input, Label, Modal, SearchField } from 'react-aria-components';

import { isShown, NO_SEARCH, SearchText } from '../../model/filter.ts';
import { useHotkeys } from '../hotkeys.ts';
import { rememberView, ViewHref } from '../last-view.ts';
import { railStyle } from '../rail-width.ts';
import { RowNav, RowNavContext } from '../row-nav.ts';
import { useSetFilter, useSetSearch, useSetVisibility, useView } from '../use-view.ts';
import { counted, plural } from '../text.ts';
import { filterParams, selectionOf, withDefaults } from '../view-search.ts';
import { Rail } from './Rail.tsx';
import { RailResizer, useRailSize } from './RailResizer.tsx';

export function Shell() {
  const { board } = useView();
  const [nav] = useState(() => new RowNav());
  const search = useRef<HTMLInputElement>(null);
  const railSize = useRailSize();
  useHotkeys(nav, search);

  const href = useRouterState({ select: (s) => ViewHref.parse(s.location.href) });
  useEffect(() => rememberView(board.graph.root, href), [board, href]);

  return (
    <RowNavContext.Provider value={nav}>
      <div data-part="app">
        <Header searchRef={search} />
        <div data-part="body" style={railStyle(railSize.width)}>
          <aside data-part="rail-frame">
            <Rail />
          </aside>
          <RailResizer size={railSize} />
          <main data-part="main">
            <Outlet />
          </main>
        </div>
      </div>
    </RowNavContext.Provider>
  );
}

function Header({ searchRef }: { searchRef: React.RefObject<HTMLInputElement | null> }) {
  const { board, filter, visibility, missing } = useView();
  const setSearch = useSetSearch();
  const setFilter = useSetFilter();
  const setVisibility = useSetVisibility();
  const shownProjects = board.projects.filter((p) => isShown(visibility, p.path)).length;

  // Enter jumps to a typed ref: the task is selected and the search cleared (fr-dp.md, FR4.4).
  const jump = (text: string) => {
    const task = board.findRef(text);
    if (task) setSearch({ sel: selectionOf(task), ...filterParams({ ...filter, text: NO_SEARCH }) });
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
        <Link to="/" search={withDefaults} data-part="segment" activeOptions={{ exact: true, includeSearch: false }}>
          List
        </Link>
        <Link to="/strata" search={withDefaults} data-part="segment" activeOptions={{ includeSearch: false }}>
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
        <kbd data-part="key-hint">/</kbd>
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
        <span data-part="scanned" title={board.graph.root}>
          Scanned {board.graph.scannedAt.toLocaleString(undefined, { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </header>
  );
}
