---
status: todo
tags: [skill]
---
# Session hook without git

part of Txw5yy

## Goal
`hooks/session-start.sh` finds the project as the nearest directory upward
that holds `.tasks/`, instead of `git rev-parse --show-toplevel`. Its
duplicate-id warning names both files and asks which to rename, without
`git log`. It still needs only `jq`.
