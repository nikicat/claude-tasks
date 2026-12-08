# Process variables

Each DP from fr-dp.md is realized by the PVs listed against it: code
modules, libraries, build steps and tests. The DP order is also the build
order (§ Milestones).

**TypeScript everywhere, on Node 26.** The server, the browser app, the
shared model and the tests are one TypeScript package with one test runner.
The scanner's parser and the resolver/derivation rules are written once and
used both by the browser and by the `json` command, so `json` can print a
resolved and derived snapshot for Claude.

## Layout

```
dashboard/
  package.json  package-lock.json  tsconfig.json  vite.config.ts  vitest.config.ts  stylelint.config.js
  src/
    model/              # pure, shared by server and browser
      paths.ts          # AbsolutePath, ProjectPath
      instant.ts        # Temporal.Instant <-> ISO string codec (ADR 0002)
      task.ts           # Task and its field schemas, status parsing
      project.ts        # Project and its problems
      snapshot.ts       # Snapshot: encode on the server, decode in the browser
      api.ts            # the API paths, for the server, the dev server and the browser
      project-name.ts   # project names (qualified or bare), namespaces and keys (PV1.2)
      task-file.ts      # the .tasks layout; file name, front matter, body (PV1.4)
      refs.ts           # task id and ref grammar (PV2.1)
      task-graph.ts     # TaskGraph schema: the resolved and derived view (PV2, PV3)
      resolve.ts        # project index, ref resolution, self-deps, duplicate ids (PV2)
      derive.ts         # buildTaskGraph: dependents, umbrellas, planning status, stratum, rank; related (PV3)
      graph.ts          # generic Digraph: components (Tarjan), layers, reachability
      filter.ts         # task filter and project visibility (PV4)
    server/             # Node only
      main.ts           # the command line
      task-list.ts      # the plain-text output of `list` and `projects`
      scan.ts           # project discovery down to the search depth, task files (PV1.1, PV1.3)
      file-cache.ts     # reads a file again only after it changes (§ Server (security))
      name-sources.ts   # optional name sources; the directory name otherwise (PV1.2)
      git-remote-name.ts  # the git adapter: origin remote from git's files (PV1.2)
      paths.ts          # AbsolutePath and ProjectPath from Node paths
      http.ts           # static files + /api/snapshot + /user.css, Host check
    web/                # browser only
      index.html        # runs public/theme.js, then links tokens, app CSS and /user.css
      main.tsx          # Temporal polyfill when missing, then the app
      app.tsx           # router: root route (loader, search schema), List and Strata routes (PV4)
      view-search.ts    # URL search params: one zod schema reads and writes them (PV4)
      use-view.ts       # board + view state -> visible, shown, highlight
      board.ts          # lookups and labels over one TaskGraph
      arrange.ts        # List sections and Strata lanes (PV5)
      emphasis.ts       # emphasis levels and labels for a selection (PV5.3)
      hotkeys.ts        # the page-wide keymap (ui.md, "Keyboard")
      row-nav.ts        # j/k/n moves through the rows
      listed-view.ts    # List and Strata, and the order of their rows (PV5)
      task-nav.ts       # open, maximize, step and copy the ref of the open task (PV6)
      markdown.ts       # remark plugins for the task body: ref links, no title (PV6)
      narrow-screen.ts  # whether the pane is a full-screen dialog (PV6)
      panel-width.ts    # the chosen widths of the rail and the pane, and their bounds from the tokens
      stored.ts         # a value kept in localStorage, read through its codec
      aria.ts           # helpers over React Aria's types
      text.ts           # English text for counts and errors
      snapshot-source.ts  # fetch, decode, resolve and derive
      rescan.ts         # reload the board, keep the view, report a failure (ui.md, "Layout")
      theme.ts          # the Auto/Light/Dark choice (PV7)
      public/theme.js   # applies the stored theme before first paint (PV7.3)
      last-view.ts      # last URL per scan root (localStorage)
      components/       # React components of the views and the frame (PV5–PV7)
      styles/tokens.css # every visual value; light-dark() colors (PV7.4)
      styles/app.css    # app CSS, @layer app, keyed on data-part (PV8)
  test/
    fixtures.ts         # builds fixture projects in temp dirs, git optional
    graphs.ts           # builds snapshots and task graphs in memory, for tests that need no files
  dist/                 # committed build output (PV-B)
    server.mjs          # bundled server, its libraries included
    web/                # bundled app
```

## DP → PV

