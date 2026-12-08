# ADR 0006: The project search has a depth limit, 3 by default

Status: Accepted · 2026-12-08

Supersedes the "any depth" part of [ADR 0004](0004-no-vcs-dependency.md).

## Context

ADR 0004 made the dashboard find projects by a search for `.tasks/` at any
depth under the scan root, because a search 1–3 levels deep had missed a
submodule 4 levels down. A search at any depth walks every non-hidden
directory under the root. Its cost grows with all of them, not with the
projects.

On a workspace that holds large checkouts and caches, such as a Chromium
source tree, that is about 400,000 directories. There, one scan took 43 s,
and a dashboard load took up to 153 s. The `list` and `projects` commands
that the tasks skill runs scan the same way. All 18 projects on that
workspace sit at most 3 levels below the root. A search to depth 3 found all
of them in 1.1 s, depth 4 in 4.4 s, depth 5 in 13.6 s and depth 6 in 29 s.

## Decision

- **The search finds a project at most `depth` levels below the scan root.**
  The root itself is level 0. The depth is 3 by default, as the search was
  before ADR 0004.
- **The depth is set per run.** Every command takes `--depth N` or
  `--depth any`. Without the flag, the `CLAUDE_TASKS_DEPTH` environment
  variable gives it, so the skill's commands and the slash command follow one
  setting without each passing it. There is still no config file (C9).
- `any` keeps the search of ADR 0004, for a tree that is small or deep.
- Everything else in ADR 0004 stands: a project is a directory that holds
  `.tasks/`, hidden directories and `node_modules` are skipped, and a nested
  project is found like any other within the depth.

## Consequences

- A scan's cost depends on the directories within the depth, not on
  everything under the root.
- A project deeper than the depth is not found, such as a submodule 4 levels
  down. Its tasks do not show, and refs to it stay unresolved. The user raises
  the depth, or sets `CLAUDE_TASKS_DEPTH`, to find it.
