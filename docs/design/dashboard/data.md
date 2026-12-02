# Data

## Input

The task files are those of the skill (`skills/tasks/SKILL.md`):
`<repo>/.tasks/<id>-<slug>.md`. Ids are 5 characters from
`0-9a-z` without `i l o u`, or legacy 4 digits. The front matter is:

```yaml
status: todo | doing | blocked      # anything else → kept as written, plus a warning
deps: [Tc9wdr, billing#Tm3xaj]      # optional
tags: [backend]                     # optional
due: 2026-11-07                     # ignored (C7)
```

- **Title:** the first `# ` line.
- **Sections:** the `## ` headings `Goal`, `Decisions`, `Ruled out`, `State`,
  `Next`. Other headings stay in the body as written.
- **Umbrella membership:** the body text `part of <ref>` (any of the ref
  forms below), anywhere in the body.
- **Other front-matter keys:** kept in `extra`, plus a warning.

## Raw snapshot (server → client)

The server neither resolves nor derives anything (rule R4).

```jsonc
{
  "generated": "2026-12-02T10:00:00Z",
  "root": "/home/u/src",               // the cwd or the directory passed in
  "editorUrl": "vscode://file/{path}",
  "repos": [{
    "key": "acme/api",                 // owner/repo from origin, or the directory name
    "owner": "acme",                   // null when there's no remote
    "path": "/home/u/src/acme/api",
    "branch": "main",                  // from .git/HEAD if it is a plain ref, else null
    "otherClones": ["/home/u/src/forks/api"],
    "warnings": []
  }],
  "tasks": [{
    "repo": "acme/api", "id": "7kq2x",
    "file": ".tasks/7kq2x-fix-login-timeout.md",
    "title": "Fix login timeout",
    "status": "doing",
    "deps": ["Tg3hd1", "vendor/sdk#Tc2m7p"],
    "tags": ["backend"],
    "partOf": ["nb/tasks#Th4tzb"],     // raw refs found in the body
    "sections": {"goal": "…", "decisions": "…", "ruledOut": "…", "state": "…", "next": "…"},
    "body": "…",
    "extra": {},
    "warnings": []
  }]
}
```

Repos without `.tasks/` are still listed (with no tasks), so refs into them
resolve to `missing` rather than `no-repo`.

## Ref grammar (DP2.1)

```
ref      = [ [ owner "/" ] name "#" ] "T" id
id       = 5*( digit / "a"-"h" / "j" / "k" / "m" / "n" / "p"-"t" / "v"-"z" ) / 4digit
```

Each form resolves relative to the **referring** task's repo:

| Written | Resolves to |
|---|---|
| `T7kq2x` | same repo |
| `billing#T7kq2x` | `<referring owner>/billing`; for a repo with no remote, the repo whose key is `billing` |
| `vendor/sdk#T7kq2x` | `vendor/sdk` |

To display a ref, use the shortest form that is unambiguous from the repo
of the task being viewed. In the multi-repo List, every ref is
repo-qualified.

## Resolution (DP2.2–2.4)

| Dep state | Condition |
|---|---|
| `open` | The target repo is scanned and has a task with that id |
| `missing` | The target repo is scanned but has no such task (closed, or a typo; without git these can't be told apart) |
| `no-repo` | No scanned repo has that key (it is outside the scan root, or not cloned) |

- **Edges:** an edge *A → B* ("B waits on A") exists for each `open` dep A of
  B. Only open edges feed dependents, strata, ready and related.
- **Self-deps:** dropped, with a warning.
- **Duplicate ids** in a repo: both tasks are kept and get a warning. A ref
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
  other 4), then by number of transitive dependents (descending), then repo
  key, then id.
- **related(s)** = a BFS from *s* along edges in both directions, giving
  `{task, direction: "up" | "down", distance}`. Distance 1 is *direct*, ≥ 2
  is *indirect*. A task reachable both ways (only possible through a cycle)
  is reported once, with the shorter distance.

## Performance budget

| Stage | Target (300 tasks, 30 repos) |
|---|---|
| First scan (walk + `git remote` × 30 + parse) | < 1.5 s |
| Rescan (`git remote` cached) | < 300 ms |
| Client resolve + derive | < 20 ms |
| Re-render after Rescan | < 50 ms, scroll and selection kept |
