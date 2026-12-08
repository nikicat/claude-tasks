# UI

Mockups: <https://claude.ai/artifact/KGk1GfX8VHPUTQJ4RbKmHQ>. Artboards:
1 List · 2 Task view · 3 Strata with a task selected · 4 Strata, dark.

## Layout

All views share one frame:

```
┌ header: logo · List|Strata · search / jump · Auto|Light|Dark · scanned ⟳ ──┐
├ rail ──────┬ main ───────────────────────────────┬ task pane ─────────────┤
│ projects   │ toolbar: filters · group            │ ref · actions          │
│ quick      │ rows …                              │ title · status · tags  │
│ filters    │                                     │ Depends on / Blocks    │
│ tags       │                                     │ body sections          │
└────────────┴─────────────────────────────────────┴────────────────────────┘
```

- **Header, right:** the time of the last scan and a **Rescan** button (`r`).
  Rescan reloads the snapshot and keeps the view, filters, selection and
  scroll position. Reloading the page does the same. There are no live
  updates.
- **Rail:** the projects (see "Projects"), quick filters (*Ready to start*,
  which is `status=ready`, and *Umbrellas*, which is `only=umbrellas`) and
  tags. Each entry is a filter shortcut. A click on a tag filters by that
  tag alone, and a Ctrl/⌘-click adds the tag to the filter or removes it.
  The rail's right edge is a splitter (see "Splitters"). The default width
  and the limits are the tokens `--size-rail`, `--size-rail-min` and
  `--size-rail-max`.
- **Task pane:** open when `sel` is set. It closes with ✕ or `Esc`, and
  maximizes into the Task view. Its left edge is a splitter (see
  "Splitters"). The default width and the limits are the tokens
  `--size-pane`, `--size-pane-min` and `--size-pane-max`.
- **Splitters** (`role="separator"`): the rail and the task pane are the two
  panels, and each one has a splitter. Drag a splitter to resize its panel. A
  splitter that has focus also responds to keys. Left and Right move it. Home
  makes the panel as narrow as it can be, and End makes it as wide as it can
  be. A double-click on the splitter restores the panel's default width. The
  width that you choose for each panel is a per-browser preference. It is kept
  in local storage, like the theme (fr-dp.md, rule R3), so a shared link does
  not carry it.
- **Narrow screens** (< 900 px): the rail becomes a menu button, and the pane
  becomes a full-screen dialog. The menu has the default width, not the chosen
  one, and is no wider than `--size-rail-modal-max`.

## Views

There are three views over one task set: List, Strata and the Task view
(information axiom). There is no board, no global graph and no chain view.

### List (`/`)

Rows grouped by **Project** (default) or **Umbrella**, in planning rank
(data.md). A row shows:
- status shape
- id
- title
- tags
- `waits on N` / `blocks N`: open relations only

Umbrella rows say `N steps open`. Under Group by Project, the umbrella's steps
are nested beneath it. A step from another project shows a ref that names its
project (data.md, "Ref grammar").

A task that is a step of two umbrellas appears **once**, under its primary
umbrella (data.md, "Resolution"), with an `also part of <ref>` note. The same
holds under Group by Umbrella.

### Strata (`/strata`)

