# Process variables

Each DP from fr-dp.md is realized by the PVs listed against it: code
modules, libraries, build steps and tests.

**One TypeScript package.** The server, the browser app, the shared model and
the tests are one TypeScript package with one test runner. The parser and the
resolution and derivation rules are written once, in `src/model/`, and both the
browser and the server's commands use them.

## Layout

`dashboard/` holds the package. Its directories:

- `src/model/` is pure code, shared by the server and the browser.
- `src/server/` runs only in Node.
- `src/web/` runs only in the browser.
- `test/` builds the fixture projects and graphs that tests share.
- `dist/` is the committed build output (§ Build and distribution).

The DP → PV table names the modules that realize each DP.

## DP → PV

| DP | PV (realization) |
|---|---|
| DP1 Scanner | `server/scan.ts`: an `fs.glob` for `**/.tasks` (directories only) that does not enter a directory below the search depth (ADR 0006), `readdir` of each `.tasks/`. `model/task-file.ts` reads a task with libraries rather than hand parsers: **yaml** for the front matter, checked by a **zod** schema; **mdast-util-from-markdown** with **micromark-extension-frontmatter** / **mdast-util-frontmatter** for the title, sections and `part of` refs (via **unist-util-visit**) |
| DP1.2 | `server/name-sources.ts` asks each `NameSource` in turn and falls back to the directory name. `server/git-remote-name.ts` is the one source: it reads the `remote "origin"` URL from the git config with **ini**, following a `.git` file and a worktree's `commondir`. No git command runs (ADR 0004) |
| DP1.3 | `scan.ts` emits one `Project` per `.tasks/` directory, identified by its `ProjectPath`, and each task records that path |
| DP2 Resolver | `model/refs.ts` (grammar) and `model/resolve.ts` (data.md, "Resolution"). Tasks are identified by `TaskLocator` (project and file), since one project may hold two files with one id |
| DP3 Derivations | `model/derive.ts`: `buildTaskGraph(snapshot)` returns the `TaskGraph`, and `Relations` answers `related` (DP3.4) for one task at a time (data.md, "Derived attributes"). The web `Board` builds one `Relations` per loaded snapshot (DP5.4). The graph algorithms are generic, in `model/graph.ts` |
| DP4 View state | **TanStack Router** with hash history and code-defined routes (`web/app.tsx`). The root route loads the board once per page load, and *Rescan* reloads it. `web/view-search.ts` holds the search params as one **zod** codec. `model/filter.ts` holds the task filter and the `Visibility` union |
| DP5 Arrangements | `web/arrange.ts` turns the shown tasks into List sections or Strata lanes. `ListView.tsx` and `StrataView.tsx` render them through `RowList.tsx`: one React Aria `GridList` in a `Virtualizer`, whose single selection is the URL's `sel`. The page-wide keymap is `web/hotkeys.ts`, and `web/row-nav.ts` moves the grid's focus |
| DP6 Task pane | `TaskPane.tsx`, with a side and a page variant that the route chooses. **react-markdown** + **remark-gfm** (raw HTML off) and our own small remark plugins (`web/markdown.ts`): one links task refs, one drops the title heading that the pane shows on its own. A modal dialog holds the pane on narrow screens |
| DP7 Theme system | `styles/tokens.css` (ui.md, "Customizing the look"). `ThemeSwitch.tsx` is a three-way toggle group. `web/theme.ts` keeps the choice, and `web/public/theme.js` applies it (fr-dp.md, DP7.3). `stylelint.config.js`, run by `npm run lint:css`, forbids raw visual values outside `tokens.css` (fr-dp.md, R2) |
| DP8 Styling contract | Every component sets `data-part` and its state attributes (fr-dp.md, R5), and `styles/app.css` selects on them (see "Frontend stack", Styling). A test opens each view with a task open, and checks that the main parts of each view are rendered (`views.test.tsx`). `server/http.ts` serves the user stylesheet as `/user.css` (ui.md, "Customizing the look"), and `index.html` links it |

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

**Chosen: React Aria Components.** U4 is the hardest and most central piece.
It is the only option where that piece comes ready-made and tested for
accessibility. It also replaces TanStack Virtual and hand-written
roving focus, which means fewer parts (information axiom). Its trade-offs:
a render-prop API that is wordier than Radix, and a larger bundle, which
doesn't matter on localhost.

## Dependencies

`dashboard/package.json` lists the dependencies and the supported `node`. Each
version is pinned exactly, and the lockfile is committed. An upgrade is a
deliberate commit that also rebuilds `dist/`. Some choices are not visible in
`package.json`:

- TypeScript only type-checks (`tsc --noEmit`). Vite and Node transpile.
- `react-aria` is kept at the version that `react-aria-components` pins, so
  only one copy is installed.
- Node ships `Temporal`, and `temporal-polyfill` adds it to a browser that
  lacks it (ADR 0002).
- Routes are defined in code, so the router needs no plugin.

## Build and distribution (PV-B)

Users run the committed `dist/` (C5). Vite builds both `dist/web/` and
`dist/server.mjs`, and bundles the server's libraries into `server.mjs`.
Contributors rebuild `dist/` and commit it with the sources, as the README's
Dashboard section says.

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
- Sends a Content-Security-Policy that allows no inline script and no outside
  origin. Inline styles are allowed, for React Aria's layout. The header is in
  `server/http.ts`. The browser app sets zod to `jitless`, so zod does not
  probe for `eval`.

## CLI and plugin integration

The server serves the dashboard. Its `json`, `list` and `projects` commands
print the task graph, the task list and the project list instead.
`node dashboard/dist/server.mjs --help` lists the commands and their options.

The tasks skill reads `list` and `projects`. Their lines are plain text, so
that the skill needs no JSON tool such as `jq`. The skill reads their columns
by position. `server/skill-columns.test.ts` checks the skill's commands
against the headers. It also checks that the skill decodes the paths as `list`
encodes them. A tab or a line break in a name would split a line, so a
directory or task file whose name holds one never reaches the `list` or
`projects` text. The project search skips such a directory, and the scanner
reports such a task file as a problem (data.md, "Input").

The plugin's launcher is the `/tasks:dashboard` slash command
(`commands/dashboard.md`), and the skill points to it. There is no shell
command on `PATH`.

## Tests (Vitest)

- PV-T1, the server: fixture projects built in temp dirs, with git only where
  a test needs it (`test/fixtures.ts`). The text of `list` and `projects` is
  checked on graphs built in memory (`test/graphs.ts`).
- PV-T2, the model: unit tests of the pure rules.
- PV-T3, the browser app: components with Testing Library, in jsdom. One check
  is done by hand in a browser, because jsdom has no cascade layers. It checks
  that a user stylesheet rule beats an app rule without `!important`.
- PV-T4, CI: the checks in `.github/workflows/dashboard.yml`.

