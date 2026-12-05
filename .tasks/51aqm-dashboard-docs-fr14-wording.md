---
status: todo
tags: [dashboard, docs]
---
# Dashboard docs: FR1.4 names projects and the real parsers

## Goal
`docs/design/dashboard/fr-dp.md` FR1.4/DP1.4 says "every task in the chosen
clones" and "front-matter subset parser". There are no clones, and the front
matter is parsed with `yaml` + zod. Done means it says "every task of every
project" and "yaml + zod for the front matter; mdast for the title and
sections".

Found by the unsmell run of 2026-12-03 on lines its changeset did not touch
(split out of Tx2h53).
