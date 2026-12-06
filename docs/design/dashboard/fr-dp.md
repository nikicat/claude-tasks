# FR/DP hierarchy

Notation: `X` means the FR depends on that DP, `.` means it doesn't. Rows
are FRs and columns are DPs, in the same order. A lower-triangular matrix is
**decoupled**: fixing the DPs in column order satisfies every FR. A diagonal
matrix is **uncoupled**.

## Level 0

| | |
|---|---|
| **FR0** | Let a user see and navigate the open tasks of one or many projects, including how they depend on each other |
| **DP0** | A local, read-only web dashboard that renders one snapshot derived from the `.tasks/` files |

## Level 1

| FR | Functional requirement | DP | Design parameter | CNs |
|---|---|---|---|---|
| FR1 | Acquire task data from the projects | DP1 | **Scanner**: project discovery plus task file parser, producing a snapshot on every page load or Rescan | CN1, CN6, CN8 |
| FR2 | Resolve the relationships between tasks | DP2 | **Resolver**: ref parser plus an index of tasks by project name and id | CN3 |
| FR3 | Derive planning attributes | DP3 | **Derivations**: pure functions for ready, stratum, rank and related set | CN3 |
| FR4 | Select which tasks are shown, and which one is focused | DP4 | **View state**: a typed URL search-param schema plus a filter predicate | CN2, CN4 |
| FR5 | Arrange the shown tasks | DP5 | **Arrangements**: List (grouped) and Strata (indented by stratum) renderers | CN1, CN3 |
| FR6 | Present one task in full | DP6 | **Task pane**: side panel and its maximized form, the Task view | CN5 |
| FR7 | Adapt the appearance to the user's light/dark preference | DP7 | **Theme system**: semantic tokens for every visual value, plus an Auto/Light/Dark setting | CN7 |
| FR8 | Let the user restyle any part of the UI with CSS | DP8 | **Styling contract**: documented tokens and `data-part`/state hooks, app CSS in a cascade layer, and a user stylesheet loaded last | CN9 |

### Design matrix

```
         DP1 DP2 DP3 DP4 DP5 DP6 DP7 DP8
FR1 acq   X   .   .   .   .   .   .   .
FR2 res   X   X   .   .   .   .   .   .
FR3 der   .   X   X   .   .   .   .   .
FR4 sel   .   X   X   X   .   .   .   .
FR5 arr   .   .   X   X   X   .   .   .
FR6 pane  .   X   .   X   .   X   .   .
FR7 theme .   .   .   .   .   .   X   .
FR8 css   .   .   .   .   X   X   X   X
```

The matrix is lower-triangular, so the design is **decoupled**. Fix the
DPs in order DP1 → DP8, which is also the build order in pv.md.

The off-diagonal entries are:

- FR2←DP1, FR3←DP2: each stage consumes the previous stage's output (data
  flow, not shared parameters).
- FR4←DP2: jump-to-ref parses refs with DP2's parser. FR4←DP3: the *ready*
  quick filter uses DP3.
- FR5←DP3: stratum, rank and related set. FR5←DP4: the shown set and the
  selection.
- FR6←DP2: the *Depends on* and *Blocks* lists. FR6←DP4: which task is open.
- FR8←DP5, DP6: the components emit the `data-part` and state hooks (R5).
  FR8←DP7: the tokens a user stylesheet overrides.

**Design rules that keep the matrix triangular.** Breaking any of these
adds an entry above the diagonal:

- **R1:** Derivations (DP3) never read view state (DP4). Filters narrow what
  is *shown*. They never change a task's stratum, rank or ready state, which
  are always computed over all scanned tasks.
- **R2:** Components take every visual value (colors, fonts, sizes,
  spacing, radii, shadows, opacity, durations) only from DP7 tokens. Layout
  units (`%`, `fr`, `ch`, viewport units) and turns are not visual values.
  Without this, FR7 and FR8 would depend on each component's own CSS.
- **R3:** The theme isn't part of the URL view state (DP4). It is a
  per-browser preference. Without this, FR4 and FR7 would share a DP.
- **R4:** The scanner (DP1) doesn't resolve refs. Otherwise resolution
  would happen in two places (server and browser), and FR2 would depend on two DPs
  that must agree.
- **R5:** Components expose themselves to styling only through the DP8 hooks
  (`data-part` and state attributes), never through their class names, which
  stay internal. Without this, FR8 would break whenever DP5 or DP6 changes
  its markup. FR8 still depends on DP5 and DP6 for emitting the hooks, which
  keeps the matrix triangular.

