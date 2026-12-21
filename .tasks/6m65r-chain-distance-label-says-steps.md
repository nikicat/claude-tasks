---
status: todo
tags: [refactor, unsmell, ambiguous-noun, dashboard, size-s]
---
# The chain-distance label reuses the word "step"

## Goal
"Step" means a step of an umbrella (`docs/design/dashboard/ui.md:62`,
"`N steps open`", and ui.md:99). The screen-reader label for a task's
distance along the selected chain also says "`N steps before/after
selected`" (ui.md:190, `dashboard/src/web/emphasis.ts:81`). An umbrella row
can then be announced with both meanings.

Found by the unsmell run 20261221-194201 (finding b5-16), on lines outside
the changes that run reviewed. The label is user-facing text, so its new
wording is the user's choice.

## Next
Ask the user for the wording, for example "`N links before/after
selected`", or "`N deps before selected`" and "`N dependents after
selected`". Change ui.md and emphasis.ts together, with the test that
covers the label.
