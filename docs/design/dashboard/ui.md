# UI

Mockups: <https://claude.ai/artifact/KGk1GfX8VHPUTQJ4RbKmHQ>. Artboards:
1 List · 2 Task view · 3 Strata with a task selected · 4 Strata, dark.

## Layout

All views share one frame:

```
┌ header: logo · List|Strata · search / jump · Auto|Light|Dark · scanned ⟳ ──┐
├ rail ──────┬ main ───────────────────────────────┬ task pane ─────────────┤
│ repos      │ toolbar: filters · group/lanes      │ ref · actions          │
│ quick      │ rows …                              │ title · status · tags  │
│ filters    │                                     │ Depends on / Blocks    │
│ tags       │                                     │ body sections          │
└────────────┴─────────────────────────────────────┴────────────────────────┘
```

- **Header, right:** the time of the last scan and a **Rescan** button (`r`).
  Rescan reloads the snapshot and keeps the view, filters, selection and
  scroll position. Reloading the page does the same. There are no live
  updates.
- **Rail:** repos with open counts (click to scope, `repo=`), quick filters
  (*Ready to start*, *Umbrellas*) and tags. Each entry is a filter shortcut.
- **Task pane:** open when `sel` is set. It closes with ✕ or `Esc`, and
  maximizes into the Task view.
- **Narrow screens** (< 900 px): the rail becomes a menu button, and the pane
  becomes a full-screen dialog.

## Views

### List (`/`)

Rows grouped by **Repo** (default), **Umbrella** or **None**, in planning
rank (data.md). A row shows:
- status shape
- id
- title
- tags
- `waits on N` / `blocks N`: open relations only

Umbrella rows say `N steps open`. Under Group by Repo, the umbrella's steps
are nested beneath it, with repo-qualified ids.

A task that is a step of two umbrellas appears **once**: under its first
`part of` umbrella (in body order), with an `also part of <ref>` note. The
same rule applies to Group by Umbrella in List and to umbrella lanes in
Strata.

### Strata (`/strata`)

One line per task, grouped into **lanes** by Repo (default), Umbrella or
None. Within a lane, rows go by stratum, then rank. The task is a bar
holding the status shape, id, title and `after <ref>` (its open deps). The
bar's left edge is indented `stratum × 40 px` and may run past later strata.
A scale (`0 1 2 3 … stratum →`) and faint guides mark each stratum's start.
Tasks in a dependency cycle go in a final **Cycle** lane with a warning.

### Task view (`/t/<owner>/<repo>/<id>`)

The pane maximized into the main area:
- **Left column:** the body at a readable width.
- **Right column:** *Depends on*, *Blocks*, and the umbrella's other open
  steps.

"Back to list" returns to the previous view with its state, and
`[`/`]` step through that view's rows.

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
4. **Filters:** highlighting covers only rows that are shown. Hidden related
   tasks are counted in the legend ("+2 related hidden by filters"), so the
   chain is never silently cut.
5. **Pane:** the *Depends on* and *Blocks* lists in the pane match the
   *direct* rows. Clicking one selects it, as in step 3.

In List, the same emphasis applies to rows in every group, including the
nested umbrella steps. A related task can appear in another repo's group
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
| No repo in or under the directory has `.tasks/` | Explains how to set up tracking ("set up tasks here") and names the directory scanned |
| Filters match nothing | "No tasks match", with a *Clear filters* button |
| `sel` points to a task that's gone (after a Rescan or reload) | Pane: "This task is no longer open (closed, renamed or on another branch)" |
| Server unreachable on Rescan | Error toast; the last snapshot stays visible |
| Warnings (malformed file, duplicate id, cycle) | Warning badge on the repo in the rail; the list of warnings is shown at the top of the repo's group |
