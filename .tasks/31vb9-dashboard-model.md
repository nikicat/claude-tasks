---
status: todo
tags: [dashboard]
---
# Dashboard: resolver and derivations

part of Txxr87

## Goal
Milestone 2. `src/model/refs.ts`, `resolve.ts`, `derive.ts` per
`docs/design/dashboard/data.md`: ref grammar (relative namespace), dep states open/missing/no-project,
dependents, duplicate task ids in a project (both kept, warned; the scanner
keeps both and does not warn), umbrellas with primary umbrella, ready, strata (Tarjan for
cycles), rank, related (direction + distance). `json` prints the resolved
and derived snapshot. Settle first: how a ref resolves when the task exists in
several projects with one name (clone and worktree), and whether strata are
per project
(docs/design/dashboard/README.md, open questions 1-2). Done when the Vitest model suite covers chains,
diamonds, cycles, self-deps and all ref forms.
