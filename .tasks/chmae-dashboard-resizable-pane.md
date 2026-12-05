---
status: todo
tags: [dashboard]
---
# Dashboard: resizable task pane

## Goal
The side task pane has a splitter on its left edge that works like the
rail's (T5gdkh): drag, Left/Right, Home/End for the limits, double-click for
the default width. The width is a per-browser preference in local storage,
not in the URL, and the default and limits are tokens (`--size-pane` and new
min/max tokens). Done means the rail's splitter code is shared rather than
copied, and ui.md "Layout" and the parts and states tables cover it.