## Level 2

### FR1 Acquire task data → DP1 Scanner

| FR | | DP | |
|---|---|---|---|
| FR1.1 | Find the projects | DP1.1 | The scan root is the current directory or the one given to the command (C9). A recursive `**/.tasks` search at any depth finds the projects (README.md, "Decisions so far"), nested ones (submodules, vendored copies) included. Hidden directories and `node_modules` are skipped: installed dependencies can carry their own `.tasks/`, and they are not the user's projects. A directory whose name holds a tab or a line break is skipped too, because it would split a line of the `list` and `projects` text (pv.md, "CLI and plugin integration") |
| FR1.2 | Name each project | DP1.2 | The directory name, unless an optional name source recognizes the directory. Today's one source, the git adapter, reads the origin remote from git's files and gives a qualified name, `namespace/name`, with the remote's owner as the namespace (ADR 0004) |
| FR1.3 | Keep every project apart | DP1.3 | Each project is its own entry, identified by its path relative to the scan root. Projects can share a name (data.md, "Snapshot (server → client)"). Each task records its project |
| FR1.4 | Read every task of every project | DP1.4 | Glob `.tasks/*-*.md`; `yaml` + zod for the front matter; mdast for the title and sections |
| FR1.5 | Never fail on bad data | DP1.5 | Typed per-task and per-project `problems` lists (data.md). A name source that cannot read its files recognizes nothing, so the project keeps its directory name. The scan never raises for content errors |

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
| FR2.1 | Parse a reference | DP2.1 | Ref grammar `T<id>` / `name#T<id>` / `namespace/name#T<id>`, relative to the referring project (data.md) |
| FR2.2 | Resolve a ref to a task, or say why not | DP2.2 | Map `projectKey#id → task`; the result is `open`, `missing` or `no-project` |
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
| FR3.1 | Tell whether a task can start | DP3.1 | `planning`, the task's planning status (data.md, "Derived attributes") |
| FR3.2 | Place each task in dependency order | DP3.2 | `stratum`, the task's place in dependency order (data.md, "Derived attributes") |
| FR3.3 | Order tasks for planning | DP3.3 | `rank`, the task's position in planning order (data.md, "Derived attributes") |
| FR3.4 | Know which tasks relate to a given one | DP3.4 | `related`, the tasks up and down the chain from one task (data.md, "Derived attributes") |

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
| FR4.1 | Choose the view | DP4.1 | Route: `/` (List), `/strata`, `/t/<project path>/<id>` (Task view) |
| FR4.2 | Choose which projects are shown | DP4.2 | A `Visibility` union (all, except, only) from the `show=`/`hide=` params, naming projects by path (ui.md, "Visibility") |
| FR4.3 | Filter by status, tags, umbrellas, ready | DP4.3 | The `status=` param (a planning status, data.md), the `tag=` and `only=umbrellas` params, and a predicate built from them |
| FR4.4 | Find by text, or jump by ref | DP4.4 | `q=` param. If `q` parses as a ref (DP2.1) and resolves, Enter opens that task |
| FR4.5 | Choose the grouping | DP4.5 | `group=project\|umbrella` (List); Strata always has a lane per project, and `fold=<project path>`, repeated, folds lanes to their headings (ui.md, "Strata") |
| FR4.6 | Keep one focused task | DP4.6 | `sel=<project path>/<id>` param |

All of these are validated and defaulted by one typed schema (pv.md).
Default values are left out of the URL, so links stay short. The params are
independent of each other, so the matrix is **diagonal**, apart from FR4.4's
use of DP2.1, which is level 1's FR4←DP2.

### FR5 Arrange tasks → DP5 Arrangements

| FR | | DP | |
|---|---|---|---|
| FR5.1 | Show tasks as a grouped list | DP5.1 | Sections of rows in rank order, grouped by project or by umbrella. Under Group by Project, an umbrella's steps are nested beneath it |
| FR5.2 | Show tasks in dependency order | DP5.2 | One lane per project. Its rows are drawn as in the List and indented by `stratum × step`. Tasks on a cycle, or waiting on one, go in a final Cycle lane |
| FR5.3 | Show the focused task and its chain | DP5.3 | Each row gets an **emphasis level** from DP3.4 for `sel`: `selected` (tint and outline), `direct` (strong tint plus label "needed by / waits on selected"), `indirect` (light tint plus distance), or `none` |
| FR5.4 | Stay fast with hundreds of rows | DP5.4 | Row virtualization; derivations memoized per loaded snapshot, so a selection change does work in proportion to the shown rows and the selected task's relations, not to the whole scan |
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
| FR6.3 | Show its direct relations | DP6.3 | Two lists: *Depends on* (open deps) and *Blocks* (dependents). In the Task view, also the umbrella's other open steps. A "show unresolved refs" toggle lists `missing`/`no-project` deps |
| FR6.4 | Give long tasks room | DP6.4 | Two presentations of one component: side pane (`sel=`) and Task view (route `/t/…`); maximizing switches the route |
| FR6.5 | Act on the task outside the dashboard | DP6.5 | Copy ref. There is no Open in editor (README, "Decisions so far") |

