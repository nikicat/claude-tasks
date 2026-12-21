# ADR 0007: A format version in each project, and project policy in a file of its own

Status: Accepted · 2026-12-21

## Context

Each project carries `.tasks/README.md`, copied from the skill's
`README.template.md` when its first task was created. The copy is never
updated. On 2026-12-21 the 23 projects in one projects root held seven
variants. Four match one of the template's past versions, so they are copies
from different times. The other three carry lines of their own: a tag policy
(a location tag and a size tag on every task), comments on the front matter,
and a rewording of the rules. Nothing tells an old copy from one that a
project edited on purpose, so neither the skill nor a person can update a
README without risking a project's own rules.

The skill also changes the format the projects carry. `status: blocked` was
dropped (ADR 0005), and every task now gets a size tag. A project whose files
follow an older format learns of the change only if someone reads the skill.

## Decision

- **The skill owns `.tasks/README.md`.** It is generated from the template
  and never edited by hand. Its first line is a marker with the format
  version:
  `<!-- tasks-format: MAJOR.MINOR; ... -->`.
- **The project owns `.tasks/POLICY.md`.** It holds the project's own rules.
  The skill never rewrites it without being asked. Neither file name has a
  dash, so neither is read as a task file. The skill's `SKILL.md`, in
  "Layout" and "Project policy", says how the skill uses both files.
- **Rules apply in this order:** the skill's defaults, then `POLICY.md`, then
  what the user says in the session.
- **The format version is `MAJOR.MINOR`, not the plugin's version.** It
  changes only when what a project carries changes meaning: a front matter
  key or value, the layout, or a rule that a person reading the README needs.
  A dashboard fix or a rewording of the skill does not change it, so there is
  no patch level.
  - **MINOR** goes up for an addition that an older skill can ignore safely,
    such as an optional key, a recommended tag or a README section.
  - **MAJOR** goes up when an older skill would misread the files, such as a
    renamed key, a changed meaning of a value, or a moved layout.

  Teammates on one shared project may have skills at different format
  versions. The two levels say which gap is safe. A teammate whose skill is
  one minor version behind keeps working. A teammate whose skill is a major
  version behind must update the plugin first.
- **`SKILL.md` keeps a format history.** Its "History" section lists each
  version and the upgrade that brings a project's files to it.
- **The session hook compares the project's format version with the
  skill's,** and prints one line about the gap. `SKILL.md`, in "Format",
  says what Claude does for each gap.
- **A README is matched against the past templates before it is
  replaced.** A README that matches none has local edits, and Claude shows
  them so that no project rule is lost. The plugin ships the text of every
  version of the template, not just a hash. Showing the local edits needs
  the text of the nearest template. An installed plugin may not be a git
  checkout, so the old templates cannot come from git history. And `cmp` is
  POSIX, where `sha256sum` is not. `SKILL.md`, in "Upgrade", says how a
  project is upgraded.
- **`POLICY.md` is prose for Claude to follow,** with no schema. If the hook
  or the dashboard ever needs a setting from it, the setting goes in a YAML
  front matter block at the top of `POLICY.md`.

## Consequences

- A skill update reaches every project at its next session, through one
  proposal that the user accepts or declines.
- A project's own rules survive every upgrade, because no upgrade writes
  `POLICY.md`.
- Every existing project starts with no marker, and its first upgrade asks
  about any local edits once.
- The plugin keeps every version of the template, a few kilobytes each, and
  a check fails when the template changes without a new version kept.
- Size stays a tag (`size-s`). A front matter key (`size: s`) would be
  cleaner, and the dashboard could sort by it. But the size tags already
  written would move into the key, which changes what a task file means to
  an older skill. So the key would need a major format bump. This record's
  upgrade path is what such a change would use.