| DP | PV (realization) |
|---|---|
| DP1 Scanner | `server/scan.ts`: an `fs.glob` for `**/.tasks` (directories only) that does not enter a directory below the search depth (ADR 0006), `readdir` of each `.tasks/`. `model/task-file.ts` reads a task with libraries rather than hand parsers: **yaml** for the front matter, checked by a **zod** schema; **mdast-util-from-markdown** with **micromark-extension-frontmatter** / **mdast-util-frontmatter** for the title, sections and `part of` refs (prose only, via **unist-util-visit**) |
| DP1.2 | `server/name-sources.ts` asks each `NameSource` in turn and falls back to the directory name. `server/git-remote-name.ts` is the one source: it reads the `remote "origin"` URL from the git config with **ini**, following a `.git` file and a worktree's `commondir`. No git command runs (ADR 0004) |
| DP1.3 | `scan.ts` emits one `Project` per `.tasks/` directory, identified by its `ProjectPath`, and each task records that path |
| DP2 Resolver | `model/refs.ts` (grammar) and `model/resolve.ts`: a `ProjectIndex` by path, key and task id resolves each ref in the referring project first, otherwise in every project with the key. Tasks are identified by `TaskLocator` (project and file), since one project may hold two files with one id |
| DP3 Derivations | `model/derive.ts`: `buildTaskGraph(snapshot)` returns the `TaskGraph` (dependents, umbrellas and steps, planning status, stratum, rank), and `Relations` answers `related` (DP3.4) for one task at a time. The web `Board` builds one `Relations` per loaded snapshot (DP5.4). The graph algorithms are generic, in `model/graph.ts` (Tarjan components, Kahn layering that leaves out cycles and what follows them, BFS reachability) |
| DP4 View state | **TanStack Router** with hash history and code-defined routes (`web/app.tsx`). The root route loads the board once per page load, and *Rescan* reloads it. `web/view-search.ts` holds the search params as one **zod** codec. `model/filter.ts` holds the task filter and the `Visibility` union |
| DP5 Arrangements | `web/arrange.ts` turns the shown tasks into List sections or Strata lanes. `ListView.tsx` and `StrataView.tsx` render them through `RowList.tsx`: one React Aria `GridList` in a `Virtualizer`, whose single selection is the URL's `sel`. The page-wide keymap is `web/hotkeys.ts`, and `web/row-nav.ts` moves the grid's focus |
| DP6 Task pane | `TaskPane.tsx`, with a side and a page variant that the route chooses. **react-markdown** + **remark-gfm** (raw HTML off) and our own small remark plugins (`web/markdown.ts`): one links task refs, one drops the title heading that the pane shows on its own. A modal dialog holds the pane on narrow screens |
| DP7 Theme system | `styles/tokens.css` (ui.md, "Customizing the look"). `ThemeSwitch.tsx` is a three-way toggle group. `web/theme.ts` keeps the choice, and `web/public/theme.js` applies it before first paint (fr-dp.md, DP7.3). `stylelint.config.js`, run by `npm run lint:css`, forbids raw visual values outside `tokens.css` (rule R2) |
| DP8 Styling contract | Every component sets `data-part` and its state attributes (rule R5), and the app's own CSS selects on them as ui.md, "Customizing the look" says, so the hooks cannot drift from what the app styles. A test opens each view with a task open, and checks that the main parts of each view are rendered (`views.test.tsx`). All app CSS is wrapped in `@layer app`. `server/http.ts` serves the user stylesheet as `/user.css` (FR8.4), and `index.html` links it last |

## Frontend stack

The UI is large: virtualized lists, typed URL state, keyboard navigation,
two arrangements, Markdown and theming. Plain JS would mean hand-rolling a
router, a store and a virtual list.

| Concern | Choice |
|---|---|
| Language | TypeScript, `strict`, `erasableSyntaxOnly` (so Node runs the sources directly in dev) |
| Framework | React 19 |
| Build / dev server | Vite. In dev, a Vite plugin answers the API paths (`model/api.ts`) with the server's own handler, so `SCAN_ROOT=… npm run dev` is the one command. Without `SCAN_ROOT`, it scans the current directory |
| Routing + URL state | TanStack Router + zod |
| Data fetching | TanStack Router loader (no separate cache library) |
| UI components | **React Aria Components** (§ UI components) |
| Markdown | react-markdown + remark-gfm |
| Styling | Plain CSS in `@layer app`, selecting on `data-part` and state attributes, plus tokens. No CSS Modules: the hooks the user styles are the ones the app styles |
| Tests | Vitest for everything: model, scanner (fixture projects), components (Testing Library) |

