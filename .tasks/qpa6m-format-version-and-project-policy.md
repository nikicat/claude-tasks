---
status: todo
deps: [T54qbw]
tags: [skill, size-xs]
---
# Projects carry a format version, and their own rules in POLICY.md

## Goal
A skill update reaches every project with `.tasks/` at its next session, and
no upgrade loses a project's own rules. ADR 0007 records the design: the
skill owns a versioned `.tasks/README.md`, the project owns `.tasks/POLICY.md`,
and the session hook proposes the upgrade.

Done means ADR 0007 is accepted, its parts are built, and the projects under
the user's projects root carry the current format.

## State
Umbrella. ADR 0007 is accepted, and the plugin parts are built (plugin
0.7.0): the template's marker and `readme-versions/`, SKILL.md's "Project
policy" and "Format", and the hook's version check. T54qbw upgrades the
user's projects.
