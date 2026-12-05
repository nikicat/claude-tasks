---
status: todo
tags: [dashboard, cleanup]
---
# Dashboard: plain-English docs on Board and refs

## Goal
Found by the unsmell run of 2026-12-04 (finding b3-17). Three doc comments,
on lines that the task pane change did not touch, fail the plain-English and
"one fact, one place" checks. Done means each reads as plain sentences and
states its fact once:

- `dashboard/src/web/board.ts`, `projectLabel`: a colon joins a second idea.
  Proposed: "Returns the project's key. When another project has the same key,
  the label adds the project's path."
- `dashboard/src/web/board.ts`, `refParts`: its second sentence repeats what
  `crossProjectRef` in `model/refs.ts` owns. Drop it.
- `dashboard/src/model/refs.ts`, `refText`: an appositive (", the form RefText
  reads"). Proposed: "Returns the ref as a task file writes it. RefText reads
  this form back."
