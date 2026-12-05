---
status: todo
tags: [dashboard, docs]
---
# Dashboard docs: duplicate ids stated once

## Goal
`docs/design/dashboard/data.md` ("Duplicate ids") says twice that both tasks
with one id are kept, and "reports nothing" reads as a contradiction of "get
a problem". Done means one statement: the scanner keeps both files;
resolution gives each a `duplicate-id` problem, and a ref resolves to the
first by file name.

Found by the unsmell run of 2026-12-03 on lines its changeset did not touch
(split out of Tx2h53).
