#!/bin/sh
# Runs the session hook in projects whose README is at each format, and checks
# the line it prints about the format (ADR 0007). Also checks the line that
# points to .tasks/POLICY.md.
hook=$(cd "$(dirname "$0")/.." && pwd)/hooks/session-start.sh
. "$(dirname "$hook")/format-version.sh"
template=$(dirname "$hook")/../skills/tasks/README.template.md
ours=$(format_version "$template")
major=${ours%.*} minor=${ours#*.}
tmp=$(mktemp -d) && trap 'rm -rf "$tmp"' EXIT
failed=0

# Runs the hook in a new project $tmp/NAME whose README starts with LINE, or that
# has no README when LINE is none. Checks that the output has a line matching
# PATTERN (grep -E), or no line about the format when PATTERN is empty.
expect() {
  mkdir -p "$tmp/$1/.tasks"
  [ "$2" = none ] || printf '%s\n# Tasks\n' "$2" > "$tmp/$1/.tasks/README.md"
  out=$(cd "$tmp/$1" && CLAUDE_PLUGIN_ROOT= sh "$hook")
  if [ -n "$3" ]; then
    echo "$out" | grep -Eq "$3" || { echo "FAIL $1: no line matches /$3/ in:"; echo "$out"; failed=1; }
  elif echo "$out" | grep -q 'format'; then
    echo "FAIL $1: unexpected format line in:"; echo "$out"; failed=1
  fi
}
# Prints the template's marker line with the given version in place of the skill's.
marker() { head -1 "$template" | sed "1s/$major\\.$minor/$1/"; }

expect current "$(marker "$ours")" ''
expect no-readme none ''
expect no-marker '# Tasks' 'format is 1\.0 \(no marker\).*a major version behind'
# A minor version behind exists only when the skill's minor version is above 0.
[ "$minor" -gt 0 ] && expect minor-behind "$(marker "$major.$((minor - 1))")" 'a minor version behind'
expect major-behind "$(marker "$((major - 1)).9")" 'a major version behind'
expect minor-ahead "$(marker "$major.$((minor + 1))")" 'a minor version ahead'
expect major-ahead "$(marker "$((major + 1)).0")" 'a major version ahead'
touch "$tmp/current/.tasks/POLICY.md"
expect current "$(marker "$ours")" 'own rules in \.tasks/POLICY\.md'
exit $failed
