---
status: todo
tags: [dashboard, perf]
---
# Dashboard: speed depends on the shown tasks, not the scan's size

## Goal
How fast the UI reacts must depend on how many tasks are shown, not on how
many the scan holds. Today switching the selected task is visibly slower
when /workspaces is scanned (23 projects, ~550 tasks) with only
claude-tasks shown than when claude-tasks is scanned alone. Done means the
two cases feel the same, and a test or measurement pins the per-selection
work to the shown tasks.

## Next
Profile a selection change in both cases (React Profiler and a performance
trace) and find what walks every task of the scan. Candidates to check: the
derivations that `useView` and `useTaskNavState` redo when `sel` changes the
search, the emphasis computed over all tasks, and components outside the
shown rows (the rail's counts, the legend) that re-render on each selection.
