---
status: blocked
deps: [Tvy7p1]
tags: [dashboard]
---
# Dashboard: theme switch and Rescan

part of Txxr87

## Goal
Milestone 5. Auto/Light/Dark switch (Auto default), `data-theme` on
`<html>`, `localStorage` with fallback, inline bootstrap script (no flash),
dark tokens per mockup artboard 4, stylelint rule against raw visual values.
User stylesheet: serve `$XDG_CONFIG_HOME/claude-tasks/dashboard.css` as
`/user.css`, linked last; a test that a user rule beats an app rule without
`!important` (FR8).
Header scan time + Rescan button (`r`) that re-runs the loader and keeps
view state; error toast when the server is unreachable.
