// The rows' empty state: no project to show, or filters that match nothing (ui.md, "Empty and error states").

import { Button } from 'react-aria-components';

import { useSetSearch, useView } from '../use-view.ts';
import { withoutFilters } from '../view-search.ts';

export function NoMatch() {
  const { board, search } = useView();
  const setSearch = useSetSearch();
  if (board.projects.length === 0) {
    return (
      <div data-part="empty-state">
        <p>
          No project was found in or under <code>{board.graph.root}</code>. A project deeper than the search depth is
          not found. <code>--depth</code> or <code>CLAUDE_TASKS_DEPTH</code> sets the depth.
        </p>
        <p>To track tasks in a project, ask Claude to “set up tasks here”, or create <code>.tasks/</code> in it.</p>
      </div>
    );
  }
  return (
    <div data-part="empty-state">
      <p>No tasks match.</p>
      <Button data-part="button" onPress={() => setSearch(withoutFilters(search))}>
        Clear filters
      </Button>
    </div>
  );
}
