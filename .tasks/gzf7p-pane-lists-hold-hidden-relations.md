---
status: todo
tags: [refactor, unsmell, misleading-doc, design-docs, size-xs]
---
# ui.md says the pane's lists match the direct rows

## Goal
Step 5 of "Selection and highlighting"
(`docs/design/dashboard/ui.md:203-204`) says the pane's *Depends on* and
*Blocks* lists "match the *direct* rows". But ui.md:168-171 says a related
task in a hidden project still appears in those lists. A hidden task has no
row, so the lists hold more than the direct rows.

Found by the unsmell run 20261221-194201 (finding b5-15), on lines outside
the changes that run reviewed.

## Next
Say that the *Depends on* and *Blocks* lists hold the task's direct
relations, shown or not, and that clicking one selects it, as in step 3.
