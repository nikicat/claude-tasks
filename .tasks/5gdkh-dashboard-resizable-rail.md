---
status: todo
tags: [dashboard]
---
# Dashboard: resizable left rail

## Goal
The rail (projects, quick filters, tags) can be made wider or narrower by
dragging its right edge, so long project names fit without truncation. Done
means drag, keyboard and double-click reset all work, the width survives a
reload, and narrow screens (< 900 px, where the rail is a menu) are unaffected.

## Decisions
- The width is a per-browser preference in `localStorage` with a fallback,
  not URL state, like the theme (fr-dp.md, rule R3): a shared link does not
  carry it.
- The default width stays the `--size-rail` token; the handle sets the same
  property, clamped to a minimum and maximum (also tokens), so a user
  stylesheet still sets the default (FR8).
- The handle is an accessible splitter: `role="separator"` with
  `aria-orientation="vertical"`, `aria-valuenow/min/max`, Left/Right arrows to
  resize, Home/End for the limits, a `data-part="rail-resizer"` hook, and a
  visible focus ring.

## Next
Add the handle between `rail-frame` and `main` in `Shell.tsx`, store the width,
and document the part and tokens in ui.md.
