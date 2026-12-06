---
description: Start the task dashboard for this directory, or for DIR, and print its URL
argument-hint: "[dir]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" *)
---
Start the task dashboard (read-only, on 127.0.0.1) and give the user its URL.

1. Run this with the Bash tool, `run_in_background: true`. Append one
   argument to it: an absolute path, in double quotes. If the arguments below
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

The server keeps running until the session ends, or until the user stops it
in Claude Code's `/tasks` list of background tasks. It shows every project
under the directory. A dep on a project outside that directory stays
unresolved. If the user wants to see such a dep, tell them to pass a parent
directory that holds both the project and the project it depends on.
