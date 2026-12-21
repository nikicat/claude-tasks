---
status: todo
deps: [T582ar]
tags: [skill, size-s]
---
# A README without a format marker is upgraded from the past templates

## Goal
Part of Tqpa6m. The plugin ships the hash of every past version of
`README.template.md`, taken from git history (eight versions on 2026-12-21,
from 563c0b0 to 5309270). SKILL.md says how to upgrade a README with no
marker (ADR 0007): one that matches a hash is replaced by the current
template; one that matches none is shown against its nearest template, and
Claude proposes moving its own lines to `.tasks/POLICY.md` before replacing
it.

Done means a check fails when the template changes without its hash being
added.

## Next
Write the hash list and the check that keeps it current with the template.
