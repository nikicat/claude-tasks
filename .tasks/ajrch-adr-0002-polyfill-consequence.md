---
status: todo
tags: [refactor, unsmell, stale-doc, adr, size-xs]
---
# ADR 0002's consequence still reads as open work

## Goal
`docs/adr/0002-temporal-for-time.md:29-31` says to check browser support
"when the web app is built (task Tvy7p1)" and to load a polyfill if needed.
Task Tvy7p1 was closed in f4a67dd, and `dashboard/src/web/main.tsx:4-7`
already loads `temporal-polyfill` when the browser lacks Temporal
(`docs/design/dashboard/pv.md`, "Libraries").

Found by the unsmell run 20261221-194201 (finding b3-11), on a line outside
the changes that run reviewed.

## Next
Rewrite the consequence as a fact: the browser needs Temporal too, and a
browser that lacks it gets `temporal-polyfill` (pv.md, "Libraries").
