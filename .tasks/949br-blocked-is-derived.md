---
status: todo
tags: [skill]
---
# Tasks skill: blocked is derived from the deps

## Goal
The skill and its README template follow ADR 0005: a task's status is
`todo` or `doing`, and blocked or ready comes from its deps. Done means no
instruction writes `status: blocked`, and the open tasks in this repo say
`todo` where they now say `blocked`.

## Decisions
- A file that still says `blocked` reads as `todo` (the dashboard already
  does this), so repos need no bulk migration; a file is fixed when next
  touched.

## State
The dashboard follows ADR 0005 (planning statuses doing / ready / blocked /
other). The skill still writes `blocked` in these places in
`skills/tasks/SKILL.md`: the format block (status comment), "One task, one
step" (an umbrella is set to `blocked`), "Dependency state" (a blocked task
whose deps are done is ready), "Start / block", and the planning order in
"Overview and planning". `skills/tasks/README.template.md` has the status
comment. Tasks in this repo saying `blocked`: Tnjbk9, Txw5yy, Txxr87, Tv5t86.

## Next
Rewrite those passages: "Start" only sets `doing`; a task waits on another
through `deps` alone; planning order becomes doing, ready (todo with no open
deps), blocked (todo with open deps, listed with what each waits on). Bump
the plugin version.