No graph or layout library is needed: Strata is rows with an indent.
Svelte 5 and Solid were considered. They're lighter, but their router and
component libraries are less mature, and bundle size doesn't matter on
localhost.

## UI components

The design needs these components:

| # | Need | Where |
|---|---|---|
| U1 | Segmented toggles | view, group, theme |
| U2 | Filter menus with multi-select | status, tags |
| U3 | Search field with suggestions and jump-to-ref | header |
| U4 | **Selectable, keyboard-navigable rows with sections, virtualized**, with one selected row driving the pane | List, Strata, rail. This is the core of FR5.3 and FR5.5 |
| U5 | Modal dialog / drawer | pane and rail on narrow screens |
| U6 | Tooltips | icon buttons |
| U7 | Toast | Rescan errors |
| U8 | Window splitter: drag, arrow keys, Home and End | the edges of the rail and the task pane |

How the candidates cover them (all unstyled and accessible; styling stays
ours, through tokens):

| Library (latest) | U1 | U2 | U3 | U4 | U5 | U6 | U7 | Missing pieces we'd build or add |
|---|---|---|---|---|---|---|---|---|
| radix-ui 1.8.1 | ✓ | ✓ | – | – | ✓ | ✓ | ✓ | Combobox (add cmdk 1.1.1); the whole row collection: roving focus, selection, typeahead, ARIA grid semantics, plus TanStack Virtual |
| @base-ui/react 1.9.0 | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | The row collection, as above |
| **react-aria-components 1.23.0** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | The window splitter (U8), built from react-aria's move, hover and focus hooks. `GridList` (sections, single selection, keyboard, typeahead) with `Virtualizer` covers U4 |
| shadcn 4.23.1 | | | | | | | | Not a library: copy-in styled components on Radix or Base UI plus Tailwind. That would replace our token CSS, and adds nothing for U4 |

**Chosen: React Aria Components** (review rev 8). U4 is the hardest and most central
piece. It is the only option where that piece comes ready-made and tested
for accessibility. It also replaces TanStack Virtual and hand-written
roving focus, which means fewer parts (information axiom). Its trade-offs:
a render-prop API that is wordier than Radix, and a larger bundle, which
doesn't matter on localhost.

## Versions

These are the latest releases as of 2026-12-02. They are pinned exactly in
`package.json` with a committed lockfile. Upgrades are deliberate commits
that rebuild `dist/`.

| Package | Version | Note |
|---|---|---|
| Node | 26.14.0 LTS | `engines: ">=26"` for users; dev and CI on the latest 26.x. Ships `Temporal` (ADR 0002) |
| typescript | 7.0.2 | Native (Go) compiler; used only for `tsc --noEmit` type checks. Vite and Node transpile |
| @types/node | 26.6.11 | |
| react, react-dom | 19.3.1 | plus @types/react 19.3.3 and @types/react-dom 19.3.0 |
| vite | 8.4.1 | Rolldown-based; builds both `dist/web/` and `dist/server.mjs` |
| @vitejs/plugin-react | 6.3.1 | |
| @tanstack/react-router | 1.170.46 | routes are defined in code, so no router plugin |
| temporal-polyfill | 1.0.9 | `Temporal` in a browser that lacks it (ADR 0002) |
| zod | 4.6.7 | task front-matter schema; search-param schema |
| yaml | 2.9.1 | task front matter |
| mdast-util-from-markdown | 2.1.0 | plus micromark-extension-frontmatter 2.0.0, mdast-util-frontmatter 2.0.1, mdast-util-to-string 4.0.0, unist-util-visit 5.2.0, @types/mdast 4.0.4 |
| ini | 7.0.0 | the git adapter's config reader (origin URL); plus @types/ini 4.1.1 |
| react-aria-components | 1.23.0 | all UI primitives, including the row collections (§ UI components) |
| react-aria | 3.54.0 | the hooks under react-aria-components, used for the splitters (U8). Kept at the version that react-aria-components 1.23.0 pins, so only one copy is installed |
| react-markdown | 10.1.0 | plus remark-gfm 4.0.1 and mdast-util-find-and-replace 3.0.5, for the task pane's body |
| vitest | 5.1.2 | plus @testing-library/react 16.3.3, @testing-library/user-event 14.6.14 and jsdom 31.0.1 for the component tests |
| stylelint | 18.2.0 | the lint for rule R2 (DP7) |

## Build and distribution (PV-B)

- Users get the prebuilt `dashboard/dist/`, which is committed (C5). They
  need only `node` ≥ 26, with no `npm install`: `server.mjs` has its
  libraries bundled in.
- Contributors commit the rebuilt `dist/` with the sources. The steps
  are in the README's Dashboard section.
