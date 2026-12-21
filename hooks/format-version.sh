# The one reader of the tasks-format marker, which the session hook and the tests
# source so that they agree on its grammar (ADR 0007).

# Prints the format version, MAJOR.MINOR, of the marker on the first line of the
# given file. Prints nothing when that line is no marker.
format_version() { sed -n '1s/^<!-- tasks-format: \([0-9][0-9]*\.[0-9][0-9]*\);.*/\1/p' "$1"; }
