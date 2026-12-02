---
status: blocked
deps: [T31vb9]
tags: [dashboard]
---
# Dashboard: app shell, URL state, List and Strata views

part of Txxr87

## Goal
Milestone 3. Server `http.ts` (static map, `/api/snapshot`, Host check,
127.0.0.1). Web app: TanStack Router (hash) with the zod search schema
(`repo`, `status`, `tag`, `only`, `q`, `group`, `lanes`, `sel`), rail,
filter bar, List (group by repo/umbrella/none) and Strata (bars indented by
stratum, lanes) as React Aria GridLists with Virtualizer, selection with
selected/direct/indirect emphasis in both views, keyboard (`docs/design/dashboard/ui.md`).
Theme tokens in `tokens.css` from the start (rule R2). Matches mockup
artboards 1 and 3.
