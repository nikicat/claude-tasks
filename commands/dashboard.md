---
description: Start the task dashboard for this directory, or for DIR, and print its URL
argument-hint: "[--depth N|any] [dir]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" *)
---
Start the task dashboard (read-only, on 127.0.0.1) and give the user its URL.

1. Run this with the Bash tool, `run_in_background: true`. If the arguments
   below give a search depth (`--depth N` or `--depth any`), append it. The
   search depth is defined in
   [ADR 0006](${CLAUDE_PLUGIN_ROOT}/docs/adr/0006-bounded-project-search.md).
   Then append an absolute path, in double quotes. If the arguments below
   name a directory, use that directory. Expand a leading `~` to the home
   directory, and resolve a relative path against the session's working
   directory. If they name no directory, use the session's working directory.

   ```sh
   node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs"
   ```

   Arguments: $ARGUMENTS

2. Read the command's output until the command prints the dashboard's URL.
   The URL comes within a second or two. Reply with that URL and the
   directory, in one line. If the command exits instead, show its output to
   the user. The dashboard needs `node` 26 or newer, so an older `node` is one
   possible cause.
