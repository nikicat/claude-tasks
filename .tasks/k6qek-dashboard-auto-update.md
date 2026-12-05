---
status: todo
tags: [dashboard]
deps: [Tp5x8v]
---
# Dashboard: auto-update when task files change

part of Txxr87

## Goal
The open dashboard follows the task files without a reload or a Rescan.
When a task file is added, removed or edited under the scan root, the board
updates by itself: a new task appears, a closed (deleted) one disappears, and
an edited one shows its new title, status, deps and body. The view, filters,
selection and scroll stay as they are, as they do after a Rescan. A selected
task that disappears shows the existing "no longer open" state.

Done means the design records the change and the tests cover an add, a remove
and an edit.

## Decisions
- This reverses a recorded decision. The design chose "Scan on page load, plus
  a Rescan button" over "Live updates (file watcher + server-sent events)"
  (`docs/design/dashboard/fr-dp.md`, the decisions table; README.md, C8 "No
  live updates", review rev 5; ui.md "Layout", "There are no live updates").
  Those places get updated first, with the reason for the change. They also
  state the decision more than once today (README.md's C8 and its decisions
  row, fr-dp.md's decisions table, ui.md "Layout"): leave it in one place and
  have the others cite it (from Tx2h53, the unsmell run of 2026-12-03).

## Next
Choose the mechanism and record it in pv.md:
- the browser polls the snapshot on an interval while the tab is visible,
  reusing Rescan and the Scanner's mtime cache (a scan of /workspaces takes
  300-330 ms, nearly all of it the recursive search, data.md); or
- the server watches the project directories and pushes changes over
  server-sent events.
Polling needs no new server parts. Watching reacts faster and costs no scans
while nothing changes, but needs a watcher for every `.tasks/` at any depth,
and for new projects too. It builds on Rescan (Tp5x8v), which keeps the URL
state and scroll.
