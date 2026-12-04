---
status: todo
tags: [dashboard, cleanup]
---
# Dashboard: a token for the rail menu's width cap

## Goal
Found by the unsmell run of 2026-12-04 (finding b2-6). On narrow screens the
rail opens as a menu (`[data-part='rail-modal']` in
`dashboard/src/web/styles/app.css`), whose width is
`min(var(--size-rail), 85vw)`. The `85vw` is a raw visual value, which rule R2
(fr-dp.md) forbids outside `tokens.css`. Done means the cap is a token, for
example `--size-rail-modal-max: 85vw`, and the rule uses it.

## Next
Add the token next to the other rail sizes in `tokens.css` and use it in the
`rail-modal` rule.
