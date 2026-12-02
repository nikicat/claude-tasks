---
status: blocked
deps: [Tx08ds]
tags: [dashboard]
---
# Dashboard: resolver and derivations

part of Txxr87

## Goal
Milestone 2. `src/model/refs.ts`, `resolve.ts`, `derive.ts` per
`docs/design/dashboard/data.md`: ref grammar (relative owner), dep states open/missing/no-repo,
dependents, umbrellas with primary umbrella, ready, strata (Tarjan for
cycles), rank, related (direction + distance). `json` prints the resolved
and derived snapshot. Done when the Vitest model suite covers chains,
diamonds, cycles, self-deps and all ref forms.
