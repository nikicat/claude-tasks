---
status: todo
tags: [dashboard]
---
# Dashboard: clicking a tag toggles its filter

## Goal
A tag chip in the List and Strata rows and in the pane is clickable: a click
adds the tag to the `tag=` filter, or removes it when it is already there,
like the rail's tag entries do. Done means the chip works by mouse and
keyboard (a real button with `aria-pressed`), a click on a chip inside a row
does not also select the row, and ui.md says so.
