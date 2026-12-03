---
status: blocked
deps: [Tdfts8, Tp5x8v]
tags: [dashboard]
---
# Dashboard: slash command, docs and release

part of Txxr87

## Goal
Milestone 6. `/tasks:dashboard [dir]` command that starts
`node dashboard/dist/server.mjs` in the background and prints the URL; a
"Dashboard" operation in `skills/tasks/SKILL.md`; README section (node >= 26);
committed `dist/` with a CI drift check; plugin version bump.

## State
`npm run build` writes `dashboard/dist/web/`, which is git-ignored until this
task commits it (`dashboard/.gitignore`). `server/main.ts` finds the web app
at `../../dist/web` from its source file (`WEB_DIR`); bundling the server
into `dist/server.mjs` must point it at `./web` instead. The server prints
its URL and does not open a browser yet.
