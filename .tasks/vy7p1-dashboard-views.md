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
(`show`/`hide`, `status`, `tag`, `only`, `q`, `group`, `lanes`, `sel`), rail,
filter bar, projects listed flat in the rail with the `show=`/`hide=`
visibility in the URL and the last URL restored per scan root (ui.md
"Visibility"), List (group by project/umbrella/none) and Strata (bars indented by
stratum, lanes) as React Aria GridLists with Virtualizer, selection with
selected/direct/indirect emphasis in both views, keyboard (`docs/design/dashboard/ui.md`).
Tokens for every visual value in `tokens.css`, `data-part` and state hooks
on every component, and app CSS in `@layer app`, from the start (rules R2,
R5; ui.md "Customizing the look"). Matches mockup
artboards 1 and 3. A full scan of /workspaces (23 projects, 568 tasks) takes
~1.15 s, mostly the recursive `fs.glob` (~0.25-0.45 s) and Markdown parsing; the
Rescan target (< 300 ms, data.md) needs an in-memory cache of parsed tasks
keyed by file mtime, and of project names per path. The browser parses the
snapshot into domain types at its edge (zod; ADR 0001), including
`Temporal.Instant.from` for times; check Temporal in the target browsers and
add a polyfill only where it is missing (ADR 0002).