The matrix is diagonal (**uncoupled**). FR6.2 and FR6.3 use DP2, which is
level 1's FR6←DP2.

### FR7 Adapt appearance → DP7 Theme system

| FR | | DP | |
|---|---|---|---|
| FR7.1 | Follow the system by default | DP7.1 | `auto` mode: tokens switch on `prefers-color-scheme` |
| FR7.2 | Let the user override | DP7.2 | Auto/Light/Dark switch in the header; it sets `data-theme` on `<html>` |
| FR7.3 | Remember the choice | DP7.3 | Per-browser local storage, read before first paint (no flash) by a blocking script in the page's head. The script is a file because the CSP allows no inline script (pv.md, "Server (security)"). If storage is unavailable, fall back to `auto` |
| FR7.4 | Switch every visual together | DP7.4 | Semantic CSS custom properties for every visual value. The list is `dashboard/src/web/styles/tokens.css` (ui.md, "Customizing the look"). Rule R2 bans raw visual values in components |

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

### FR8 Restyle with CSS → DP8 Styling contract

| FR | | DP | |
|---|---|---|---|
| FR8.1 | Change any visual value | DP8.1 | The DP7 tokens are a documented, stable list (ui.md, "Customizing the look") |
| FR8.2 | Target any part of the UI | DP8.2 | Every component carries `data-part="<name>"`, and its state is in data attributes and `aria-pressed` (ui.md, "Customizing the look"). The list of parts is documented |
| FR8.3 | Win over the app's styles without `!important` | DP8.3 | All app CSS is in `@layer app`; unlayered user CSS beats any layered rule |
| FR8.4 | Apply the user's CSS every time | DP8.4 | The server serves `$XDG_CONFIG_HOME/claude-tasks/dashboard.css` (default `~/.config/claude-tasks/dashboard.css`) as `/user.css`, read on each request, and the page links it last. A missing file is an empty stylesheet |

```
        8.1 8.2 8.3 8.4
FR8.1    X   .   .   .
FR8.2    .   X   .   .
FR8.3    .   .   X   .
FR8.4    .   .   X   X     decoupled
```

A user stylesheet can also define a whole theme of its own: tokens under
`[data-theme=<name>]`. The header switch offers Auto/Light/Dark only; a
custom theme is applied by the stylesheet's own selectors.

## Information axiom: choices made

Where several designs met the independence axiom, the one with less
information content was chosen:

| Choice | Rejected | Why the chosen one carries less information |
|---|---|---|
| No VCS dependency: VCS names only through optional name sources (ADR 0004; projects: README.md, "Decisions so far") | Deletion history for closed/unknown; git-based discovery, remotes and branches | One dep state fewer, no subprocesses, works under any VCS or none, no depth limit |
| Two dep lists in the pane | Neighbourhood graph | No layout, no edges, nothing to keep in sync with the list |
| One Strata layout | Rows and columns, with a toggle | One renderer and one set of tests |
| Resolution and derivation in one shared module | Separate server and client implementations | Each rule is written once (R4) |
| TypeScript everywhere on Node 26 | Python stdlib server + TS app | One language, one parser, one test runner; `json` can print resolved data |
| Whole snapshot to the client, derived there | Per-view server endpoints | One API call, one in-memory copy |
| Scan on page load, plus a Rescan button | Live updates (file watcher + server-sent events) | No watcher thread, no push channel, no version tracking, no reconciling a refresh with what the user is looking at |
| A user stylesheet over documented tokens and hooks, in the user config directory | Shipping several built-in themes; a settings UI for colors | One mechanism covers every change, and the app keeps a single token set to maintain |
| All view state in the URL | Component state plus local storage | Back/forward, links and reload/Rescan all keep the user's place with no extra mechanism |
