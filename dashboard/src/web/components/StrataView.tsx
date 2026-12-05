// The Strata view: one line per task, drawn as in the List and indented by
// stratum, in lanes (ui.md, "Strata").

import { useMemo } from 'react';

import type { ResolvedTask } from '../../model/task-graph.ts';
import { viewSections } from '../listed-view.ts';
import { useView } from '../use-view.ts';
import { Legend } from './Legend.tsx';
import { RowList } from './RowList.tsx';
import { Toolbar } from './Toolbar.tsx';

export function StrataView() {
  const { board, shown, search } = useView();
  const lanes = useMemo(() => viewSections('strata', board, shown, search.group), [board, shown, search.group]);
  return (
    <>
      <Toolbar />
      <Legend />
      <StrataScale shown={shown} />
      <div data-part="strata-frame">
        <RowList view="strata" sections={lanes} />
      </div>
    </>
  );
}

function StrataScale({ shown }: { shown: ResolvedTask[] }) {
  const deepest = Math.max(0, ...shown.map((t) => (t.stratum.kind === 'placed' ? t.stratum.level : 0)));
  return (
    <div data-part="strata-scale" aria-hidden="true">
      {Array.from({ length: deepest + 1 }, (_, i) => (
        <span key={i} data-part="strata-tick">
          {i}
        </span>
      ))}
      <span data-part="strata-axis">stratum →</span>
    </div>
  );
}
