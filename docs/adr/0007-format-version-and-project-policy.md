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
- **The project owns `.tasks/POLICY.md`.** It holds the project's own rules:
  its tag vocabulary, another size scale or none, extra workflow rules. The
  skill reads it whenever it works in the project and never rewrites it
  without being asked. Neither file name has a dash, so the `.tasks/*-*.md`
  glob of task files skips both.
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

  A shared project has teammates on different plugin versions, and the two
  levels tell them apart: a teammate one minor version behind keeps working,
  and one a major version behind must update first. Format 1.0 is every
  README before the marker, 2.0 is ADR 0005's `blocked` rule, and 2.1 adds
  the marker, `POLICY.md` and the size tag.
- **`SKILL.md` keeps a format history:** for each version, what changed and
  how to bring a project's files to it, such as "rewrite `status: blocked` to
  `status: todo`".
- **The session hook compares versions,** in one line each time:
  - the project is a minor version behind: an upgrade is available, and
    Claude proposes it when the user agrees;
  - the project is a major version behind: the upgrade is needed before the
    skill edits tasks. Claude proposes it: regenerate the README, which is
    safe because the skill owns it, and apply each step of the format history
    to the task files;
  - the project is a minor version ahead: the plugin has an update, and the
    skill keeps working;
  - the project is a major version ahead: the plugin must be updated before
    the skill edits tasks.
- **A README is matched against the past templates before it is
  replaced.** The plugin ships the text of every version of the template,
  not just a hash: showing local edits needs the nearest template's text, an
  installed plugin may not be a git checkout, and `cmp` is POSIX where
  `sha256sum` is not. A README that matches one is an unedited copy and is
  replaced. A README that matches none has local edits, whether it has no
  marker or someone edited it after all: Claude shows them against the
  nearest template and proposes moving them to `POLICY.md`.
- **`POLICY.md` is prose for Claude to follow,** with no schema. If the hook
  or the dashboard ever needs a setting from it, that setting goes in front
  matter then.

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
  cleaner, and the dashboard could sort by it, but older skills would drop
  it, so it would need a major format bump and a migration of the tags already written. This record's upgrade
  path is what such a change would use.
