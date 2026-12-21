#!/bin/sh
# Checks that README.template.md is the newest version kept in readme-versions/
# (ADR 0007). A change to the template adds the next number. Also checks that
# the template starts with a format marker that the session hook can read.
cd "$(dirname "$0")/../skills/tasks" || exit 1
newest=$(ls readme-versions/*.md | sort | tail -1)
if ! cmp -s README.template.md "$newest"; then
  n=$(basename "$newest" .md)
  echo "README.template.md differs from $newest: copy it to readme-versions/$(printf %02d $((${n#0} + 1))).md" >&2
  exit 1
fi
# The marker's version, which the session hook reads, has the form MAJOR.MINOR.
head -1 README.template.md | grep -q '^<!-- tasks-format: [0-9][0-9]*\.[0-9][0-9]*; ' \
  || { echo "README.template.md does not start with the tasks-format marker" >&2; exit 1; }
