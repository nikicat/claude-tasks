// The List view, with the shown tasks grouped by project or by umbrella, in
// planning rank (ui.md, "List").

import { useMemo } from 'react';

import { drawnTasks, viewSections } from '../listed-view.ts';
import { useView } from '../use-view.ts';
import { Legend } from './Legend.tsx';
import { RowList } from './RowList.tsx';
import { GroupingSwitch, Toolbar } from './Toolbar.tsx';

export function ListView() {
  const { board, shown, search } = useView();
  const { group, fold } = search;
  const sections = useMemo(() => viewSections('list', board, shown, { group, fold }), [board, shown, group, fold]);
  const drawn = useMemo(() => drawnTasks(sections), [sections]);
  return (
    <>
      <Toolbar>
        <GroupingSwitch />
      </Toolbar>
      <Legend drawn={drawn} />
      <RowList view="list" sections={sections} />
    </>
  );
}
