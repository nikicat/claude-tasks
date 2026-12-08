# ADR 0005: Blocked is derived, not a status

Status: Accepted · 2026-12-03

## Context

The task format let a task say `status: blocked`, next to `todo` and `doing`.
Whether a task is blocked depends on its deps, though: it is blocked while one
of them is still open, and can start once all of them are closed. A written
`blocked` repeats what `deps` already says, and goes stale as soon as a dep
closes. The dashboard first coped by calling a `blocked` task with no open
deps *ready*. That still showed a `todo` task waiting on an open dep as
startable, and a filter for *ready to start* missed every `todo` task that
could start.

## Decision

- **A task's own status is `todo` or `doing`.** What it waits on is in
  `deps`, and nothing else.
- **Blocked and ready are derived from the deps.** A `todo` task is *ready*
  when none of its deps is open, and *blocked* otherwise. A dep whose task or
  project is not found counts as cleared. A `doing` task stays doing, whether
  or not its deps are open.
- **A file that still says `status: blocked` reads as `todo`.** Its deps
  decide whether it is blocked, so old files need no change to be read
  correctly.

## Consequences

- A status never goes stale: closing a dep makes the tasks that wait on it
  ready, without editing them.
- The dashboard shows four planning statuses: doing, ready, blocked (derived)
  and other (a missing or unknown status).
- An umbrella task is `todo` and blocked while its steps are open; it is ready
  for its final check when the last one closes.
- The tasks skill must stop writing `blocked` and describe this rule; the
  `blocked` files already in repos can be changed to `todo` when next touched.
  That is separate work.
