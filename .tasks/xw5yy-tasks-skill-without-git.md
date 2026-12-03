---
status: todo
tags: [skill]
---
# Tasks skill without git

## Goal
The `.tasks/` approach should work without git, or under any VCS. The skill
(`skills/tasks/SKILL.md`), the session hook and `.tasks/README.md` still assume
git: a closed task is a file deleted in a commit and found through git
history, a task's owner is the author of the commit that added it, repos are
named by their git remote, new ids are checked against git history, and
progress is counted from deletion commits. Make git one option instead of a
requirement, as the dashboard did (docs/adr/0004-no-vcs-dependency.md).

## Next
List each git assumption in SKILL.md, hooks/session-start.sh and
README.template.md, and propose for each a VCS-free rule plus an optional git
enhancement.
