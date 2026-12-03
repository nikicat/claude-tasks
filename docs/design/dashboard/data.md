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
status: todo | doing | blocked      # optional; anything else is kept as written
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
  below. Code spans and code blocks are not prose.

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

To display a ref, use the shortest form that is unambiguous from the project
of the task being viewed. In the multi-project List, every ref is
project-qualified.

## Resolution (DP2.2–2.4)

| Dep state | Condition |
|---|---|
| `open` | A scanned project has the target name and a task with that id |
| `missing` | A scanned project has the target name but no such task (closed, or a typo; without history these can't be told apart) |
| `no-project` | No scanned project has that name (it is outside the scan root, or has no `.tasks/`) |

- **Edges:** an edge *A → B* ("B waits on A") exists for each `open` dep A of
  B. Only open edges feed dependents, strata, ready and related.
- **Self-deps:** dropped, with a problem.
- **Duplicate ids** in a project: both tasks are kept and get a problem. The
  scanner keeps both and reports nothing. A ref
  resolves to the first by file name.
- **Umbrella:** a task that is the target of at least one `partOf` ref from
  an open task. Its *steps* are those tasks. An umbrella's open deps are
  normally its steps, but steps come from `partOf`, not from `deps`.
  A task with several `partOf` refs has a **primary umbrella**: the first
  one in body order that resolves. It is grouped under that one only, and
  the others are listed as `alsoPartOf`.

## Derived attributes (DP3)

All are computed over **all** scanned tasks, never over the filtered set
(rule R1).

- **ready** = `status == "blocked"` and the task has no `open` deps. A
  `missing` dep counts as cleared (README decision).
- **stratum(t)** = 0 if *t* has no open deps; otherwise 1 + max(stratum(d))
  over its open deps *d*. Members of a cycle, and tasks that wait on one,
  have `stratum = null` and go in the Cycle lane.
- **rank** sorts by status bucket (doing 0, ready 1, todo 2, blocked 3,
  other 4), then by number of transitive dependents (descending), then project
  key, then id.
- **related(s)** = a BFS from *s* along edges in both directions, giving
  `{task, direction: "up" | "down", distance}`. Distance 1 is *direct*, ≥ 2
  is *indirect*. A task reachable both ways (only possible through a cycle)
  is reported once, with the shorter distance.

## Performance budget

| Stage | Target (300 tasks, 30 projects) |
|---|---|
| First scan (recursive search + name sources + parse) | < 1.5 s (measured 1.15 s: 23 projects, 568 tasks, about 13,500 directories) |
| Rescan (parsed tasks cached by mtime) | < 300 ms |
| Client resolve + derive | < 20 ms |
| Re-render after Rescan | < 50 ms, scroll and selection kept |
