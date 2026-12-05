#!/bin/sh
# Tells Claude the open tasks of the project at session start, and prints nothing
# outside a project. The project is the nearest directory at or above the session's
# directory that holds .tasks/, so the hook needs no VCS (ADR 0004).
input=$(cat)
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')
source=$(printf '%s' "$input" | jq -r '.source // empty')
root=$(cd "${cwd:-.}" 2>/dev/null && pwd) || exit 0
until tasks=$root/.tasks; [ -d "$tasks" ]; do
  [ "$root" = / ] && exit 0
  root=$(dirname "$root")
done

echo "This project tracks tasks in .tasks/ (see the tasks skill). Open tasks:"
names=
for f in "$tasks"/*-*.md; do
  [ -e "$f" ] || continue
  name=$(basename "$f")
  names="$names$name
"
  status=$(sed -n 's/^status: *\([a-z]*\).*/\1/p' "$f" | head -1)
  title=$(sed -n 's/^# //p' "$f" | head -1)
  echo "- ${name%.md} [$status] $title"
done
[ -n "$names" ] || echo "- (none)"

# The tasks skill's "New" section says why ids can clash.
printf '%s' "$names" | awk -F- '{ n[$1]++; files[$1] = files[$1] (n[$1] > 1 ? ", " : "") ".tasks/" $0 }
  END { for (id in n) if (n[id] > 1) print "Duplicate task id " id ": " files[id] ". Ask the user which file to rename to a fresh id, then fix the references to it." }'

if [ "$source" = compact ]; then
  echo "The conversation was just compacted. If the work in progress is not yet captured in a task file, or a task's state/next step is stale, propose promoting or updating it now."
fi
