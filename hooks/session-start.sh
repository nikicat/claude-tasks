#!/bin/sh
# Tells Claude the open tasks of the project at session start, and prints nothing
# outside a project. The project is the nearest directory at or above the session's
# directory that holds .tasks/, so the hook needs no VCS (ADR 0004).
# It also compares the format of the project's files with the skill's (ADR 0007).

# Claude Code runs hooks in the session's directory.
root=$PWD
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

# The format of the project's README against the skill's (ADR 0007). The skill's
# is the marker on the first line of its template.
format() { sed -n '1s/^<!-- tasks-format: \([0-9]*\.[0-9]*\);.*/\1/p' "$1"; }
plugin=${CLAUDE_PLUGIN_ROOT:-$(dirname "$0")/..}
ours=$(format "$plugin/skills/tasks/README.template.md")
if [ -f "$tasks/README.md" ] && [ -n "$ours" ]; then
  theirs=$(format "$tasks/README.md")
  if [ -z "$theirs" ]; then
    echo "The project's .tasks/README.md has no format marker, so it predates format $ours. Propose the upgrade in the tasks skill's \"Format\" section."
  elif [ "$theirs" != "$ours" ]; then
    gap=$(echo "$theirs $ours" | awk '{ split($1, t, "."); split($2, o, ".")
      if (t[1] != o[1]) d = t[1] < o[1] ? "major behind" : "major ahead"
      else d = t[2] < o[2] ? "minor behind" : "minor ahead"; print d }')
    case $gap in
      "minor behind") advice="An upgrade is available: propose it once (tasks skill, \"Format\"). The files work as they are." ;;
      "major behind") advice="Upgrade the project before editing its tasks: propose it now (tasks skill, \"Format\")." ;;
      "minor ahead") advice="The plugin has an update; until then the skill keeps working here." ;;
      "major ahead") advice="Tell the user to update the tasks plugin; until then, don't edit tasks here." ;;
    esac
    echo "This project's task format is $theirs, and the tasks skill's is $ours. $advice"
  fi
fi
[ -f "$tasks/POLICY.md" ] && echo "This project has its own rules in .tasks/POLICY.md: read it before you create or edit tasks."

# hooks.json passes "compact" after a compaction.
if [ "$1" = compact ]; then
  echo "The conversation was just compacted. If the work in progress is not yet captured in a task file, or a task's state/next step is stale, propose promoting or updating it now."
fi
