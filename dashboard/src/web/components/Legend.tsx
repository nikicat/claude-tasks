// Above the rows while a task is selected: what the tints mean, how many related
// tasks the filters hide or a folded lane holds, and a way to clear the selection
// (ui.md, "Selection and highlighting", steps 2 and 4; "Strata").

import { useMemo } from 'react';

import type { RelationDirection } from '../../model/derive.ts';
import { taskKey, type ResolvedTask } from '../../model/task-graph.ts';
import { RELATION_LABEL, type LevelCounts } from '../emphasis.ts';
import { useView } from '../use-view.ts';
import { ClearSelectionButton, TaskId } from './TaskBits.tsx';

// `drawn` holds the tasks of the rows that the view draws, which leaves out those of folded lanes.
export function Legend({ drawn }: { drawn: ResolvedTask[] }) {
  const { highlight } = useView();
  const drawnKeys = useMemo(() => new Set(drawn.map(taskKey)), [drawn]);
  const selected = highlight.selected;
  // A selection that is gone is reported in the pane (ui.md, "Empty and error states").
  if (!selected) return null;
  const counts = highlight.count(drawnKeys);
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
      <ClearSelectionButton />
    </div>
  );
}

function RelatedKey({ direction, counts }: { direction: RelationDirection; counts: LevelCounts }) {
  return (
    <span data-part="legend-key" data-direction={direction}>
      <span data-part="legend-swatch" data-emphasis="direct" data-direction={direction} />
      <span data-part="legend-swatch" data-emphasis="indirect" data-direction={direction} />
      {RELATION_LABEL[direction]} · {counts.direct} direct{counts.indirect > 0 && `, ${counts.indirect} further`}
    </span>
  );
}
