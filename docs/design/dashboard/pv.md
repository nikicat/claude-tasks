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
  package.json  package-lock.json  tsconfig.json  vite.config.ts
  src/
    model/              # pure, shared by server and browser
      paths.ts          # AbsolutePath, ProjectPath
      instant.ts        # Temporal.Instant <-> ISO string codec (ADR 0002)
      task.ts           # Task and its field schemas, status parsing
      project.ts        # Project and its problems
      snapshot.ts       # Snapshot: encode on the server, decode in the browser
      project-name.ts   # project names (qualified or bare), namespaces and keys (PV1.2)
      task-file.ts      # the .tasks layout; file name, front matter, body (PV1.4)
      refs.ts           # task id and ref grammar (PV2.1)
      resolve.ts        # index, dep states, dependents, umbrellas (PV2)
      derive.ts         # ready, strata, rank, related (PV3)
      filter.ts         # view-state predicate (PV4)
    server/             # Node only
      main.ts           # CLI: [DIR] | json [DIR]
      scan.ts           # recursive project discovery, task files (PV1.1, PV1.3)
      name-sources.ts   # optional name sources; the directory name otherwise (PV1.2)
      git-remote-name.ts  # the git adapter: origin remote from git's files (PV1.2)
      paths.ts          # AbsolutePath and ProjectPath from Node paths
      http.ts           # static files + /api/snapshot, Host check
    web/                # browser only
      index.html        # inline theme bootstrap script (PV7.3)
      main.tsx
      routes/           # route tree + search-param schema (PV4)
      components/       # TaskRow, StrataRow, Lane, GroupSection, FilterBar, Rail,
                        # TaskPane, DepList, Markdown, ThemeSwitch (PV5–PV7)
      styles/tokens.css # semantic tokens per theme (PV7.4)
  test/
    fixtures.ts         # builds fixture projects in temp dirs, git optional
  dist/                 # committed build output (PV-B)
    server.mjs          # bundled server, its libraries included
    web/                # bundled app
