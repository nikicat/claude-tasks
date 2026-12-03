---
status: todo
tags: [dashboard]
---
# Dashboard: collapsible projects in Strata

## Goal
In Strata with lanes by project (and in List grouped by project, if it
helps there too), each project's lane can be collapsed to its heading and
expanded again, so a few projects can be compared without hiding the
others. Done means a click or Enter/Space on the lane heading toggles it,
the heading keeps its counts while collapsed, and the state survives a
reload.

## Decisions
- Collapsing only shortens what is drawn. Derived values, the legend's
  related counts and `n`/`N` still cover every task (rule R1); a related
  task in a collapsed lane is counted like a hidden one, or its lane shows
  that it holds related tasks.
- Collapsed lanes are view state, so they go in the URL (fr-dp.md, DP4),
  for example `fold=<project path>` repeated, like `hide=`.
- Strata's lanes by umbrella or none, and List's *None* grouping, were
  dropped (design rev 19); project lanes are the only Strata layout, so
  collapsing them is how Strata is narrowed.

## Open
- Whether a selection inside a collapsed lane expands it.

## Next
Decide the open question, then make the lane heading a toggle with
`aria-expanded` and a `data-collapsed` state hook.
