---
status: todo
tags: [refactor, unsmell, leaked-reference, design-docs, size-xs]
---
# data.md's stratum definition names the Strata view's Cycle lane

## Goal
`docs/design/dashboard/data.md:132-133` defines the stratum and ends "and goes
in the Cycle lane". The lane is a fact of the Strata view, which
`docs/design/dashboard/ui.md:83-84` states and owns. The derivation now names
the view that uses it.

Found by the unsmell run 20261221-194201 (findings b5-14 and cross-17), on
lines outside the changes that run reviewed.

## Next
End data.md's definition at "is `{kind: "stuck-on-cycle"}`". ui.md "Strata"
keeps the Cycle lane.
