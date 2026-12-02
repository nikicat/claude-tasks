# FR/DP hierarchy

Notation: `X` means the FR depends on that DP, `.` means it doesn't. Rows
are FRs and columns are DPs, in the same order. A lower-triangular matrix is
**decoupled**: fixing the DPs in column order satisfies every FR. A diagonal
matrix is **uncoupled**.

## Level 0

| | |
|---|---|
| **FR0** | Let a user see and navigate the open tasks of one or many repos, including how they depend on each other |
| **DP0** | A local, read-only web dashboard that renders one snapshot derived from the `.tasks/` files |

## Level 1

| FR | Functional requirement | DP | Design parameter | CNs |
|---|---|---|---|---|
| FR1 | Acquire task data from the repos | DP1 | **Scanner**: repo discovery plus task file parser, producing a raw snapshot on every page load or Rescan | CN1, CN6, CN8 |
| FR2 | Resolve the relationships between tasks | DP2 | **Resolver**: ref parser plus an index of tasks by repo and id | CN3 |
| FR3 | Derive planning attributes | DP3 | **Derivations**: pure functions for ready, stratum, rank and related set | CN3 |
| FR4 | Select which tasks are shown, and which one is focused | DP4 | **View state**: a typed URL search-param schema plus a filter predicate | CN2, CN4 |
| FR5 | Arrange the shown tasks | DP5 | **Arrangements**: List (grouped) and Strata (indented by stratum) renderers | CN1, CN3 |
| FR6 | Present one task in full | DP6 | **Task pane**: side panel and its maximized form, the Task view | CN5 |
| FR7 | Adapt the appearance to the user's light/dark preference | DP7 | **Theme system**: semantic color tokens plus an Auto/Light/Dark setting | CN7 |

### Design matrix

```
         DP1 DP2 DP3 DP4 DP5 DP6 DP7
FR1 acq   X   .   .   .   .   .   .
FR2 res   X   X   .   .   .   .   .
FR3 der   .   X   X   .   .   .   .
FR4 sel   .   X   X   X   .   .   .
FR5 arr   .   .   X   X   X   .   .
FR6 pane  .   X   .   X   .   X   .
FR7 theme .   .   .   .   .   .   X
```

The matrix is lower-triangular, so the design is **decoupled**. Fix the
DPs in order DP1 → DP7, which is also the build order in pv.md.

The off-diagonal entries are:

- FR2←DP1, FR3←DP2: each stage consumes the previous stage's output (data
  flow, not shared parameters).
- FR4←DP2: jump-to-ref parses refs with DP2's parser. FR4←DP3: the *ready*
  quick filter uses DP3.
- FR5←DP3: stratum, rank and related set. FR5←DP4: the shown set and the
  selection.
- FR6←DP2: the *Depends on* and *Blocks* lists. FR6←DP4: which task is open.

**Design rules that keep the matrix triangular.** Breaking any of these
adds an entry above the diagonal:

- **R1:** Derivations (DP3) never read view state (DP4). Filters narrow what
  is *shown*. They never change a task's stratum, rank or ready state, which
  are always computed over all scanned tasks.
- **R2:** Components take colors only from DP7 tokens. Without this, FR7
  would depend on DP5 and DP6.
- **R3:** The theme isn't part of the URL view state (DP4). It is a
  per-browser preference. Without this, FR4 and FR7 would share a DP.
- **R4:** The scanner (DP1) doesn't resolve refs. Otherwise resolution
  would happen in two places (server and browser), and FR2 would depend on two DPs
  that must agree.

## Level 2

### FR1 Acquire task data → DP1 Scanner

| FR | | DP | |
|---|---|---|---|
| FR1.1 | Find candidate repos | DP1.1 | The scan root is the current directory or the one given to the command (C9). The root itself if it has a `.git` entry, plus a bounded walk below it at depth 1–3 |
| FR1.2 | Name each repo | DP1.2 | `git remote get-url origin`, normalized to `owner/repo`; the directory name if there's no remote |
| FR1.3 | Pick one clone per repo name | DP1.3 | The newest `.git/index` mtime wins; the others are listed as `otherClones` |
| FR1.4 | Read every task in the chosen clones | DP1.4 | Glob `.tasks/*-*.md`; front-matter subset parser; title and section splitter |
| FR1.5 | Never fail on bad data | DP1.5 | Per-task and per-repo `warnings` lists; the scan never raises for content errors |