One line per task, in one **lane** per project. Within a lane, the rows
follow the dependency chains depth first, so a chain reads top to bottom.
A task comes after all of its deps in the lane. When the last of them is
drawn, the tasks that waited only for it come next, in rank order, and each
one's own chain is drawn before the next of them starts. Tasks with no dep in
the lane also go by rank. Deps in other lanes do not move a row. A row looks
like a List row (status shape, id, title, tags, open relations), indented by
its stratum, one `--size-strata-step` per stratum (see "Customizing the
look"). The row counts its open deps (`waits on N`) but does not name them.
The indent places the row after them, and selecting it highlights them. A
scale (`0 1 2 3 … stratum →`) above the rows marks each stratum's
indent. Tasks on a dependency cycle, or waiting on one, go in a final
**Cycle** lane with a warning.

A project's lane **folds** to its heading, so a few projects can be compared
without hiding the others. A click, `Enter` or `Space` on the heading folds
the lane or unfolds it, and `fold=<project path>`, repeated, keeps the folded
lanes in the URL. A folded heading keeps its counts. Folding only shortens what
is drawn. `[`, `]` and `n` skip the folded rows, and so does the scale. The
legend counts their related tasks as hidden. Selecting a task in a folded
lane, from the search or the pane, unfolds the lane, so the selected row is
always drawn. Folding the lane that holds the selection keeps the selection.

### Task view (`/t/<project path>/<id>`)

The pane maximized into the main area:
- **Left column:** the body at a readable width.
- **Right column:** *Depends on*, *Blocks*, and the umbrella's other open
  steps.
- **Back button**, in the bar's top right corner, where the side pane has
  *Maximize*. It does what the browser's Back does, and its look says where
  that leads:
  - after *Maximize*: the maximize icon with its arrows turned inwards,
    labelled *Back to the list*;
  - after a task opened from another Task view, through a ref link, a
    relation row or the search: a curved return arrow, labelled *Back*.

  Stepping with `[` and `]` replaces the history entry, so the button keeps
  its look. A Task view that the dashboard did not open, such as one reached
  through a shared link, has nothing to go back to: its button has the
  *Back to the list* look and replaces the Task view with the List, with the
  task selected.

## Projects

Projects are found and named as ADR 0004 and ADR 0006 say, and identified
by their path (fr-dp.md, DP1.3). Several projects can share a name (data.md,
"Snapshot (server → client)").

- **Rail:** one row per project under the heading *Projects*, labelled by its
  name, with its open count and an eye toggle (see "Visibility"). When several
  projects share a name, each label adds its path.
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

- **Identifying.** The URL identifies a project by its path relative to the
  scan root (`svc-symbiosis-api-pr262`, `perp-deploy/vendor/perpbot`, `.` for
  the root itself), as the snapshot gives it (data.md), not by its name. Each
  path is its own parameter, so a path with a comma needs no escaping beyond
  URL encoding. `show` and `hide` never appear together.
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
  with its counts. While some projects are hidden, the header says "3 of 46
  projects · Reset".
- **Persistence.** The URL is the only state. The browser remembers the last
  URL per scan root (`localStorage`), and opening the dashboard without a hash
  restores it. So a hidden vendored copy stays hidden across restarts, and a
  bookmark captures the exact view.
- **A path in the URL that no longer exists** (a removed worktree) is ignored.
  A chip says "1 project in this view no longer exists · Remove".
- **Chains stay whole.** Visibility narrows what is shown, like any filter
  (fr-dp.md, R1), and derivations still use every task. A related task in a
  project that isn't visible still appears in the pane's *Depends on* and
  *Blocks* lists, dimmed and marked *not visible*. The legend counts it as
  hidden (see "Selection and highlighting", step 4). A ref link to such a task
  opens it in the pane without changing visibility.

## Selection and highlighting

This works the same in **List and Strata** (FR5.3, FR6).

1. **Select:** clicking a row (or `Enter` on the focused row) sets
   `sel=<project path>/<id>`, the same form as the Task view's route. Of two
   files with one id, the one a ref resolves to is selected (data.md,
   "Resolution"). The pane opens, or switches to that task, without changing
   scroll position.
2. **Highlight:** every row is given an emphasis level from the related set
   (data.md, *related*):

   | Level | Rows | Look |
   |---|---|---|
   | selected | the task | a tinted background and an accent outline |
   | direct | open deps and dependents at distance 1 | strong tint: teal for a dependency, blue for a dependent; screen readers also hear `needed by selected` / `waits on selected` |
   | indirect | everything further up or down the chain | light tint of the same hue as its side; screen readers also hear `N steps before/after selected` |
   | none | the rest | normal |

   A legend above the rows explains the levels, with a key and counts for
   each side (*Depends on*, *Blocks*), and offers *Clear
   selection* (`Esc`).
3. **Re-select:** clicking a highlighted row makes it the selected one.
   Highlighting follows, and Back returns to the previous selection, since
   `sel` lives in the URL history.
4. **Filters and hiding:** highlighting covers only rows that are shown.
   Related tasks hidden by filters, in a project that isn't visible or in a
   folded Strata lane are counted in the legend ("+2 related hidden"), so the
   chain is never silently cut.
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
  paint, and not put in the URL (fr-dp.md, rule R3). A shared link doesn't
  force your theme on someone else.
- Both themes use the same semantic tokens. Status shapes keep their forms
  in dark mode, and colors are re-picked for the dark surfaces to meet the
  text contrast of "Accessibility" (artboard 4).

## Tag filter

The `tag=` filter keeps a task only when the task has every tag in the
filter.

A tag chip in a row or in the task pane is a toggle button. A click adds the
chip's tag to the filter. When the filter already has the tag, a click removes
it. Enter and Space do the same when the chip has focus.

Clicking a chip in a row does not select the row. In a row, Left and Right
move the focus between the row and its chips.

A tag in the rail works differently (see "Layout").

## Tag colors

Every tag chip is colored, in the rows, the pane and the rail, so a tag can
be spotted without reading it. A tag has the same color in every scan and on
every machine.

- **Common tags:** each tag on a fixed list of common tags has its own
  palette slot, so no two of them share a color. A slot is a token pair,
  `--color-tag-N` for the background and `--color-tag-N-text` for the text.
  The list is in `dashboard/src/web/styles/app.css`.
- **Any other tag:** a tag off the list gets a soft color. Its hue comes
  from a hash of the tag's name, and its tokens are `--color-tag-other` and
  `--color-tag-other-text`. A chip takes their lightness and chroma and uses
  its own hue, so overriding them changes how pale or strong the soft colors
  are, not their hue. Two such tags can look alike. The soft colors are
  paler than the palette's, so a common tag stands out.
- **Contrast:** every palette pair, and the soft color at every hue, meets
  the text contrast of "Accessibility" in both themes. The tag's name is
  always shown, so color is never the only cue.
- **Changing them:** a user rule that sets a chip's `--tag-color` and
  `--tag-text-color` pins its tag to a palette slot or to any color (see
  "Customizing the look"). A project's `.tasks/` carries no colors. The look
  belongs to the user.

```css
/* ~/.config/claude-tasks/dashboard.css */
[data-tag="backend"] { --tag-color: var(--color-tag-3); --tag-text-color: var(--color-tag-3-text); }
[data-tag="urgent"] { --tag-color: light-dark(#ffd7d7, #5c1d1d); --tag-text-color: light-dark(#6b0f0f, #ffd7d7); }
```

## Customizing the look

The look is fully customizable with CSS, as in VS Code (CN9, FR8). The app
keeps a styling contract that a user stylesheet can rely on.

- **User stylesheet:** `$XDG_CONFIG_HOME/claude-tasks/dashboard.css`
  (default `~/.config/claude-tasks/dashboard.css`). It applies to every scan,
  is read again on every page load, and is linked after the app's CSS. A
  missing file changes nothing.
- **Tokens:** every visual value is a CSS custom property on `:root`. Each
  color token holds its light and dark value in one `light-dark()`, which
  follows the page's `color-scheme`: the OS preference, or the theme the
  switch sets with `data-theme=light|dark` on `<html>`. Overriding a token
  restyles every part that uses it. A user stylesheet may give the default
  widths and the limits of the rail and the task pane in any length unit. The
  token list is part of the contract: `dashboard/src/web/styles/tokens.css`.
- **Parts and states:** a user stylesheet styles the UI only through the
  parts and states listed here. Class names are internal and can change
  (fr-dp.md, rule R5). The app's own CSS selects on the same parts and
  states. It also selects plain HTML elements inside a part, such as the
  task's Markdown under `task-body` and a part's own `svg`. The parts:

  | Where | Parts |
  |---|---|
  | Frame | `app`, `header`, `logo`, `view-switch`, `segment`, `search`, `key-hint`, `header-end`, `visibility-note`, `scanned`, `rescan`, `theme-switch`, `toast-region`, `toast`, `toast-title`, `toast-detail`, `body`, `main`, `rail-frame`, `resizer`, `rail-menu-button`, `rail-modal` |
  | Rail | `rail`, `rail-section`, `rail-heading`, `rail-row`, `rail-button`, `eye`, `count` |
  | Toolbar | `toolbar`, `filter-button`, `popover`, `menu-item`, `totals`, `total`, `grouping`, `segmented`, `legend`, `legend-key`, `legend-swatch`, `legend-hidden`, `legend-hint` |
  | List | `list`, `group`, `group-header`, `group-title`, `group-counts`, `task-row`, `task-id` (holding `ref-project`, such as `billing#`, `ref-id`, such as `T7kq2x`, and `ref-path`, the target's project path (data.md, "Ref grammar")), `task-title`, `relations` |
  | Strata | `strata`, `strata-frame`, `strata-scale`, `strata-tick`, `strata-axis`, `lane`, `lane-header`, `lane-toggle` (a project lane's heading, with `aria-expanded`), `strata-row` (with the List's row parts inside) |
  | Shared | `status-icon`, `chip`, `related-label`, `project-name`, `project-namespace`, `project-short-name`, `project-path`, `warning-badge`, `button`, `link-button`, `empty-state`, `loading`, `load-error`, `visually-hidden` (text for screen readers only) |
  | Pane and Task view | `pane`, `pane-bar`, `pane-actions`, `pane-position` (Task view), `pane-heading`, `pane-title`, `pane-chips`, `pane-path`, `pane-main` and `pane-relations` (Task view), `dep-list`, `dep-heading`, `dep-rows`, `dep-row`, `dep-title`, `dep-note`, `pane-umbrella`, `task-link`, `task-body` (the task's Markdown), `icon`, `pane-modal`, `pane-dialog` |

  State is in data attributes, and in `aria-pressed` on toggles:

  | Attribute | On | Values |
  |---|---|---|
  | `data-status` | `task-row`, `strata-row`, `status-icon`, `total`, the rail's ready `count`, the pane's status `chip` | `doing`, `ready`, `blocked`, `other` (data.md, "Derived attributes") |
  | `data-status` | `segment` | `active` on the current view (set by the router) |
  | `data-emphasis` | `task-row`, `strata-row`, `related-label`, `legend-swatch` | `selected`, `direct`, `indirect`, `none` |
  | `data-emphasis` | `legend-key` | `selected` on the key for the selected task |
  | `data-direction` | `task-row`, `strata-row`, `legend-key`, `legend-swatch` | `up` for a dependency of the selected task, `down` for a dependent |
  | `data-umbrella` | `task-row`, `strata-row` | present on an umbrella |
  | `data-visible` | `rail-row`, `dep-row` | `true`, or `false` for a project outside the visible set |
  | `data-variant` | `pane` | `side` beside a listed view, `page` in the Task view |
  | `data-list` | `dep-list` | `depends-on`, `blocks`, `steps` (the umbrella's other open steps) |
  | `data-resolution` | `dep-row` of an unresolved ref | `missing`, `no-project` (data.md, "Resolution") |
  | `data-resolved` | `task-link` | `false` on a ref in the body that names no open task |
  | `data-group` | `group`, `lane` | `project`, `umbrella`, `no-umbrella`, `cycle` |
  | `data-collapsed` | `lane` | `true` on a folded lane |
  | `data-pending` | `rescan` | present while a Rescan loads |
  | `data-chip` | `chip` | `tag`, `also-part-of`, `missing-projects`, and in the pane `status` and `part-of` |
  | `data-tag` | `chip` of a tag | the tag's name |
  | `data-active` | `filter-button` | present while its filter is set |
  | `aria-pressed` | `rail-button`, a tag `chip` in a row or in the pane | `true` while its filter is set, `false` otherwise |
  | `data-panel` | `resizer` | `rail`, `pane`: the panel the splitter resizes |
  | `data-dragging` | `resizer` | present while it is dragged |
  | `data-fill`, `data-tone` | the shapes inside `logo`, and `data-fill` inside the Auto `segment` of `theme-switch` | `data-fill` on a filled shape, `data-tone="blocked"` on the logo's square in the blocked color |
  | `data-outline`, `data-dashed` | the shapes inside `status-icon` | `data-outline` on an outlined shape, `data-dashed` on a dashed one |

  React Aria adds its own: `data-selected`, `data-focused`,
  `data-focus-visible`, `data-focus-within`, `data-hovered` and
  `data-disabled`.

  The custom properties on the parts:

  | Property | On | Meaning |
  |---|---|---|
  | `--indent` | `task-row`, `strata-row` | the row's nesting depth, or its stratum in Strata |
  | `--rail-width-chosen`, `--pane-width-chosen` | `body` | the width the user chose for the rail or the task pane (see "Splitters" under "Layout"); absent while no width is chosen |
  | `--tag-hue` | a tag `chip` | the chip's hue (see "Tag colors") |
  | `--tag-color`, `--tag-text-color` | a tag `chip` | the chip's colors (see "Tag colors") |
- **Precedence:** all app CSS is in `@layer app`, so any rule in the user
  stylesheet wins without `!important`.
- **Themes:** a user stylesheet can define its own theme as tokens under
  `[data-theme=<name>]` and select it with its own rules. The header switch
  keeps Auto/Light/Dark.

```css
/* ~/.config/claude-tasks/dashboard.css */
:root { --font-body: "IBM Plex Sans"; --radius-row: 0; }
[data-part="task-row"][data-status="blocked"] { opacity: .7; }
[data-part="strata-row"][data-emphasis="direct"] { outline: 2px dashed var(--color-accent); }
```

## Keyboard

| Key | Action |
|---|---|
| `/` | Focus search |
| `j` / `k` | Next / previous row |
| `Enter` | Select the focused row; in search, jump to a typed ref |
| `Esc` | In the rail while projects are filtered: back to all projects (see "Visibility"). Beside a listed view: clear the selection, which closes the pane. A field, menu or dialog handles its own `Esc` |
| `o` | Maximize to Task view |
| `[` / `]` | Previous / next task: in the pane, in the view's row order; in the Task view, in the List's |
| `g l` / `g s` | Go to List / Strata |
| `r` | Rescan |
| `n` / `N` | Next / previous highlighted (related) row |
| `y` | Copy the selected task's ref |

## Accessibility

- Status is shown by **shape and color**: ● doing, ○ ready, ■ blocked
  (derived from the deps, ADR 0005), and a dashed ○ for any other status.
- Emphasis is shown by tint, with a text label for screen readers (see
  "Selection and highlighting"). The tints differ in lightness, and the
  selected row also has an outline.
- Rows are grid rows with a visible focus outline. The rail and the toggles are
  real buttons with `aria-pressed`. Icon-only buttons have `aria-label`.
- Text contrast is at least 4.5:1 in both themes, including 11 px labels.
- With `prefers-reduced-motion`, the pane opens without animation.

## Empty and error states

| State | Shown |
|---|---|
| The scan finds no `.tasks/` within the search depth (ADR 0006) | "No project was found in *root*. The search goes only to a set depth, and `--depth` sets it." Then how to set up tracking ("set up tasks here") |
| Filters match nothing | "No tasks match", with a *Clear filters* button |
| `sel` or the Task view's URL points to a task that's gone (after a Rescan or reload), or to no task at all | Pane or Task view: "This task is no longer open (closed, renamed, or its file was removed)" |
| Server unreachable on Rescan | Error toast; the last snapshot stays visible |
| A file or ref with a problem (data.md, "Snapshot (server → client)" and "Resolution") | A warning badge with the problem count on the project in the rail and in its group's or lane's heading. A cycle is not a problem. The Cycle lane shows it with its own warning (see "Strata") |
