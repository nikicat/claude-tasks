---
status: todo
deps: [T1ab8n, Tn92x9, Tnjbk9]
tags: [skill]
---
# Tasks skill without git

## Goal
The `.tasks/` approach works without git, or under any VCS. The skill
(`skills/tasks/SKILL.md`), the session hook and `.tasks/README.md` have a
VCS-free core, and git adds optional extras, as the dashboard does
(docs/adr/0004-no-vcs-dependency.md).

## Decisions
- Done = delete the file in the change that resolves the task, as today.
  Without a VCS there is no archive, and a missing dep reads as "closed or
  unknown", which counts as cleared for *ready* (as in the dashboard).
- Without a VCS, every task is the user's own. With git, the commit author
  stays the owner, and Claude asks before changing others' tasks.
- New ids are checked against current files; with git, also against history.
- Projects are named by their directory; with git, by the origin remote.
- The overview ("what's open", planning) and ref resolution use the
  dashboard's `list` command, so the skill and the dashboard share one
  implementation. `list` prints plain text, so the skill needs no JSON tool.
  Skill users then need node >= 26.
- "Newest clone wins" goes away: every project is listed.

## State
Split into steps: T1ab8n (skill text), Tn92x9 (session hook) and Tnjbk9 (overview
through `list`, after the resolver and a bundled server).
