---
status: todo
tags: [dashboard]
---
# Dashboard: task pane and Task view

part of Txxr87

## Goal
Milestone 4. `TaskPane` (side and page variants): header, safe Markdown
(react-markdown + remark-gfm, raw HTML off, task-ref linking plugin),
Depends on / Blocks lists, umbrella's other steps in the Task view,
unresolved-refs toggle, copy ref, open in editor (adds `editorUrl` to the snapshot, data.md; not in the
scanner yet), maximize/restore,
`[`/`]` stepping, narrow-screen dialog. Matches mockup artboard 2.

## State
Ready to start. What it builds on (Tvy7p1): `sel=<project path>/<id>` in the
URL (`web/view-search.ts`), `Board.selected()` and `refLabel()`
(`web/board.ts`), `Highlight` with the related tasks (`web/emphasis.ts`), and
`Shell.tsx`, whose body grid gets the pane as a third column. The Legend
says "no longer open" for a gone selection today; that message moves to the
pane (ui.md, "Empty and error states"). The `/t/<project path>/<id>` route
is not defined yet.
