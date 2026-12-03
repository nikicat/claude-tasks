# UI

Mockups: <https://claude.ai/artifact/KGk1GfX8VHPUTQJ4RbKmHQ>. Artboards:
1 List · 2 Task view · 3 Strata with a task selected · 4 Strata, dark.

## Layout

All views share one frame:

```
┌ header: logo · List|Strata · search / jump · Auto|Light|Dark · scanned ⟳ ──┐
├ rail ──────┬ main ───────────────────────────────┬ task pane ─────────────┤
│ projects   │ toolbar: filters · group/lanes      │ ref · actions          │
│ quick      │ rows …                              │ title · status · tags  │
│ filters    │                                     │ Depends on / Blocks    │
│ tags       │                                     │ body sections          │
└────────────┴─────────────────────────────────────┴────────────────────────┘
```

- **Header, right:** the time of the last scan and a **Rescan** button (`r`).
  Rescan reloads the snapshot and keeps the view, filters, selection and
  scroll position. Reloading the page does the same. There are no live
  updates.
- **Rail:** the projects under the heading *Projects*, with open counts and
  an eye toggle on each (see "Projects"), quick filters (*Ready to start*,
  *Umbrellas*) and tags. Each entry is a filter shortcut.
- **Task pane:** open when `sel` is set. It closes with ✕ or `Esc`, and
  maximizes into the Task view.
- **Narrow screens** (< 900 px): the rail becomes a menu button, and the pane
  becomes a full-screen dialog.

## Views

### List (`/`)

Rows grouped by **Project** (default), **Umbrella** or **None**, in planning
rank (data.md). A row shows:
- status shape
- id
- title
- tags
- `waits on N` / `blocks N`: open relations only

Umbrella rows say `N steps open`. Under Group by Project, the umbrella's steps
are nested beneath it, with project-qualified ids.

A task that is a step of two umbrellas appears **once**: under its first
`part of` umbrella (in body order), with an `also part of <ref>` note. The
same rule applies to Group by Umbrella in List and to umbrella lanes in
Strata.

### Strata (`/strata`)

One line per task, grouped into **lanes** by Project (default), Umbrella or
None. Within a lane, rows go by stratum, then rank. The task is a bar
holding the status shape, id, title and `after <ref>` (its open deps). The
bar's left edge is indented `stratum × 40 px` and may run past later strata.
A scale (`0 1 2 3 … stratum →`) and faint guides mark each stratum's start.
Tasks in a dependency cycle go in a final **Cycle** lane with a warning.

### Task view (`/t/<project path>/<id>`)

The pane maximized into the main area:
- **Left column:** the body at a readable width.
- **Right column:** *Depends on*, *Blocks*, and the umbrella's other open
  steps.

"Back to list" returns to the previous view with its state, and
`[`/`]` step through that view's rows.

## Projects

A project is a directory that holds `.tasks/`, found at any depth under the
scan root (ADR 0004). It is identified by its path relative to the root and
named by its directory, or by an optional name source such as the git adapter
(data.md). Several projects can share a name, such as a clone and its
worktree.

- **Rail:** one row per project under the heading *Projects*, labelled by its
  name. When several projects share a name, each label adds its path.
- **Grouping:** List grouped by project and Strata with lanes by project make
  one group per project, labelled as in the rail.

### Visibility

One mechanism decides which projects' tasks are shown, and its whole state is
in the URL, like every other part of a view (fr-dp.md, DP4).

```ts
type Visibility =
  | { kind: 'all' }                              // default: no parameter
  | { kind: 'except'; hidden: ProjectPath[] }    // ?hide=…&hide=…
  | { kind: 'only';   shown:  ProjectPath[] }    // ?show=…&show=…
```

- **Naming.** A project is named in the URL by its path relative to the scan root
  (`svc-symbiosis-api-pr262`, `perp-deploy/vendor/perpbot`, `.` for the root
  itself), as the snapshot gives it (data.md). Each path is its own parameter,
  so a path with a comma needs no escaping beyond URL encoding. `show` and
  `hide` never appear together.
- **The two modes differ for projects that appear later**, such as a new
  worktree after a Rescan. With `hide` ("all except these") it is shown, which
  suits removing noise such as a vendored copy. With `show` ("only these") it
  stays out, which suits looking at one project.
- **Rail actions.** Each one changes the URL, so Back undoes it:

  | Action | Result |
  |---|---|
  | Click a row | `show=<that project>`: the single-project view |
  | Ctrl/⌘-click a row | adds it to `show`, or removes it |
  | Eye toggle in `all` or `except` mode | adds it to `hide`, or removes it |
  | Eye toggle in `only` mode | adds it to `show`, or removes it |
  | *All projects*, or `Esc` in the rail | back to `all` |

- **Shown state.** A row outside the visible set stays in the rail, dimmed,
  with its counts. While anything is filtered, the header says "3 of 46
  projects · Reset".
- **Persistence.** The URL is the only state. The browser remembers the last
  URL per scan root (`localStorage`), and opening the dashboard without a hash
  restores it. So a hidden vendored copy stays hidden across restarts, and a
  bookmark captures the exact view.
- **A path in the URL that no longer exists** (a removed worktree) is ignored.
  A chip says "1 project in this view no longer exists · Remove".
- **Chains stay whole.** Visibility narrows what is shown, like any filter
  (rule R1), and derivations still use every task. A related task in a
  project that isn't visible still appears in the pane's *Depends on* and
  *Blocks* lists, dimmed and marked *not visible*, and counts in the legend's
  "related hidden" number. A ref link to such a task opens it in the pane
  without changing visibility.

