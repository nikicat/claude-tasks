# Task dashboard: design

Status: draft, rev 19 · 2026-12-03
Mockups: <https://claude.ai/artifact/KGk1GfX8VHPUTQJ4RbKmHQ>

A local, read-only web viewer for the `.tasks/` files that this plugin
maintains. It shows the projects (directories holding `.tasks/`) under one
directory (the current one, or one given explicitly): a single project, or
every project below a parent directory, down to a search depth, with
cross-project dependencies resolved.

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
| [README.md](README.md) | Scope, customer needs, constraints, decisions, open questions |
| [fr-dp.md](fr-dp.md) | FR/DP hierarchy, design matrices, axiom checks |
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

| C | Constraint | Source |
|---|---|---|
| C1 | Read-only: nothing writes to the task files or the projects | review rev 1 |
| C2 | No dependency on version control: a project is a directory holding `.tasks/`. VCS knowledge is confined to optional name sources, which read files and run no commands. No history, owners, dates or closed tasks | review rev 2–3, 9, 16; [ADR 0004](../../adr/0004-no-vcs-dependency.md) |
| C3 | No stored state: no index, no cache file. Everything is derived on each scan | plugin philosophy |
| C4 | Localhost only, with no accounts and no outbound network | security |
| C5 | Runs from the plugin as installed from git: no build step and no `npm install` for users. Runtime is `node` ≥ 26 only, with no dependencies installed | plugin distribution, review rev 7 |
| C6 | The task file format is the skill's (`skills/tasks/SKILL.md`). The dashboard reads it and doesn't extend it | plugin |
| C7 | Due dates aren't tracked: `due:` is ignored | review rev 3 |
| C9 | One scan root: the current directory or a directory given explicitly. There is no global default such as `~/src`, and no config file for scan roots (the user stylesheet, FR8, is the only file read from the config directory) | review rev 6 |
| C8 | No live updates: the snapshot is scanned on page load and on Rescan | review rev 5 |

## Decisions so far

| Decision | Why |
|---|---|
| One List view plus a Strata view plus a Task view. No board, no global graph, no chain view | Fewer views over one task set (information axiom) |
| The panel shows dependencies as two lists, *Depends on* and *Blocks*, with no graph | The graph repeated the task and added little |
| Strata: one line per task, in one lane per project. Rows look like List rows, indented by stratum. Bars and guide lines were tried in rev 19 and dropped | Compact, and it reads in dependency order |
| Selecting in Strata opens the task in the right pane and highlights its **whole chain**, direct relations more strongly | Review rev 4 |
| Zod schemas are the single definition of every domain type. `Task` is a fully parsed task file; the server encodes the `Snapshot` and the browser decodes it | Review rev 15, [ADR 0003](../../adr/0003-zod-schemas-define-domain-types.md) |
| Domain types, not bare primitives: branded identifiers and formats, discriminated unions for states | Review rev 10, [ADR 0001](../../adr/0001-domain-types.md) |
| Times are `Temporal.Instant` (the scan time), ISO strings on the wire | Review rev 10, [ADR 0002](../../adr/0002-temporal-for-time.md) |
| One entity, the project: a directory holding `.tasks/`, found by a search down to a set depth (ADR 0006) and identified by its path relative to the scan root. It is named by its directory, or by an optional name source (today: the git remote). No repos, checkouts or branches in the model | Review rev 12–16, [ADR 0004](../../adr/0004-no-vcs-dependency.md), [ADR 0006](../../adr/0006-bounded-project-search.md) |
| One visibility mechanism, all in the URL: `show=` (only these) or `hide=` (all except these) by project path; the last URL per scan root is restored on open | Review rev 14 (ui.md, "Visibility") |
| Libraries for the task file: `yaml` + zod for front matter, mdast (`mdast-util-from-markdown` + front-matter extension) for the body | Review rev 9; a hand-written parser is a home-grown version of what a library does |
| A missing dep counts as cleared: *ready* = `todo` and no open deps | No history (C2); unresolved refs can be listed on request |
| Blocked is derived from the deps, never a written status; a file saying `blocked` reads as `todo` | Review rev 19, [ADR 0005](../../adr/0005-blocked-is-derived.md) |
| No live updates: scan on load, plus a Rescan button. No watcher, no server-sent events | Review rev 5; removes a whole FR (information axiom) |
| Light, Dark or Auto theme, **Auto by default**, remembered per browser | Review rev 4 (CN7) |
| The look is fully customizable with CSS: tokens for every visual value, stable `data-part` and state hooks, app CSS in `@layer app`, and a user stylesheet from `~/.config/claude-tasks/dashboard.css` loaded last | Review rev 17 (CN9, FR8; ui.md "Customizing the look") |
| TypeScript everywhere on Node 26: React 19 + Vite app, a Node server on `node:http` with its libraries bundled into `dist/server.mjs`, prebuilt `dist/` committed | Heavy UI vs C5; one language, one parser, one test runner (pv.md) |
| React Aria Components for all UI primitives; `GridList` + `Virtualizer` for the task rows | Only option covering the selectable, keyboard-navigable, virtualized rows (pv.md § UI components) |
| Ref resolution and derivation in one shared TS module, used by the browser and by the `json` command | One implementation of each rule (information axiom) |
| Every tag is colored. Each common tag on a fixed list has its own palette slot, and any other tag gets a soft color hashed from its name. The user stylesheet can change or pin them (rev 19, implementation) | A tag's color never depends on the scan, so it can be learned once across repos. Coloring tags by how often they occur was dropped, because the colors moved between scans. C9 leaves no config file for a settings map (ui.md, "Tag colors") |
| No *Open in editor* (rev 19, implementation) | A web page cannot open a local file. It can only open an editor's own URL scheme, such as `vscode://`. That scheme differs per editor, so it would need a setting, and C9 leaves no config file for one |

## Resolved questions (rev 6)

| Question | Answer |
|---|---|
| Launcher | The `/tasks:dashboard [dir]` slash command only. No shell command on `PATH` |
| Where projects come from | The current directory, or the directory passed to the command, searched for `.tasks/` down to a set depth ([ADR 0006](../../adr/0006-bounded-project-search.md); rev 16 searched at any depth). No `~/src` default |
| Highlighting in List | Yes: selecting a row in List highlights its chain, exactly as in Strata |
| A step of two umbrellas | Shown once, under its first `part of` umbrella; the row notes the others (`also part of …`) |
| Refs when projects share a name (rev 18) | A ref resolves in the referring project first, and otherwise in every project with that key (data.md, "Resolution") |
| Strata for a task in two projects (rev 18) | Each copy has its own stratum (data.md, "Resolution") |
| Status filter values (rev 19) | The planning statuses: doing, ready, blocked, other. They match the status shapes and the totals. *Ready to start* became `status=ready`, which covers every task that can start now. The quick filter `only=` has one value left, `umbrellas` |
| Selection in the URL (rev 19, implementation) | `sel=<project path>/<id>`, as in the Task view's route |
| Groupings (rev 19) | List groups by Project or Umbrella; Strata always has one lane per project. List's *None* and Strata's lanes by umbrella or none were dropped: Strata shows order within chains, and collapsible project lanes (task Tbwyrd) will let the user narrow Strata to some projects |

## Open questions

None at the moment.
