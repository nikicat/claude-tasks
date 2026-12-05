# Data

## Input

The task files are those of the skill (`skills/tasks/SKILL.md`):
`<project>/.tasks/<id>-<slug>.md`, where a project is any directory that holds `.tasks/`. Ids are 5 characters from `0-9a-z`, or legacy
4 digits. New ids avoid `i l o u`, but older ids may contain them, so readers
accept all of `0-9a-z`. A file in `.tasks/` is a task when its name has the form
`*-*.md`. A file of that form whose prefix is not an id is reported as a
`bad-task-file` problem. The front matter is YAML, parsed by the `yaml` library
and checked against this shape (pv.md):

```yaml
status: todo | doing               # optional; `blocked` reads as todo (ADR 0005); anything else is kept as written
deps: [Tc9wdr, billing#Tm3xaj]      # optional list of refs
tags: [backend]                     # optional list
due: 2026-11-07                     # ignored (C7)
```

Every value says what it is, so the snapshot carries no separate warning for
it. An unknown status is `{kind: "unknown", asWritten}`. A key the format does
not define is kept in `extra`. A problem is reported only for what has no place
in the task: invalid YAML or a wrong shape (`bad-front-matter`, after which the
task keeps its title and body but no front-matter values), a dep that is not a
ref (`bad-ref`), no front matter, and no title.

- **Title:** the first level-1 heading, as plain text. A task without one is
  titled by its slug with dashes as spaces, so that it still has a name in
  every list.
- **Sections:** the level-2 headings `Goal`, `Decisions`, `Ruled out`, `State`
  and `Next`. A section runs to the next heading of level 1 or 2. Other
  headings stay in the body as written.
- **Umbrella membership:** `part of <ref>` in prose, in any of the ref forms
  below. Code spans, code blocks and link text are not prose.

## Snapshot (server → client)

The server parses refs and statuses but resolves and derives nothing (rule
R4). The schemas are in `dashboard/src/model/` (`snapshot.ts`, `project.ts`,
`task.ts`). The server writes `Snapshot.encode(snapshot)` and the browser reads
`Snapshot.decode(json)`, so both edges check the same schema (ADR 0003).

```jsonc
{
  "scannedAt": "2026-12-02T10:00:00.123456789Z",   // a Temporal.Instant (ADR 0002)
  "root": "/home/u/src",               // the cwd or the directory passed in
  "projects": [{                      // one per directory holding .tasks/, at any depth
    "path": "acme/api",                // relative to root; "." for the root itself
    "name": {"kind": "qualified", "namespace": "acme", "name": "api"},   // or {"kind": "bare", "name": "scratch"}
    "key": "acme/api",                 // the name as refs write it ("Resolution"); "scratch" for a bare name
    "problems": []                     // bad-task-file, unreadable-task-file
  }],
  "tasks": [{
    "project": "acme/api",             // the path of the project that holds the file
    "id": "7kq2x",
    "file": ".tasks/7kq2x-fix-login-timeout.md",
    "title": "Fix login timeout",
    "status": {"kind": "set", "status": "doing"},   // or unknown (asWritten) or missing
    "deps": [{"kind": "local", "id": "g3hd1"},
             {"kind": "qualified", "namespace": "vendor", "project": "sdk", "id": "c2m7p"}],
    "tags": ["backend"],
    "partOf": [{"kind": "qualified", "namespace": "nb", "project": "tasks", "id": "h4tzb"}],
    "sections": {"goal": "…", "decisions": "…", "ruledOut": "…", "state": "…", "next": "…"},
    "body": "…",                       // Markdown after the front matter
    "extra": {},
    "problems": []                     // no-front-matter, bad-front-matter, bad-ref, no-title
  }]
}
```

Only directories that hold `.tasks/` are projects. A project is named by its
directory unless an optional name source knows better (ADR 0004). Today the
git adapter gives a git checkout a qualified name from its origin remote (the
remote's owner as the namespace), so a
clone and its worktrees share a name while staying separate projects. A task
that exists in both appears twice, once per project. The user chooses which
projects are visible (ui.md, "Visibility").

## Ref grammar (DP2.1)

```
ref      = [ [ namespace "/" ] name "#" ] "T" id
id       = 5( digit / "a"-"z" ) / 4digit      ; new ids avoid i l o u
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
project to read refs from, so each ref in it names its project in full. When another project
has the same key as the target's project, the ref alone could mean either. The
row then also shows the target's project path, as a separate part (`ref-path`,
ui.md, "Customizing the look").

## Resolution (DP2.2–2.4)

A ref names a project by its key, and several projects can share one. A ref
resolves **in the referring project first**: when the referring project has
the key the ref names (always true for `T7kq2x`), the target is that
project's task. Otherwise the ref resolves to **every project**
with that key. Each copy is its own target, listed with its project path.
When a ref has several targets, a link to it and a search for it open the
first target in rank order ("Derived attributes").
Resolution ignores visibility (rule R1). How the pane shows a copy in a hidden
project is in ui.md, "Visibility".

The dependency graph spans all projects. Each copy of a task is a task of its
own, with deps from its own file. So each copy has its own dependents,
stratum, planning status and related set.

| Dep state | Condition |
|---|---|
| `open` | A project the ref resolves to has a task with that id |
| `missing` | A project with the target key exists, but none the ref resolves to has such a task (closed, or a typo; without history these can't be told apart) |
| `no-project` | No scanned project has that key (it is outside the scan root, or has no `.tasks/`) |

- **Edges:** an edge *A → B* ("B waits on A") exists for each `open` dep A of
  B. Only open edges feed dependents, stratum, planning status and related.
- **Self-deps:** dropped, with a problem.
- **Duplicate ids** in a project: both tasks are kept and get a problem. The
  scanner keeps both and reports nothing. A ref
  resolves to the first by file name.
- **Umbrella:** a task that is the target of at least one `partOf` ref from
  an open task. Its *steps* are those tasks. An umbrella's open deps are
  normally its steps, but steps come from `partOf`, not from `deps`.
  A task with several `partOf` refs has a **primary umbrella**: the first
  one in body order that resolves. It is grouped under that one only, and
  the others are listed in `umbrella.also`.

## Derived attributes (DP3)

All are computed over **all** scanned tasks, never over the filtered set
(rule R1).

- **planning** is the task's planning status: `doing`, `ready`, `blocked`
  or `other`. A `todo` task is `ready` when it has no `open` deps, and
  `blocked` otherwise. Blocked is never read from the file (ADR 0005). A
  `missing` dep counts as cleared (README decision). `other` is a missing or
  unknown status.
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
| First scan (recursive search + name sources + parse) | < 1.5 s (measured 1.15 s: 23 projects, 568 tasks, about 13,500 directories) |
| Rescan (unchanged files reused, as pv.md "Server (security)" says) | < 300 ms (measured 300–330 ms on the same tree, almost all of it the recursive search) |
| Client resolve + derive | < 20 ms (measured 2–5 ms) |
| Re-render after Rescan | < 50 ms, scroll and selection kept |
