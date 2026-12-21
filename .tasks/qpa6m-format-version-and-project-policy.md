---
status: todo
deps: [T582ar, Tm9mf7, Ta6mk5, T54qbw]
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
Umbrella. T582ar adds the marker, the format history and POLICY.md to the
skill; Tm9mf7 makes the hook compare versions; Ta6mk5 upgrades READMEs that
have no marker; T54qbw upgrades the user's projects.
