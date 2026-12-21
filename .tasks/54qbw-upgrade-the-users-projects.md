---
status: todo
tags: [migration, size-m]
---
# Bring the user's projects to format 2.1

## Goal
Part of Tqpa6m. Every project under the user's projects root gets the
current README, its own rules in `.tasks/POLICY.md`, and task files that
follow format 2.1. Each project is its own change, reviewed by its owners.
Tasks get size tags when next touched, as the size rule says.

## State
Two projects are upgraded. This one, whose README was an unedited copy, in
bcf555c. The one with the most local README edits in a commit of its own:
its edits were checked against the nearest template, and only its own tag
rule went to `POLICY.md`, since the skill now says the rest. Its 82 tasks
that said `status: blocked` say `status: todo` (the 2.0 step).

## Next
Run the upgrade in the other projects, one change each. The session hook in
each one says what it needs.