## Selection and highlighting

This works the same in **List and Strata** (FR5.3, FR6).

1. **Select:** clicking a row (or `Enter` on the focused row) sets
   `sel=<ref>`. The pane opens, or switches to that task, without changing
   scroll position.
2. **Highlight:** every row is given an emphasis level from the related set
   (data.md, *related*):

   | Level | Rows | Look |
   |---|---|---|
   | selected | the task | 2 px accent ring on its bar |
   | direct | open deps and dependents at distance 1 | strong tint, plus a label: `needed by selected` / `waits on selected` |
   | indirect | everything further up or down the chain | light tint, plus a label: `N steps before/after selected` |
   | none | the rest | normal |

   A legend above the rows explains the levels and offers *Clear
   selection* (`Esc`).
3. **Re-select:** clicking a highlighted row makes it the selected one.
   Highlighting follows, and Back returns to the previous selection, since
   `sel` lives in the URL history.
4. **Filters and hiding:** highlighting covers only rows that are shown.
   Related tasks hidden by filters or in a project that isn't visible are counted
   in the legend ("+2 related hidden"), so the chain is never silently cut.
5. **Pane:** the *Depends on* and *Blocks* lists in the pane match the
   *direct* rows. Clicking one selects it, as in step 3.

In List, the same emphasis applies to rows in every group, including the
nested umbrella steps. A related task can appear in another project's group
far down the list, so the legend gives the count and a *next related* key
(`n`) jumps between highlighted rows.

## Theme

- The header has a three-way switch: **Auto** (half-filled circle icon plus
  the word "Auto"), **Light** (sun) and **Dark** (moon). Light and Dark are
  icon-only, with `aria-label` and a tooltip.
- **Auto is the default.** It follows `prefers-color-scheme` and switches
  live when the OS does.
- The choice is stored per browser (`localStorage`), applied before first
  paint, and not put in the URL. A shared link doesn't force your theme on
  someone else.
- Both themes use the same semantic tokens. Status shapes keep their forms
  in dark mode, and colors are re-picked for 4.5:1 text contrast on the dark
  surfaces (artboard 4).

## Customizing the look

The look is fully customizable with CSS, as in VS Code (CN9, FR8). The app
keeps a styling contract that a user stylesheet can rely on.

- **User stylesheet:** `$XDG_CONFIG_HOME/claude-tasks/dashboard.css`
  (default `~/.config/claude-tasks/dashboard.css`). It applies to every scan,
  is read again on every page load, and is linked after the app's CSS. A
  missing file changes nothing.
- **Tokens:** every visual value is a CSS custom property on `:root`, with
  dark values under `[data-theme=dark]`. That covers colors (surfaces, text,
  borders, the accent, each status and each emphasis level), fonts and sizes,
  spacing, radii and shadows. Overriding a token restyles every part that
  uses it. The token list is part of the contract and is documented with the
  app.
- **Parts and states:** every component carries `data-part`. Examples are
  `rail`, `rail-row`, `task-row`, `strata-bar`, `lane`, `group-header`,
  `pane`, `dep-list`, `chip`, `status-icon`, `header` and `theme-switch`. State
  is in data attributes: `data-status`, `data-emphasis`, `data-selected`,
  `data-visible`, plus React Aria's own (`data-focused`, `data-hovered`, …).
  Class names are internal and can change.
- **Precedence:** all app CSS is in `@layer app`, so any rule in the user
  stylesheet wins without `!important`.
- **Themes:** a user stylesheet can define its own theme as tokens under
  `[data-theme=<name>]` and select it with its own rules. The header switch
  keeps Auto/Light/Dark.

```css
/* ~/.config/claude-tasks/dashboard.css */
:root { --font-body: "IBM Plex Sans"; --radius-row: 0; }
[data-part="task-row"][data-status="blocked"] { opacity: .7; }
[data-part="strata-bar"][data-emphasis="direct"] { outline: 2px dashed var(--accent); }
```

## Keyboard

| Key | Action |
|---|---|
| `/` | Focus search |
| `j` / `k` | Next / previous row |
| `Enter` | Select the focused row; in search, jump to a typed ref |
| `Esc` | Clear selection / close pane / leave search |
| `o` | Maximize to Task view / restore |
| `[` / `]` | Previous / next task (pane and Task view) |
| `g l` / `g s` | Go to List / Strata |
| `r` | Rescan |
| `n` / `N` | Next / previous highlighted (related) row |
| `y` | Copy the selected task's ref |
| `e` | Open the selected task in the editor |

## Accessibility

- Status is shown by **shape and color**: ● doing, ○ todo, ■ blocked,
  ◆ ready. Emphasis is shown by tint **and** a text label.
- Rows are links or buttons with visible focus. The rail and the toggles are
  real buttons with `aria-pressed`. Icon-only buttons have `aria-label`.
- Text contrast is at least 4.5:1 in both themes, including 11 px labels.
- With `prefers-reduced-motion`, the pane opens without animation.

## Empty and error states

| State | Shown |
|---|---|
| No directory in or under the scan root has `.tasks/` | Explains how to set up tracking ("set up tasks here") and names the directory scanned |
| Filters match nothing | "No tasks match", with a *Clear filters* button |
| `sel` points to a task that's gone (after a Rescan or reload) | Pane: "This task is no longer open (closed, renamed, or its file was removed)" |
| Server unreachable on Rescan | Error toast; the last snapshot stays visible |
| Warnings (malformed file, duplicate id, cycle) | Warning badge on the project in the rail; the list of warnings is shown at the top of the project's group |
