---
status: todo
tags: [dashboard]
---
# Dashboard: theme switch and Rescan

part of Txxr87

## Goal
Milestone 5. Auto/Light/Dark switch (Auto default) that sets `data-theme`
on `<html>`, `localStorage` with fallback, inline bootstrap script (no
flash), stylelint rule against raw visual values outside `tokens.css`.
Rescan button (`r`) in the header next to the scan time: `router.invalidate()`
re-runs the root loader and keeps the URL state and scroll; error toast when
the server is unreachable, keeping the last board.

## State
Done in Tvy7p1: tokens with dark values (`light-dark()`, artboard 4; Auto
already follows the OS), the scan time in the header, `/user.css` from
`$XDG_CONFIG_HOME/claude-tasks/dashboard.css` linked last, and the Scanner's
mtime cache (Rescan of /workspaces takes 300–330 ms, nearly all of it the
recursive search). A user rule beating an app rule without `!important` was
checked in Chromium by hand; jsdom has no cascade layers, so an automated
check needs a real browser.
