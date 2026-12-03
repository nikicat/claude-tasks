---
status: todo
tags: [dashboard]
---
# Dashboard: colors for popular tags

## Goal
Tag chips of the most used tags get their own color, in the List rows, the
Strata rows and the rail, so a tag can be spotted without reading it. A tag
keeps its color across scans, filters and machines, so the colors can be
learned. Done means the colors come from a default rule, a user config can
pin or change them, and both themes keep text contrast at 4.5:1 or more.

## Decisions
- Stable by default: a tag's color is picked from a fixed palette by a hash
  of the tag name, not by its rank, so adding a task never recolors a tag.
- "Popular" decides only which tags are colored (for example the 8–12 most
  used across the scan, or those used by at least N tasks); the rest keep
  the plain chip.
- Every color is a token pair (chip background and text) in `tokens.css`,
  light and dark via `light-dark()`, so the user stylesheet can restyle them
  (FR8, rule R2). Chips expose the tag as a state hook, such as
  `data-tag="backend"`.

## Open
- Where the config lives: the user stylesheet alone
  (`[data-part=chip][data-tag=backend] { … }`), or a small settings file next
  to it (`$XDG_CONFIG_HOME/claude-tasks/dashboard.json`: tag → palette slot or
  color, plus the popularity threshold). Settle in the design docs (ui.md
  "Customizing the look") before coding.
- Whether a project's `.tasks/` can carry its own tag colors.

## Next
Pick the palette (8–12 hues that pass contrast in both themes and differ in
lightness, not hue alone) and decide the config question above.
