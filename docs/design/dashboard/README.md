# Task dashboard: design

Status: draft

A local, read-only web viewer for the `.tasks/` files that this plugin
maintains. It shows the projects
([ADR 0004](../../adr/0004-no-vcs-dependency.md)) under one directory (C9), down
to a search depth ([ADR 0006](../../adr/0006-bounded-project-search.md)). Refs
between them are resolved.

The design follows **axiomatic design** (Suh). Customer needs (CN) map to
functional requirements (FR), FRs to design parameters (DP), and DPs to
process variables (PV), the code and tools. Each level is decomposed by
zigzagging between FRs and DPs. Every level is checked against the two
axioms:

1. **Independence axiom:** keep FRs independent. The design matrix at each
   level must be diagonal (uncoupled) or triangular (decoupled, with a fixed
   order of adjustment). A coupled matrix is a defect to remove, not to
   manage.
2. **Information axiom:** among designs that satisfy the first axiom, pick
   the one with the least information content, meaning fewest states, rules
   and moving parts that must all be right.

## Documents

| File | Contents |
|---|---|
| [README.md](README.md) | Scope, customer needs, constraints |
| [fr-dp.md](fr-dp.md) | FR/DP hierarchy, design matrices, design rules R1–R5 |
| [pv.md](pv.md) | DP → PV mapping: modules, libraries, build, tests |
| [ui.md](ui.md) | Views, interactions, keyboard, theme, accessibility |
| [data.md](data.md) | Input format, snapshot schema, ref grammar, derivation rules |
| [../../adr/](../../adr/README.md) | Project-wide decisions (the ADR index) |

## Customer needs

| CN | The user needs to … |
|---|---|
| CN1 | see all open tasks across their projects at a glance |
| CN2 | focus on one project |
| CN3 | understand what blocks what, and what can start now |
| CN4 | find a specific task fast: filter, search, jump to a ref |
| CN5 | read a task's full content |
| CN6 | trust that the view matches the files at the time it was loaded, and refresh it on demand |
| CN7 | use it comfortably in light or dark surroundings |
| CN8 | start it with no setup beyond installing the plugin |
| CN9 | make the dashboard look the way they want, with their own CSS, as in VS Code |

## Constraints (Cs)

These bound the design space. They aren't FRs, and every DP must respect
them.

| C | Constraint |
|---|---|
| C1 | Read-only: nothing writes to the task files or the projects |
| C2 | No dependency on version control ([ADR 0004](../../adr/0004-no-vcs-dependency.md)). No history, owners, dates or closed tasks |
| C3 | No stored task data: no index and no cache file. The snapshot is derived from the files on each scan |
| C4 | Localhost only, with no accounts and no outbound network |
| C5 | Runs from the plugin as installed from git: no build step and no `npm install` for users. Runtime is `node` ≥ 26 only, with no dependencies installed |
| C6 | The task file format is the skill's (`skills/tasks/SKILL.md`). The dashboard reads it and doesn't extend it |
| C7 | Due dates aren't tracked: `due:` is ignored |
| C9 | One scan root: the current directory or a directory given explicitly. There is no global default such as `~/src`. There is no config file for any setting. The user stylesheet (FR8) is the only file read from the config directory |
| C8 | No live updates: the snapshot is scanned on page load and on Rescan |
