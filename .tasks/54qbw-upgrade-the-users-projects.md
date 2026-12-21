---
status: todo
deps: [Tm9mf7, Ta6mk5]
tags: [migration, size-m]
---
# Bring the user's projects to format 2.1

## Goal
Part of Tqpa6m. Every project under the user's projects root gets the
current README, its own rules in `.tasks/POLICY.md`, and task files that
follow format 2.1. On 2026-12-21 three READMEs had lines of their own: a tag
policy (location and size tags), comments on the front matter, and a
rewording of the rules. Only one project's tasks had size tags; the other
projects' tasks get sizes when next touched, as the size rule says.

Each project is its own change, reviewed by its owners.

## Next
Run the upgrade in the project with the most local README edits first, and
check the proposal it makes before doing the rest.
