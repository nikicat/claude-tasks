# ADR 0001: Domain types, not bare primitives

Status: Accepted · 2026-12-02

## Context

A `string` or `number` says nothing about what it holds. A project name, a path,
a tag, a Markdown body and a plain-text title are all `string`, so the compiler
lets one be passed where another is expected, and every reader has to work out
from the context which one a value is. The same goes for states: a nullable
`status` beside a separate warning lets the code represent a status that is
both missing and fine. The first version of the dashboard scanner had both
kinds of gap, and a review found them value by value.

## Decision

Every value with a domain meaning has a type that names it:

- **Identifiers and formats** are branded, such as `TaskId` and `Markdown`
  (ADR 0003).
- **Values with a fixed shape** use template literal types.
- **States** are discriminated unions, such as `StatusField`, so an
  impossible combination cannot be written.
- **Times** are Temporal values (ADR 0002).

Raw input is parsed into its domain type in the first function that touches
it.

A primitive stays a primitive only when it has no domain meaning beyond being
text:

- raw input, inside the function that parses it;
- text kept exactly as written because it failed to parse (`asWritten`);
- a library's human-readable error message (`message`);
- the keys of an open-ended map, such as front-matter keys the format does not
  define (`extra`).

## Consequences

- The compiler catches a value passed where another kind is expected. A rule
  about a kind of value has one home: its type's module.
- Brands are erased at runtime and in JSON. A value that crosses a wire, such
  as the snapshot sent to the browser, is parsed again into its domain types at
  the receiving edge.
- Tests construct values through the same parsers and constructors as the code
  does, not by casting literals.
- Each new type is a few lines. Reviews (the unsmell skill) check for blind
  primitives in declarations.
