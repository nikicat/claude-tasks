// The rows of the List and Strata views: one virtualized, keyboard-navigable
// grid of sections whose selected row is the URL's `sel` (pv.md, "UI components",
// U4).

import { useContext, useLayoutEffect, useMemo } from 'react';
import {
  Button,
  Collection,
  GridList,
  GridListHeader,
  GridListItem,
  GridListSection,
  ListLayout,
  ListStateContext,
  Virtualizer,
  type Selection as AriaSelection,
} from 'react-aria-components';

import { toggled } from '../../model/filter.ts';
import type { ProjectPath } from '../../model/paths.ts';
import { isUmbrella, LocatorKey } from '../../model/task-graph.ts';
import { drawnRows, indentSteps, type Section } from '../arrange.ts';
import { selectedKeys } from '../aria.ts';
import { emphasisDirection } from '../emphasis.ts';
import type { ListedView } from '../listed-view.ts';
import { RowNavContext } from '../row-nav.ts';
import { useSetSearch, useView } from '../use-view.ts';
import { selectionOf } from '../view-search.ts';
import { NoMatch } from './NoMatch.tsx';
import { SectionHeading } from './SectionHeading.tsx';
import { TaskRowContent } from './TaskRowContent.tsx';

// The part names belong to the styling contract (ui.md, "Customizing the look").
export const ROW_LISTS = {
  list: { label: 'Tasks', section: 'group', header: 'group-header', row: 'task-row', rowHeight: 36 },
  strata: { label: 'Tasks by stratum', section: 'lane', header: 'lane-header', row: 'strata-row', rowHeight: 30 },
} as const satisfies Record<ListedView, object>;

export function RowList({ view, sections }: { view: ListedView; sections: Section[] }) {
  const { board, highlight } = useView();
  const setSearch = useSetSearch();
  const nav = useContext(RowNavContext);
  const parts = ROW_LISTS[view];
  const { selectedKey } = highlight;
  const order = useMemo(() => sections.flatMap((s) => drawnRows(s).map((r) => r.key)), [sections]);

  useLayoutEffect(() => {
    nav.setRows(order, new Set(order.filter((k) => highlight.isRelated(k))));
  }, [nav, order, highlight]);

  const onSelectionChange = (keys: AriaSelection) => {
    const parsed = LocatorKey.safeParse(selectedKeys(keys)[0]);
    const task = parsed.success ? board.task(parsed.data) : undefined;
    setSearch({ sel: task ? selectionOf(task) : undefined });
  };

  return (
    <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowHeight: parts.rowHeight, estimatedHeadingHeight: 40 }}>
      <GridList
        aria-label={parts.label}
        data-part={view}
        items={sections}
        dependencies={[highlight, board]}
        selectionMode="single"
        // Enter and a click always select; Esc clears the selection through the page's keys (hotkeys.ts).
        disallowEmptySelection
        // Letters move between rows (ui.md, "Keyboard"), so they are not used to type ahead.
        disallowTypeAhead
        selectedKeys={selectedKey && order.includes(selectedKey) ? [selectedKey] : []}
        onSelectionChange={onSelectionChange}
        renderEmptyState={() => <NoMatch />}
      >
        {(section) => (
          <GridListSection id={section.key} data-part={parts.section} data-group={section.head.kind} data-collapsed={section.fold === 'folded' || undefined}>
            <GridListHeader data-part={parts.header}>
              <StateBridge />
              {section.fold === 'fixed' || section.head.kind !== 'project' ? (
                <SectionHeading section={section} />
              ) : (
                <FoldToggle project={section.head.project} folded={section.fold === 'folded'}>
                  <SectionHeading section={section} />
                </FoldToggle>
              )}
            </GridListHeader>
            <Collection items={drawnRows(section)} dependencies={[highlight]}>
              {(row) => {
                const emphasis = highlight.of(row.key);
                return (
                  <GridListItem
                    id={row.key}
                    textValue={`${board.from(row.context).label(row.task)} ${row.task.task.title}`}
                    data-part={parts.row}
                    data-status={row.task.planning}
                    data-emphasis={emphasis.level}
                    data-direction={emphasisDirection(emphasis)}
                    data-umbrella={isUmbrella(row.task) || undefined}
                    style={{ '--indent': indentSteps(row) } as React.CSSProperties}
                  >
                    <TaskRowContent row={row} emphasis={emphasis} />
                  </GridListItem>
                );
              }}
            </Collection>
          </GridListSection>
        )}
      </GridList>
    </Virtualizer>
  );
}

// The heading of a project's Strata lane, which folds the lane to the heading
// and unfolds it again (ui.md, "Strata").
function FoldToggle({ project, folded, children }: { project: ProjectPath; folded: boolean; children: React.ReactNode }) {
  const { search } = useView();
  const setSearch = useSetSearch();
  return (
    <Button
      data-part="lane-toggle"
      aria-expanded={!folded}
      onPress={() => setSearch({ fold: toggled(search.fold, project) })}
      // The grid moves the focus of anything inside it to a row, which would take the heading's keys.
      onFocus={(e) => e.stopPropagation()}
    >
      {children}
    </Button>
  );
}

// Hands the grid's state to the page-wide keyboard moves (row-nav.ts). It sits
// in the section headings because a row hides the state from its content; every
// rendered heading hands over the same state.
function StateBridge() {
  const nav = useContext(RowNavContext);
  const state = useContext(ListStateContext);
  useLayoutEffect(() => nav.attach(state), [nav, state]);
  return null;
}
