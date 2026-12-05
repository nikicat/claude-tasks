---
status: todo
tags: [dashboard, docs]
---
# Dashboard docs: when the "N of M projects" note shows

## Goal
`docs/design/dashboard/ui.md` ("Visibility") says the "3 of 46 projects ·
Reset" note shows "while anything is filtered". It shows only while some
projects are hidden (`Shell.tsx`, `visibility.kind !== 'all'`). Done means
ui.md says that.

Found by the unsmell run of 2026-12-03 on lines its changeset did not touch
(split out of Tx2h53).
