// The List view, with the shown tasks grouped by project or by umbrella, in
// planning rank (ui.md, "List").

import { useMemo } from 'react';

import { viewSections } from '../listed-view.ts';
import { useView } from '../use-view.ts';
import { Legend } from './Legend.tsx';
import { RowList } from './RowList.tsx';
import { GroupingSwitch, Toolbar } from './Toolbar.tsx';

export function ListView() {
  const { board, shown, search } = useView();
  const sections = useMemo(() => viewSections('list', board, shown, search.group), [board, shown, search.group]);
  return (
    <>
      <Toolbar>
        <GroupingSwitch />
      </Toolbar>
      <Legend />
      <RowList view="list" sections={sections} />
    </>
  );
}
