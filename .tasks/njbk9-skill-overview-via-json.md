---
status: blocked
deps: [T31vb9, Tv5t86]
tags: [skill]
---
# Tasks skill: overview and refs through the dashboard's json command

part of Txw5yy

## Goal
Replace the skill's shell loops for "what's open", planning, ref resolution
and dependency state with `node ${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs
json [DIR]`. That needs the resolved and derived output (T31vb9) and a bundled
`dist/server.mjs` that runs without `node_modules` (Tv5t86; the server bundle
could be split out earlier if this step should come first).
