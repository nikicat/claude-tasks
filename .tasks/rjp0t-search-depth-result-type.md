---
status: todo
tags: [refactor, unsmell, unnamed-return, dashboard, size-xs]
---
# searchDepth returns an unnamed result union

## Goal
`searchDepth` in `dashboard/src/server/scan.ts:39-42` returns an inline union,
`{ success: true; data } | { success: false; error: string }`. It is a
hand-written copy of zod's safe-parse result, and it names nothing at the
call site (`dashboard/src/server/main.ts:51`).

Found by the unsmell run 20261221-194201 (finding b6-9), on lines outside
the changes that run reviewed.

## Next
Follow how `main.ts` reports its other usage errors. Either name the result
type, or return `SearchDepth` and throw a usage error that `main.ts` catches.