```

## DP → PV

| DP | PV (realization) |
|---|---|
| DP1 Scanner | `server/scan.ts`: a recursive `fs.glob` for `**/.tasks` (directories only), `readdir` of each `.tasks/`. `model/task-file.ts` reads a task with libraries rather than hand parsers: **yaml** for the front matter, checked by a **zod** schema; **mdast-util-from-markdown** with **micromark-extension-frontmatter** / **mdast-util-frontmatter** for the title, sections and `part of` refs (prose only, via **unist-util-visit**) |
| DP1.2 | `server/name-sources.ts` asks each `NameSource` in turn and falls back to the directory name. `server/git-remote-name.ts` is the one source: it reads the `remote "origin"` URL from the git config with **ini**, following a `.git` file and a worktree's `commondir`. No git command runs (ADR 0004) |
| DP1.3 | `scan.ts` emits one `Project` per `.tasks/` directory, identified by its `ProjectPath`, and each task records that path |
| DP2 Resolver | `model/refs.ts` (grammar, parse, format, shortest form) and `model/resolve.ts` (index, dep states, reverse edges, umbrellas, primary umbrella) |
| DP3 Derivations | `model/derive.ts`: `ready`, `strata` (memoized DFS + Tarjan SCC), `rank`, `related` (BFS). All are pure, take the resolved graph, and are memoized per loaded snapshot |
| DP4 View state | **TanStack Router** with hash history. Its root-route loader fetches `/api/snapshot`. *Rescan* (header button, `r`) re-runs the loader and keeps the URL state. `routes/search.ts` defines the search params as a **zod** schema (validation, defaults, stripping defaults out of the URL). `model/filter.ts` builds the predicate, including the `Visibility` union (ui.md, "Visibility") |
| DP5 Arrangements | `ListView.tsx` and `StrataView.tsx`, both rendering a selectable, keyboard-navigable, virtualized collection of rows with an `emphasis` prop (see § UI components) |
| DP6 Task pane | `TaskPane.tsx`, which takes `variant="side" \| "page"`. **react-markdown** + **remark-gfm** (raw HTML off) and our own small `remark-task-refs` plugin. A modal dialog holds the pane on narrow screens |
| DP7 Theme system | `styles/tokens.css`: `:root` holds the light tokens, `[data-theme=dark]` the dark ones, and `@media (prefers-color-scheme: dark)` applies dark under `:root:not([data-theme=light])`. `ThemeSwitch.tsx` is a three-way toggle group. A 6-line inline script in `index.html` applies the stored choice before first paint. Stylelint forbids raw visual values outside `tokens.css` (rule R2) |
| DP8 Styling contract | Every component sets `data-part` and its state attributes (rule R5); a test renders each view and checks that every documented part appears. All app CSS is wrapped in `@layer app` (Vite build). `server/http.ts` serves `/user.css` from `$XDG_CONFIG_HOME/claude-tasks/dashboard.css` (empty when missing), and `index.html` links it last |

## Frontend stack

The UI is large: virtualized lists, typed URL state, keyboard navigation,
two arrangements, Markdown and theming. Plain JS would mean hand-rolling a
router, a store and a virtual list.

| Concern | Choice |
|---|---|
| Language | TypeScript, `strict`, `erasableSyntaxOnly` (so Node runs the sources directly in dev) |
| Framework | React 19 |
| Build / dev server | Vite. In dev it proxies `/api` to `node --watch src/server/main.ts` |
| Routing + URL state | TanStack Router + zod |
| Data fetching | TanStack Router loader (no separate cache library) |
| UI components | **React Aria Components** (§ UI components) |
| Markdown | react-markdown + remark-gfm |
| Styling | CSS Modules + CSS variables (tokens) |
| Tests | Vitest for everything: model, scanner (fixture projects), components (Testing Library) |

No graph or layout library is needed: Strata is rows with an indent.
Svelte 5 and Solid were considered. They're lighter, but their router and
component libraries are less mature, and bundle size doesn't matter on
localhost.

## UI components

The design needs these components:

| # | Need | Where |
|---|---|---|
| U1 | Segmented toggles | view, group, lanes, theme |
| U2 | Filter menus with multi-select | status, tags |
| U3 | Search field with suggestions and jump-to-ref | header |
| U4 | **Selectable, keyboard-navigable rows with sections, virtualized**, with one selected row driving the pane | List, Strata, rail. This is the core of FR5.3 and FR5.5 |
| U5 | Modal dialog / drawer | pane and rail on narrow screens |
| U6 | Tooltips | icon buttons |
| U7 | Toast | Rescan errors |

How the candidates cover them (all unstyled and accessible; styling stays
ours, through tokens):

| Library (latest) | U1 | U2 | U3 | U4 | U5 | U6 | U7 | Missing pieces we'd build or add |
|---|---|---|---|---|---|---|---|---|
| radix-ui 1.8.1 | ✓ | ✓ | – | – | ✓ | ✓ | ✓ | Combobox (add cmdk 1.1.1); the whole row collection: roving focus, selection, typeahead, ARIA grid semantics, plus TanStack Virtual |
| @base-ui/react 1.9.0 | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | The row collection, as above |
| **react-aria-components 1.23.0** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | None. `GridList` (sections, single selection, keyboard, typeahead) with `Virtualizer` covers U4 |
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
| react, react-dom | 19.3.1 | plus @types/react 19.3.3 |
| vite | 8.4.1 | Rolldown-based; builds both `dist/web/` and `dist/server.mjs` |
| @vitejs/plugin-react | 6.3.1 | |
| @tanstack/react-router | 1.170.46 | plus @tanstack/router-plugin 1.170.0 (file routes, code splitting) |
| zod | 4.6.7 | task front-matter schema; search-param schema |
| yaml | 2.9.1 | task front matter |
| mdast-util-from-markdown | 2.1.0 | plus micromark-extension-frontmatter 2.0.0, mdast-util-frontmatter 2.0.1, mdast-util-to-string 4.0.0, unist-util-visit 5.2.0, @types/mdast 4.0.4 |
| ini | 7.0.0 | the git adapter's config reader (origin URL); plus @types/ini 4.1.1 |
| react-aria-components | 1.23.0 | all UI primitives, including the row collections (§ UI components) |
| react-markdown | 10.1.0 | plus remark-gfm 4.0.1 |
| vitest | 5.1.2 | plus @testing-library/react 16.3.3 |
| stylelint | 18.2.0 | rule R2: no raw visual values outside `tokens.css` |

## Build and distribution (PV-B)

- Users get the prebuilt `dashboard/dist/`, which is committed (C5). They
  need only `node` ≥ 26, with no `npm install`: `server.mjs` has its
  libraries bundled in.
- Contributors run `npm ci && npm run build` in `dashboard/` before a
  release.
- CI rebuilds and fails if `dist/` differs from the committed copy.

## Server (security)

- Binds `127.0.0.1` on a free port, or `--port`.
- Rejects requests whose `Host` isn't `127.0.0.1:<port>` or
  `localhost:<port>` (DNS-rebinding guard).
- Serves static files only from a map of `dist/web/` built at startup. It
  never joins request paths onto the filesystem.
- `/api/snapshot` runs a fresh scan on every request.
- Has no write endpoints (C1). Runs no subprocesses.

## CLI and plugin integration

```sh
node dashboard/dist/server.mjs [DIR]        # DIR defaults to the cwd; opens the browser
node dashboard/dist/server.mjs json [DIR]   # resolved + derived snapshot to stdout
```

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
| PV-T1 `src/server/*.test.ts` | Fixture projects built in temp dirs (`test/fixtures.ts`), with git only where a test needs it: projects at any depth without a VCS, a nested project (submodule), names from the git adapter (clone, worktree, broken `.git`), malformed files, legacy `0007` ids, duplicate ids, a non-task `README.md`. Asserts the snapshot. `src/model/snapshot.test.ts` round-trips it through `encode`, JSON and `decode` |
| PV-T2 `src/model/*.test.ts` | Parsing, ref forms (relative namespace), dep states, dependents, umbrellas and primary umbrella, ready, strata (chains, diamonds, cycles, self-deps), rank, related (direction, distance) |
| PV-T3 `src/web/**/*.test.tsx` | Emphasis levels render in List and Strata; keyboard selection; the theme switch sets `data-theme` and persists it; every documented `data-part` renders, and a user stylesheet rule beats an app rule without `!important`; the pane renders no raw HTML from a body containing `<script>` |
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
