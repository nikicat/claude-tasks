---
status: blocked
deps: [Tx08ds, T31vb9, Tvy7p1, Tdfts8, Tp5x8v, Tv5t86]
tags: [dashboard]
---
# Task dashboard

## Goal
A local, read-only web dashboard for `.tasks/`: List, Strata and Task views
over the repos in the current (or given) directory, with cross-repo deps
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
Design committed. Steps are the milestones in `docs/design/dashboard/pv.md`, one task each, in
dependency order: Tx08ds → T31vb9 → Tvy7p1 → (Tdfts8, Tp5x8v) → Tv5t86.

## Next
Start Tx08ds.
