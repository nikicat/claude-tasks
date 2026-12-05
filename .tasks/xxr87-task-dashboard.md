---
status: todo
deps: [Tx08ds, T31vb9, Tvy7p1, Tdfts8, Tp5x8v, Tv5t86, Tnga4b, Tk6qek, Tkzft9]
tags: [dashboard]
---
# Task dashboard

## Goal
A local, read-only web dashboard for `.tasks/`: List, Strata and Task views
over the projects (directories holding `.tasks/`) in the current (or given)
directory at any depth, with cross-project deps
resolved and a light/dark/auto theme. Started with `/tasks:dashboard [dir]`;
users need only `node` >= 26. Design: `docs/design/dashboard/` (README, fr-dp, pv, ui, data).
Mockups: https://claude.ai/artifact/KGk1GfX8VHPUTQJ4RbKmHQ

## Decisions
- Read-only; no git except `git remote get-url origin`; no live updates
  (scan on load + Rescan); due dates ignored.
- TypeScript everywhere on Node 26; React 19, Vite 8, TanStack Router, zod,
  React Aria Components (GridList + Virtualizer for rows); versions pinned in
  `docs/design/dashboard/pv.md`.
- Server uses Node built-ins only; `dashboard/dist/` is committed so users
  never run `npm install`.
- A missing dep counts as cleared for *ready*; strata use open deps only.

## Ruled out
- Python server: two languages and two parsers once all rules moved to TS.
- Radix (+cmdk): no selectable/virtualized row collection.
- Board, global graph, chain view, panel graph, strata-as-rows: replaced by
  List + Strata (columns) + two dependency lists.

## State
Steps are the milestones in `docs/design/dashboard/pv.md`, one task each, in
dependency order: Tx08ds (closed) → T31vb9 (closed) → Tvy7p1 (closed) → (Tdfts8, Tp5x8v) → Tv5t86.
`dashboard/` exists: Node 26 package, zod schemas as the domain types,
task-file reader (yaml + zod, mdast), VCS-free scanner (recursive `.tasks/`
search; git only as an optional name source, ADR 0004), `json` command printing the resolved `TaskGraph` (resolver, ready, strata,
rank, related), Vitest suite. Scanning /workspaces (23 projects, 568 tasks) takes ~1.15 s with no
problems. The server (`[--port N] [DIR]`) serves the web app: List and Strata
views with URL state, the rail with project visibility, filters, selection
emphasis and keyboard moves; `npm run dev` for development.

## Next
Start Tdfts8 or Tp5x8v; both are ready.
