---
status: todo
tags: [refactor, unsmell, misleading-doc, adr, size-xs]
---
# ADR 0003 says every model module depends on zod

## Goal
`docs/adr/0003-zod-schemas-define-domain-types.md:43-44` says "Every model
module depends on zod". That is false: `dashboard/src/model/graph.ts` and
`dashboard/src/model/api.ts` import nothing from zod. The sentence was written
before `graph.ts` existed. The ADR README allows an accepted record to be
edited to fix a false statement.

Found by the unsmell run 20261221-194201 (finding b3-10), on a line outside
the changes that run reviewed.

## Next
Change the sentence to: every model module that defines a domain type
depends on zod, which is bundled into the server and the web app.