```
        1.1 1.2 1.3 1.4 1.5
FR1.1    X   .   .   .   .
FR1.2    X   X   .   .   .
FR1.3    .   X   X   .   .
FR1.4    .   .   X   X   .
FR1.5    .   .   .   X   X     decoupled
```

### FR2 Resolve relationships → DP2 Resolver

| FR | | DP | |
|---|---|---|---|
| FR2.1 | Parse a reference | DP2.1 | Ref grammar `T<id>` / `name#T<id>` / `owner/name#T<id>`, relative to the referring repo (data.md) |
| FR2.2 | Resolve a ref to a task, or say why not | DP2.2 | Map `repoKey#id → task`; the result is `open`, `missing` or `no-repo` |
| FR2.3 | Know what each task blocks | DP2.3 | Reverse adjacency built from `open` dep edges |
| FR2.4 | Know umbrellas and their steps | DP2.4 | Map from `part of <ref>` targets to their steps |

```
        2.1 2.2 2.3 2.4
FR2.1    X   .   .   .
FR2.2    X   X   .   .
FR2.3    .   X   X   .
FR2.4    X   X   .   X     decoupled
```

### FR3 Derive planning attributes → DP3 Derivations

| FR | | DP | |
|---|---|---|---|
| FR3.1 | Tell whether a blocked task can start | DP3.1 | `ready` = `status: blocked` and no `open` deps |
| FR3.2 | Place each task in dependency order | DP3.2 | `stratum` = longest path over open deps (memoized DFS). Tasks in a cycle (Tarjan SCC) get no stratum, plus a warning |
| FR3.3 | Order tasks for planning | DP3.3 | `rank` sort key: doing → ready → todo (most dependents first) → blocked; ties by repo, then id |
| FR3.4 | Know which tasks relate to a given one | DP3.4 | Two-way BFS over open edges from a task, returning `{ref, direction, distance}`; distance 1 = direct |

```
        3.1 3.2 3.3 3.4
FR3.1    X   .   .   .
FR3.2    .   X   .   .
FR3.3    X   .   X   .
FR3.4    .   .   .   X     decoupled
```

### FR4 Select what is shown → DP4 View state

| FR | | DP | |
|---|---|---|---|
| FR4.1 | Choose the view | DP4.1 | Route: `/` (List), `/strata`, `/t/<owner>/<repo>/<id>` (Task view) |
| FR4.2 | Scope to one repo | DP4.2 | `repo=` param |
| FR4.3 | Filter by status, tags, umbrellas, ready | DP4.3 | `status=`, `tag=`, `only=ready\|umbrellas` params; a predicate built from them |
| FR4.4 | Find by text, or jump by ref | DP4.4 | `q=` param. If `q` parses as a ref (DP2.1) and resolves, Enter opens that task |
| FR4.5 | Choose the grouping | DP4.5 | `group=repo\|umbrella\|none` (List), `lanes=repo\|umbrella\|none` (Strata) |
| FR4.6 | Keep one focused task | DP4.6 | `sel=<repoKey>#<id>` param |

All of these are validated and defaulted by one typed schema (pv.md).
Default values are left out of the URL, so links stay short. The params are
independent of each other, so the matrix is **diagonal**, apart from FR4.4's
use of DP2.1, which is level 1's FR4←DP2.

### FR5 Arrange tasks → DP5 Arrangements

| FR | | DP | |
|---|---|---|---|
| FR5.1 | Show tasks as a grouped list | DP5.1 | `groupBy(tasks, group)` → sections of `Row`s in rank order; umbrella groups nest their steps |
| FR5.2 | Show tasks in dependency order | DP5.2 | Lanes (`lanes` param) of `StrataRow`s, each with a bar indented `stratum × step` and its own line; bars may extend past later strata. Cycle members go in a final "cycle" group |
| FR5.3 | Show the focused task and its chain | DP5.3 | Each row gets an **emphasis level** from DP3.4 for `sel`: `selected` (ring), `direct` (strong tint plus label "needed by / waits on selected"), `indirect` (light tint plus distance), or `none` |
| FR5.4 | Stay fast with hundreds of rows | DP5.4 | Row virtualization; derivations memoized per loaded snapshot |
| FR5.5 | Move through rows from the keyboard | DP5.5 | Roving focus: `j`/`k` move, `Enter` selects, `Esc` clears the selection |

