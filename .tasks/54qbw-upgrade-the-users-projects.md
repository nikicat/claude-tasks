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
Two projects are upgraded in their working trees, not committed: this one,
whose README was an unedited copy, and the one with the most local README
edits. Its edits were checked against the nearest template; only its own
tag rule went to `POLICY.md`, since the skill now says the rest.

## Next
Have the user review that upgrade, then run it in the other projects. The
session hook in each one says what it needs.
