# Data

## Input

The task files are the skill's (`skills/tasks/SKILL.md`, "Layout"; C6), in
each project's `.tasks/`. Ids drawn before the skill excluded `i l o u`
(SKILL.md, "New") still exist, so readers accept 5 characters from all of
`0-9a-z`, or legacy 4 digits. A file named as a task file (SKILL.md, "Layout")
is reported as a `bad-task-file` problem when its prefix is not an id, or when
its name holds a tab or a line break (pv.md, "CLI and plugin integration").
The front matter is YAML, parsed and checked (pv.md, DP1). SKILL.md, "Layout"
lists its keys. Each key is optional, and the reader reads them as follows:

- `status`: `blocked` reads as todo (ADR 0005). Anything else is kept as
  written.
- `deps`: a list of refs.
- `tags`: a list.
- `due`: ignored (C7).

A front-matter value the reader cannot use keeps a state of its own instead of
raising a problem. An unknown status is kept as written, and a key the format
does not define is kept in `extra` (ADR 0001). A problem is reported for
invalid YAML or a wrong shape (`bad-front-matter`), for a dep that is not a ref
(`bad-ref`), for a file without front matter (`no-front-matter`) and for a task
without a title (`no-title`). A task with `bad-front-matter` keeps its title
and body but no front-matter values.

- **Title:** the first level-1 heading, as plain text. A task without one is
  titled by its slug with dashes as spaces, so that it still has a name in
  every list.
- **Sections:** the level-2 headings that SKILL.md, "Layout" names, matched
  without regard to case. A section runs to the next heading of level 1 or 2.
  The body keeps every heading.
- **Umbrella membership:** `part of <ref>` in prose, as the skill writes it
  (`skills/tasks/SKILL.md`, "One task, one step"), in any of the ref forms
  below. Code spans, code blocks and link text are not prose.

## Snapshot (server → client)

The server parses refs and statuses but resolves and derives nothing
(fr-dp.md, R4). The schemas are in `dashboard/src/model/` (`snapshot.ts`,
`project.ts`, `task.ts`). Both edges check the snapshot against one schema
(ADR 0003).

The schemas own the shape of the snapshot. Two facts they cannot say:

- A project's `path` is relative to the scan root, and the root itself is `.`.
- A project's `key` is its name as refs write it, such as `acme/api`, or
  `scratch` for a bare name. Refs name a project by its key ("Resolution").

Projects are found and named as ADR 0004 and ADR 0006 say. A clone and its
worktrees can share a name and still be separate projects. A task that exists
in both appears twice, once per project. The user chooses which projects are
visible (ui.md, "Visibility").

## Ref grammar (DP2.1)

The skill writes refs, and says why the id has a `T` prefix
(`skills/tasks/SKILL.md`, "Referring to tasks"). The dashboard reads this
grammar:

```
ref      = [ [ namespace "/" ] name "#" ] "T" id
id       = 5( digit / "a"-"z" ) / 4digit
```

Each form resolves relative to the **referring** task's project:

| Written | Resolves to |
|---|---|
| `T7kq2x` | same project |
| `billing#T7kq2x` | `<referring namespace>/billing`; from a project with a bare name, the project whose key is `billing` |
| `vendor/sdk#T7kq2x` | `vendor/sdk` |

In prose, a ref counts only where it does not continue a longer word, path or
ref: `T7kq2x's` and `(T7kq2x)` hold one, while `src/T7kq2x` and `T7kq2xy` hold
none.

A row shows each ref as read from the project of its group or lane. A task in
that project shows its short id (`T7kq2x`). A task in another project shows the
shortest form that resolves to it from there. A group of several projects
(Group by Umbrella over several projects, or the Cycle lane) has no single
project to read refs from, so each ref in it names its project in full. When
another project has the same key as the target's project, the ref alone could
mean either. The row then also shows the target's project path, as a separate
part (`ref-path`, ui.md, "Customizing the look").

## Resolution (DP2.2–2.4)

A ref names a project by its key, and several projects can share one. A ref
resolves **in the referring project first**. The projects a ref resolves in
are the referring project when it has the key the ref names (always true for
`T7kq2x`), and otherwise **every project** with that key. The ref's targets
are the tasks with its id in those projects. Each copy is its own target,
listed with its project path. When a ref has several targets, a link
to it and a search for it open the first target in rank order ("Derived
attributes"). Resolution ignores visibility (fr-dp.md, R1). How the pane
shows a copy in a hidden project is in ui.md, "Visibility".

The dependency graph spans all projects. Each copy of a task is a task of its
own, with deps from its own file. So each copy has its own dependents,
stratum, planning status and related set.

| Dep state | Condition |
|---|---|
| `open` | A project the ref resolves in has a task with that id |
| `missing` | The ref resolves in a project, but no project it resolves in has a task with that id (closed, or a typo; without history these can't be told apart) |
| `no-project` | No scanned project has that key (it is outside the scan root, deeper than the search depth (ADR 0006), or has no `.tasks/`) |

- **Edges:** an edge *A → B* ("B waits on A") exists for each `open` dep A of
  B. Only open edges feed dependents, stratum, planning status and related.
- **Self-deps:** dropped, with a problem.
- **Duplicate ids** in a project: the scanner keeps both files, and
  resolution gives each a `duplicate-id` problem. A ref resolves to the first
  by file name.
- **Umbrella:** a task that is the target of at least one `partOf` ref from
  an open task. Its *steps* are those tasks. An umbrella's open deps are
  normally its steps, but steps come from `partOf`, not from `deps`.
  A task with several `partOf` refs has a **primary umbrella**: the first
  one in body order that resolves. It is grouped under that one only, and
  the others are listed in `umbrella.also`.

## Derived attributes (DP3)

All are computed over **all** scanned tasks, never over the filtered set
(fr-dp.md, R1).

- **planning** is the task's planning status: `doing`, `ready`, `blocked`
  or `other`, as ADR 0005 defines it.
- **stratum** places a task in dependency order. A task with no open deps is
  `{kind: "placed", level: 0}`. Any other task is placed one level above the
  highest of its open deps. A task on a dependency cycle, or waiting on one,
  is `{kind: "stuck-on-cycle"}` and goes in the Cycle lane.
- **rank** is the task's position in planning order, from 0. Tasks go by
  planning status (doing, ready, blocked, other), then by number of
  transitive dependents, most first. Ties go by project key, then project
  path, then id, then file name.
- **related(s)** = a BFS from *s* along edges in both directions, giving
  `{task, direction: "up" | "down", distance}`. Distance 1 is *direct*, ≥ 2
  is *indirect*. A task reachable both ways (only possible through a cycle)
  is reported once, with the shorter distance.

## Performance budget

| Stage | Target (300 tasks, 30 projects) |
|---|---|
| First scan (search down to the depth + name sources + parse) | < 1.5 s (measured at any depth, before ADR 0006: 1.15 s, 23 projects, 568 tasks, about 13,500 directories) |
| Rescan (unchanged files reused, as pv.md "Server (security)" says) | < 300 ms (measured 300–330 ms on the same tree, almost all of it the search) |
| Client resolve + derive | < 20 ms (measured 2–5 ms) |
| Re-render after Rescan | < 50 ms, scroll and selection kept |
