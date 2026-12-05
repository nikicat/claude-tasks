---
status: todo
tags: [dashboard]
---
# Dashboard: Strata keeps a dependency chain together

part of Txxr87

## Goal
Within a Strata lane, a dependent goes as high as it can while still being
below all of its dependencies, so a chain reads top to bottom without other
tasks in between. Today rows go by stratum, then rank (ui.md, "Strata";
`strataLanes` in `dashboard/src/web/arrange.ts`), which splits chains up.

This repo's lane today:

```
Tv5t86
Tk6qek
  Tnjbk9
  Txxr87
    Txw5yy
```

The wanted order (Txxr87 waits on both Tv5t86 and Tk6qek, so it comes after
Tk6qek):

```
Tv5t86
  Tnjbk9
    Txw5yy
Tk6qek
  Txxr87
```

Done means the lane order follows this rule, ui.md "Strata" says so, and a
test in `arrange.test.ts` covers a chain, a task with two dependencies in
different chains, and the Cycle lane staying last.

## Decisions
- The indent stays the stratum; only the row order changes.
- Ties between tasks that could go in the same place go by rank, as now.
