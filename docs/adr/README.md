# Architecture decision records

Decisions that apply across the project. Each record states its context, the
decision and its consequences. Code cites a record by number, for example
"(ADR 0001)". A record is not edited after it is accepted: a later record
supersedes it. There is one exception. An accepted record may be edited to fix
a false statement, or to replace text that restates another record or doc
with a pointer to it. Its decision never changes.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-domain-types.md) | Domain types, not bare primitives | Accepted |
| [0002](0002-temporal-for-time.md) | Times are Temporal values | Accepted |
| [0003](0003-zod-schemas-define-domain-types.md) | Zod schemas define the domain types | Accepted |
| [0004](0004-no-vcs-dependency.md) | No dependency on version control | Accepted; its search depth superseded by 0006 |
| [0005](0005-blocked-is-derived.md) | Blocked is derived from the deps, not a status | Accepted |
| [0006](0006-bounded-project-search.md) | The project search has a depth limit, 3 by default | Accepted |
| [0007](0007-format-version-and-project-policy.md) | A format version in each project; project policy in POLICY.md | Accepted |

Dashboard-specific design lives in [`docs/design/dashboard/`](../design/dashboard/README.md).
