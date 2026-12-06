# ADR 0003: Zod schemas define the domain types

Status: Accepted · 2026-12-03

## Context

ADR 0001 gives every domain value its own type. The first version did that
with TypeScript interfaces and a `Brand<T, Name>` helper, and each parser cast
to the brand by hand. Two problems followed:

- A value of a branded type was only as trustworthy as the code that cast it,
  and nothing checked that code.
- ADR 0001 requires the browser to parse the snapshot again at its edge. That
  needs a runtime schema, which would have repeated every interface: two
  definitions of one shape that must stay in step.

The task file's front matter already used a zod schema.

## Decision

- Every domain type is a zod schema, and its TypeScript type is inferred from
  it: `export const TaskId = z.string().regex(…).brand<'TaskId'>()` and
  `export type TaskId = z.infer<typeof TaskId>`. There are no hand-written
  interfaces for domain data and no casts to branded types. A branded value
  exists only after its schema has accepted it.
- Composite types are schemas built from their parts: `Task`, `Project` and
  `Snapshot` (in `dashboard/src/model/`).
- Text forms are schemas that transform: `RefText` turns `billing#Tm3xaj` into
  a `Ref`.
- Values that differ between memory and the wire are zod codecs. `Instant`
  is a `Temporal.Instant` in memory and an ISO 8601 string in JSON (ADR 0002).
- Data is checked where it enters and where it leaves:
  - the task-file reader turns problems in the file into reported problems
    (bad YAML or shape through the front-matter schema, bad refs through
    `RefText`), assembles the task from plain values, and returns
    `Task.parse(…)`. That one call checks and brands the whole task, so a
    failure there is a bug in the reader;
  - the server emits `Snapshot.encode(snapshot)`, which checks the whole
    snapshot before it is written;
  - the browser reads `Snapshot.decode(json)`, which checks it again and
    restores branded values and Temporal instants.

A test encodes a scanned snapshot, sends it through JSON text, decodes it, and
expects the original back.

## Consequences

- One definition per type serves the compiler, the server's output check and
  the browser's input check. A change to a type cannot leave the wire format
  behind.
- Every model module depends on zod, which is bundled into the server and the
  web app.
- Checking every value costs time: a scan of 568 tasks went
  from about 0.85 s to about 1.0 s.
