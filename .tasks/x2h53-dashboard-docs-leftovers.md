---
status: todo
tags: [dashboard, docs]
---
# Dashboard docs: leftovers from the unsmell run of 2026-12-03

## Goal
Fix the doc smells that the 2026-12-03 unsmell run found on lines its
changeset did not touch. Each one is stale or states a fact twice. Done means
each item below is fixed or decided.

## Next
- `docs/design/dashboard/fr-dp.md:211` (DP8.2) lists an old subset of the
  state attributes. Replace the list with a link: "its state is in data
  attributes (ui.md, "Customizing the look")".
- `docs/design/dashboard/fr-dp.md:86` (FR1.4/DP1.4) says "every task in the
  chosen clones" and "front-matter subset parser". There are no clones, and
  the front matter is parsed with `yaml` + zod. Write "every task of every
  project" and "yaml + zod for the front matter; mdast for the title and
  sections".
- `docs/design/dashboard/ui.md:117-119` says the "N of M projects · Reset"
  note shows "while anything is filtered". It shows only while some projects
  are hidden. Say that.
- `docs/design/dashboard/data.md:118-120` says twice that both tasks with one
  id are kept, and "reports nothing" reads as a contradiction. Write: the
  scanner keeps both files; resolution gives each a `duplicate-id` problem,
  and a ref resolves to the first by file name.
- `docs/design/dashboard/data.md:82`: the grammar comment "new ids avoid
  i l o u" repeats data.md:7-8 (and `refs.ts`). Drop it.
- `docs/design/dashboard/README.md:84` restates constraint C8 (no live
  updates) as a decision; fr-dp.md:240 and ui.md:22-23 repeat it too. Cite C8
  instead.
- `docs/adr/README.md:4` says code cites a record by number ("ADR 0001"), but
  most code comments cite the path (`docs/adr/0005-…`). Pick one form and make
  the code follow it.
- "A project is a directory holding `.tasks/`" is stated in about eight places
  (README.md:7,59,79; data.md:6,70; fr-dp.md:83,234; ui.md:75), and "a clone
  and its worktree share a name" in three. README.md:79 with ADR 0004 owns the
  first; data.md and ui.md should link and keep only their own facts.
- `dashboard/src/model/refs.ts:57` (`namedKey` doc) says a ref without a
  namespace "is read from the referring project", which drops the fact that it
  takes the referring project's namespace; `project-name.ts:9-11` (the
  `Namespace` comment) states that rule too. Give the rule one owner (the
  `namedKey` doc, citing data.md "Ref grammar") and make the other point to it.
