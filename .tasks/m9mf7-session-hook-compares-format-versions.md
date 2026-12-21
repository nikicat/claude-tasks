---
status: todo
deps: [T582ar]
tags: [hook, size-s]
---
# The session hook compares the README's format with the skill's

## Goal
Part of Tqpa6m. `hooks/session-start.sh` reads the marker on the first line
of `.tasks/README.md` and compares it with the format the skill ships
(ADR 0007), as `MAJOR.MINOR`:
- a minor version behind: an upgrade is available;
- a major version behind: the upgrade is needed before tasks are edited;
- a minor version ahead: the plugin has an update;
- a major version ahead: the plugin must be updated before tasks are edited;
- no marker: one line pointing to the upgrade of unmarked READMEs (Ta6mk5).

The hook stays POSIX sh and needs no VCS (ADR 0004).

## Next
Decide where the skill's format version lives so that both the hook and
SKILL.md read one copy, such as a file next to the template.