```
        5.1 5.2 5.3 5.4 5.5
FR5.1    X   .   .   .   .
FR5.2    .   X   .   .   .
FR5.3    .   .   X   .   .
FR5.4    X   X   .   X   .
FR5.5    X   X   .   .   X     decoupled
```

FR5.3's DP is a *prop* on the row components (`emphasis`), not part of
their layout. That keeps it independent of FR5.1 and FR5.2: either
arrangement shows emphasis the same way, and both List and Strata do show
it.

### FR6 Present one task → DP6 Task pane

| FR | | DP | |
|---|---|---|---|
| FR6.1 | Identify the task | DP6.1 | Header: full ref, title, status chip, tags, `part of` link, file path |
| FR6.2 | Show its content safely | DP6.2 | Markdown renderer with raw HTML disabled, plus a plugin that links task refs (DP2.1) |
| FR6.3 | Show its direct relations | DP6.3 | Two lists: *Depends on* (open deps) and *Blocks* (dependents). In the Task view, also the umbrella's other open steps. A "show unresolved refs" toggle lists `missing`/`no-repo` deps |
| FR6.4 | Give long tasks room | DP6.4 | Two presentations of one component: side pane (`sel=`) and Task view (route `/t/…`); maximize and restore switch the route |
| FR6.5 | Act on the task outside the dashboard | DP6.5 | Copy ref; open in editor through a URL template (default `vscode://file/{path}`) |

The matrix is diagonal (**uncoupled**). FR6.2 and FR6.3 use DP2, which is
level 1's FR6←DP2.

### FR7 Adapt appearance → DP7 Theme system

| FR | | DP | |
|---|---|---|---|
| FR7.1 | Follow the system by default | DP7.1 | `auto` mode: tokens switch on `prefers-color-scheme` |
| FR7.2 | Let the user override | DP7.2 | Auto/Light/Dark switch in the header; it sets `data-theme` on `<html>` |
| FR7.3 | Remember the choice | DP7.3 | `localStorage["tasks.theme"]`, read by an inline script before first paint (no flash). If storage is unavailable, fall back to `auto` |
| FR7.4 | Switch every visual together | DP7.4 | Semantic CSS variables (`--bg`, `--text`, `--status-blocked`, `--emph-direct` …) defined once per theme. Rule R2 bans raw colors in components |

```
        7.1 7.2 7.3 7.4
FR7.1    X   .   .   X
FR7.2    .   X   .   X
FR7.3    .   X   X   .
FR7.4    .   .   .   X     not triangular in this column order
```

Reordered as DP7.4, DP7.1, DP7.2, DP7.3, the matrix is lower-triangular
(**decoupled**): define the tokens first, then the modes that pick between
them.

## Information axiom: choices made

Where several designs met the independence axiom, the one with less
information content was chosen:

| Choice | Rejected | Why the chosen one carries less information |
|---|---|---|
| No git beyond the remote name | Deletion history for closed/unknown | One dep state fewer, no git output parsing or caching, no stale-clone cases |
| Two dep lists in the pane | Neighbourhood graph | No layout, no edges, nothing to keep in sync with the list |
| One Strata layout | Rows and columns, with a toggle | One renderer and one set of tests |
| Resolution and derivation in one shared module | Separate server and client implementations | Each rule is written once (R4) |
| TypeScript everywhere on Node 26 | Python stdlib server + TS app | One language, one parser, one test runner; `json` can print resolved data |
| Whole snapshot to the client, derived there | Per-view server endpoints | One API call, one in-memory copy |
| Scan on page load, plus a Rescan button | Live updates (file watcher + server-sent events) | No watcher thread, no push channel, no version tracking, no reconciling a refresh with what the user is looking at |
| All view state in the URL | Component state plus local storage | Back/forward, links and reload/Rescan all keep the user's place with no extra mechanism |
