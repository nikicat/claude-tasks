---
status: todo
tags: [dashboard]
---
# Dashboard: package scaffold, parser and scanner

part of Txxr87

## Goal
Milestone 1 (`docs/design/dashboard/pv.md`). Create the `dashboard/` package (Node 26, TS 7,
Vite 8, Vitest 5, pinned versions, `erasableSyntaxOnly`), `src/model/parse.ts`
(front-matter subset, title, sections, `part of` refs), `src/server/scan.ts`
(root dir itself + repos at depth 1-3, remote names, newest-`.git/index` clone
choice, warnings) and `src/server/main.ts json [DIR]` printing the raw
snapshot (`docs/design/dashboard/data.md`). Done when fixture-repo tests (`test/fixtures.ts`)
pass for: two clones of one remote, no remote, malformed front matter,
legacy `0007` ids, duplicate ids, README skipped.