- CI rebuilds and fails if `dist/` differs from the committed copy.

## Server (security)

- Binds `127.0.0.1` on a free port, or `--port`.
- Rejects requests whose `Host` isn't `127.0.0.1:<port>` or
  `localhost:<port>` (DNS-rebinding guard).
- Serves static files only from a map of `dist/web/` built at startup. It
  never joins request paths onto the filesystem.
- `/api/snapshot` runs a fresh scan on every request. A task file whose
  modification time and size are unchanged since the last scan is not read
  again. The same holds for the file a project's name comes from, such as the
  git config for the git adapter.
- Has no write endpoints (C1): anything but `GET` and `HEAD` gets 405. Runs no
  subprocesses.
- Sends `Content-Security-Policy: default-src 'self'` (inline styles allowed,
  for React Aria's layout). The browser app sets zod to `jitless`, so zod
  does not probe for `eval`.

## CLI and plugin integration

```sh
node dashboard/dist/server.mjs [--port N] [DIR]   # serves DIR (default: the cwd) and prints the URL
node dashboard/dist/server.mjs json [DIR]         # the TaskGraph (resolved + derived) to stdout
node dashboard/dist/server.mjs list [DIR]         # one tab-separated line per task, in rank order
node dashboard/dist/server.mjs projects [DIR]     # the path and name of each project, open tasks or not
# Each takes --depth N|any: how many levels below DIR a project may sit (ADR 0006).
```

The tasks skill reads `list` and `projects`. Their lines are plain text, so
that the skill needs no JSON tool such as `jq`. The skill reads their columns
by position. `server/skill-columns.test.ts` checks the skill's commands
against the headers. It also checks that the skill decodes the paths as `list`
encodes them. The scan skips the directories whose names would split a line,
and reports such task files as problems (fr-dp.md, DP1.1, and data.md,
"Input"). So `list` and `projects` print one line per task or project.

The plugin gets a `/tasks:dashboard [dir]` slash command, and the skill a
"Dashboard" operation that points to it. It starts the server in the
background on the session's working directory, or on `dir`, and prints the
URL. There is no shell command on `PATH`.

When `DIR` holds a single project, refs to other projects resolve to
`no-project`. To see cross-project deps resolved, run it from a directory above
those projects.

## Tests (Vitest)

| PV | Covers |
|---|---|
| PV-T1 `src/server/*.test.ts` | Fixture projects built in temp dirs (`test/fixtures.ts`), with git only where a test needs it: projects at each depth without a VCS, a project below the search depth that is not found, a nested project (submodule), names from the git adapter (clone, worktree, broken `.git`), malformed files, legacy `0007` ids, duplicate ids, a non-task `README.md`. Asserts the snapshot. `src/model/snapshot.test.ts` round-trips it through `encode`, JSON and `decode`. The text of `list` and `projects`, and the skill's commands that read it, are checked on graphs built in memory (`test/graphs.ts`) |
| PV-T2 `src/model/*.test.ts` | Parsing, ref forms (relative namespace), dep states, dependents, umbrellas and primary umbrella, planning status, strata (chains, diamonds, cycles, self-deps), rank, related (direction, distance) |
| PV-T3 `src/web/**/*.test.ts` and `*.test.tsx` | List sections and Strata lanes (`arrange`), ref labels (`board`), emphasis levels, the keymap (`hotkeys`) and the URL codec (`view-search`). The views render emphasis in List and Strata, select through the URL, and render the parts that DP8's test checks. The pane shows the relations, links refs in prose but not in code (`markdown`), renders no raw HTML from a body containing `<script>`, and maximizes through the route. The theme switch sets `data-theme` and persists it, and the stored theme is applied before the app loads. Rescan keeps the URL, and an unreachable server leaves the last board and a toast. That a user stylesheet rule beats an app rule without `!important` is checked by hand in a browser, because jsdom has no cascade layers |
| PV-T4 CI | `tsc --noEmit`, `vitest run`, stylelint, `npm run build` and the `dist/` drift check |

## Milestones (in DP order)

1. PV1 + PV-T1/T2 (parse): package scaffold, `model/task-file.ts`,
   `server/scan.ts`, `json` command (raw).
2. PV2–PV3 + PV-T2: resolver and derivations; `json` prints the resolved and
   derived snapshot.
3. PV4–PV5: app shell, URL state, List view, filters, Strata view, emphasis.
4. PV6: task pane and Task view.
5. PV7: theme switch (tokens exist from milestone 3). Rescan button.
6. Slash command, skill and README, `dist/`, release.
