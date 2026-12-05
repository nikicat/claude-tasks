---
status: todo
tags: [dashboard, docs]
---
# Dashboard: one owner for the bare-ref namespace rule

## Goal
The `namedKey` doc in `dashboard/src/model/refs.ts` says a ref without a
namespace "is read from the referring project", which drops the fact that it
takes the referring project's namespace. The `Namespace` comment in
`dashboard/src/model/project-name.ts` states the rule too. Done means the
`namedKey` doc owns it, in full and citing data.md "Ref grammar", and the
`Namespace` comment points to it.

Found by the unsmell run of 2026-12-03 on lines its changeset did not touch
(split out of Tx2h53).
