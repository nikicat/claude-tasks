// Above the rows while a task is selected: what the tints mean, how many related
// tasks the filters hide, and a way to clear the selection (ui.md, "Selection
// and highlighting", steps 2 and 4).

import { useMemo } from 'react';
import { Button } from 'react-aria-components';

import type { RelationDirection } from '../../model/derive.ts';
import { taskKey } from '../../model/task-graph.ts';
import type { LevelCounts } from '../emphasis.ts';
import { useSetSearch, useView } from '../use-view.ts';
import { TaskId } from './TaskBits.tsx';

export function Legend() {
  const { search, shown, highlight } = useView();
  const setSearch = useSetSearch();
  const shownKeys = useMemo(() => new Set(shown.map(taskKey)), [shown]);
  if (!search.sel) return null;
  const clear = (
    <Button data-part="button" onPress={() => setSearch({ sel: undefined })}>
      Clear selection
    </Button>
  );
  const selected = highlight.selected;
  if (!selected) {
    return (
      <div data-part="legend" role="status">
        <span>This task is no longer open (closed, renamed, or its file was removed).</span>
        {clear}
      </div>
    );
  }
  const counts = highlight.count(shownKeys);
  return (
    <div data-part="legend" role="status">
      <span data-part="legend-key" data-emphasis="selected">
        selected: <TaskId task={selected} from={null} />
      </span>
      <RelatedKey direction="up" counts={counts.up} />
      <RelatedKey direction="down" counts={counts.down} />
      {counts.hidden > 0 && <span data-part="legend-hidden">+{counts.hidden} related hidden</span>}
      <span data-part="legend-hint">
        <kbd>n</kbd> next related
      </span>
      {clear}
    </div>
  );
}

const SIDE_LABELS: Record<RelationDirection, string> = { up: 'Depends on', down: 'Blocks' };

function RelatedKey({ direction, counts }: { direction: RelationDirection; counts: LevelCounts }) {
  return (
    <span data-part="legend-key" data-direction={direction}>
      <span data-part="legend-swatch" data-emphasis="direct" data-direction={direction} />
      <span data-part="legend-swatch" data-emphasis="indirect" data-direction={direction} />
      {SIDE_LABELS[direction]} · {counts.direct} direct{counts.indirect > 0 && `, ${counts.indirect} further`}
    </span>
  );
}
