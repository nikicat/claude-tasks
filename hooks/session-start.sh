#!/bin/sh
# Tells Claude the open tasks of the project at session start, and prints nothing
# outside a project. The project is the nearest directory at or above the session's
# directory that holds .tasks/, so the hook needs no VCS (ADR 0004).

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

# Names the gap between the project's format version and the skill's (ADR 0007).
# The tasks skill's "Format" section says what to do for each gap. Prints nothing
# when the versions match or the project has no README.
format_gap() {
  plugin=${CLAUDE_PLUGIN_ROOT:-$(dirname "$0")/..}
  . "$plugin/hooks/format-version.sh"
  ours=$(format_version "$plugin/skills/tasks/README.template.md")
  [ -f "$tasks/README.md" ] && [ -n "$ours" ] || return 0
  theirs=$(format_version "$tasks/README.md")
  shown=${theirs:-"1.0 (no marker)"} theirs=${theirs:-1.0}
  if [ "${theirs%.*}" -lt "${ours%.*}" ]; then gap="a major version behind"
  elif [ "${theirs%.*}" -gt "${ours%.*}" ]; then gap="a major version ahead"
  elif [ "${theirs#*.}" -lt "${ours#*.}" ]; then gap="a minor version behind"
  elif [ "${theirs#*.}" -gt "${ours#*.}" ]; then gap="a minor version ahead"
  else return 0
  fi
  echo "This project's task format is $shown, and the tasks skill's is $ours. The project is $gap, so do what the tasks skill's \"Format\" section says for that gap."
}
format_gap
[ -f "$tasks/POLICY.md" ] && echo "This project has its own rules in .tasks/POLICY.md. Read it whenever you work with the project's tasks."

# hooks.json passes "compact" after a compaction.
if [ "$1" = compact ]; then
  echo "The conversation was just compacted. If the work in progress is not yet captured in a task file, or a task's state/next step is stale, propose promoting or updating it now."
fi
