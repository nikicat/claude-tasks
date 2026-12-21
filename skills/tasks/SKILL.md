---
name: tasks
description: Track tasks as plain Markdown files in each project's `.tasks/`. One file per open task, deleted when done; with git, history is the archive. Cross-project deps via `name#Tid`, and an overview across all the user's projects. Promotes ad-hoc work to a tracked task when it outgrows the session. Use when the user wants to add, list, start, or finish a task, or make one wait on another, asks "what's open/next", wants to plan their day/week across projects, wants task tracking set up in a project, references a task id like T7kq2x, api#Tm3xaj or someone-else/lib#Tm3xaj, or when working in a project that has `.tasks/`.
---

# Tasks as files

No tool, no database, no VCS required. A **project** is any directory that
holds a `.tasks/` directory, and its open tasks live there. A closed task is
a deleted file. Every project has its own tasks, and the overview comes from
scanning the projects root. Git adds history, owners and names from remotes;
everything that needs it is in "With git" at the end.

**The projects root** is the directory that holds all the user's projects,
such as `~/src` or `/workspaces`. The dashboard's commands below find a
project only down to a set number of levels below the root. That number is
the search depth
([ADR 0006](${CLAUDE_PLUGIN_ROOT}/docs/adr/0006-bounded-project-search.md)).
The `--depth` option or the `CLAUDE_TASKS_DEPTH` environment variable sets
it, to a number or to `any`. The `--help` output gives the default. There is
no fixed default root. Use the directory the user names, or the one their
memory or `CLAUDE.md` records. Otherwise ask once, suggest the directory above the
current project, and offer to remember the answer. In the commands below,
`$ROOT` stands for it. Write the path in its place. Write it as an absolute
path, with `~` expanded, such as `/home/me/src`. The commands put `$ROOT` in
quotes, and the shell does not expand `~` inside quotes.

**Only projects that already have `.tasks/` are tracked.** Never create
`.tasks/` unless the user asks to set up tracking. The directory is `.tasks/`,
not `tasks/`, because plain `tasks/` is already a code directory in many
projects (Hardhat, Celery, …).

## Layout

```
~/src/acme/api/.tasks/
  README.md                    # quick reference for humans, generated (see Format)
  POLICY.md                    # optional: the project's own rules (see Project policy)
  7kq2x-fix-login-timeout.md
  p2fen-add-export.md
```

Task files are `xxxxx-short-slug.md`, a 5-character random id plus a
kebab-case slug. Ids are random so that tasks created in parallel, on
different branches or machines, never need coordinating (see New). Older
projects may have 4-digit ids like `0007`; keep them, don't rename. Always glob
`.tasks/*-*.md` so `README.md` and `POLICY.md` are skipped. There is no `done/`
directory.

```markdown
---
status: todo                              # todo | doing
deps: [Tc9wdr, billing#Tm3xaj]              # optional
due: 2026-11-07                           # optional
tags: [backend, size-s]                   # holds a size tag (see Size)
---
# Fix login timeout

## Goal
Why this matters and what "done" means.
## Decisions
- Chose X over Y because …
## Ruled out
- Tried Z: fails because … (so nobody tries it again)
## State
Where the work stands: branch, what's working, what isn't.
## Next
The concrete next step.
```

Keep the front matter to those keys. Add another one only when the user asks
for it. Sections are optional: a fresh task may be just a title and a Goal.

**Size.** Every task you create or update carries one size tag. The size
tags and the time each one stands for are listed in `README.template.md` in
this skill's directory. They live there so that people who read
`.tasks/README.md` have them too.

Estimate it from the Goal and Next, and say the size you chose when you tell
the user about the task. When you update a task that has none, add one. Change
it when the work turns out bigger or smaller. An umbrella's size counts only
what is left in it beyond its steps (see "One task, one step"). Leave the
tag out only when the user says so, or when the project's `POLICY.md` sets
another rule.

The body is a snapshot of the current state, not a log. Rewrite State and
Next; don't append diary entries.

## Lifecycle within a session

At session start, a hook lists the project's open tasks. If the user's request
matches one of them, that's the current task: set it to `doing` if it isn't
already.

**Promote ad-hoc work.** Every request starts untracked: don't create a task
for "commit this" or "fix that". Propose a task when a signal appears:

1. **It won't finish now:** the user is wrapping up, or the context was
   compacted, with the work still open.
2. **Something is deferred:** "later", "out of scope", "separate PR", or a
   follow-up noticed while working. Each becomes its own task, not a TODO
   comment in the code.
3. **The scope grew:** a second change is needed, an approach failed or had
   to change, or the "quick fix" became an investigation.
4. **It came back:** this topic was left unfinished by an earlier session.
5. **The user says so:** "track this", "make a task".

Proposing is one line plus a draft: *"Promote to
`.tasks/m3xaj-fix-retry-loop.md`? (goal / found so far / next step)"*. On
yes, write the file and fill the sections from what the session already
knows. For 2 and 5, just create it, since the user has effectively already
said yes.

**Update the current task at checkpoints**, without asking: before a change is
handed over (a commit, with git), when a decision is made or an approach is
ruled out, and when the user is wrapping up. Rewrite State and Next so that a
fresh session could resume from the file alone. The user reviews these edits
like any other change.

**One task, one step.** A task is a single deliverable: one change, such as a
commit or a PR. When a task turns out to have several steps (a plan with
stages, a list of things to fix, or work that needs several changes), don't
keep the same file open and rewrite its State and Next after each step.
Instead:

1. Turn it into an **umbrella task**. Keep its Goal and the Decisions or
   Ruled out entries that apply to the whole effort. Replace State and Next
   with a short note on how the steps fit together. It stays `todo`: its
   deps make it blocked while any step is open (see "Blocked and ready
   come from the deps").
2. File each step as **a new task** with its own id. Give each one its own
   Goal, and add `part of T7kq2x` (the umbrella's id) to its body. When one
   step has to wait for another, put that step in its `deps`.
3. List every step in the umbrella's `deps`. The umbrella is then
   **ready** when they are all closed. Close it after a final check that the
   overall Goal is met.

Each step is then closed with the change that finishes it. Don't close
the steps in a checklist inside the umbrella. A step found later becomes
another step, added to the umbrella's `deps`. Do the split as soon as the
steps are known, often when the task is first planned. Don't wait until
several steps are already done. It is the "scope grew" signal from the
promotion list above, applied to an existing task, so it needs no approval.
Just tell the user which tasks you filed.

**Close** by deleting the file along with the change that resolves it (see
Done).

**Migrate on next touch.** If the project has `.tasks/` and also a
`STATUS.md`, `PLAN.md`, `TODO.md` or similar, propose once per session to turn
its open items into tasks and delete the converted parts. Don't do it without
asking.

**Whose tasks.** Without git, every task is the user's. With git, see "With
git", Owners.

## Referring to tasks

A reference names a project by its **name**, not by its local path, because
each person's directory layout is different. A project's name is its
directory's name. A git checkout may be named by its remote instead (see
"With git", Names from the remote). The id always carries a `T` prefix, so
that GitHub and similar trackers don't link `#12` to an issue or PR. File
names stay `7kq2x-slug.md`.

- Same project: `T7kq2x`.
- Another project: `billing#T7kq2x`.

When writing a reference, use the shortest form that's unambiguous from the
project the task is in.

**Resolve references** with the task list (see "Overview and planning"). It
resolves every dep in the projects under the projects root, as
`${CLAUDE_PLUGIN_ROOT}/docs/design/dashboard/data.md`, "Resolution" says. A
ref with a project name, such as `billing#T7kq2x`, can name several projects.
The `waits-on` column then lists each copy of the task. Look up the line of
each copy, and tell the user when their planning or title differ.

This command prints the header and the line of one task. Replace
`acme-billing` with the project's directory under the root, as the `project`
column shows it. Replace `T7kq2x` with the task's id.

```sh
node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" list "$ROOT" \
  | awk -F'\t' 'NR == 1 || ($1 == "acme-billing" && $2 == "T7kq2x")'
```

To look up a task that `waits-on` or `needed-by` lists, match the entry
against the `file` column instead:

```sh
node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" list "$ROOT" \
  | awk -F'\t' 'NR == 1 || $7 == "acme-billing/.tasks/7kq2x-fix-login.md"'
```

**A personal tasks project** (say `tasks`, anywhere under the projects root,
usually private) holds two kinds of task: work that isn't tied to any project,
and umbrella tasks (see "One task, one step") that span projects. Such an umbrella
lists its steps in other projects in `deps` with references, so it shows as ready
once they are all closed. Each step says `part of tasks#Th4tzb` in its
body. If the tasks project is private, leave that backlink out of steps in
shared projects, because others can't resolve it.

**Dependency state** comes from the task list. A dep is in one of three
states:

1. **Open**: the `waits-on` column lists it.
2. **Missing**: the `unresolved` column lists it as `T7kq2x:missing`. With
   git, tell a closed task from an id that never existed (see "With git").
3. **No project**: the `unresolved` column lists it as
   `billing#T7kq2x:no-project`. The causes are listed in
   `${CLAUDE_PLUGIN_ROOT}/docs/design/dashboard/data.md`, "Resolution". Look
   for the project at any depth:

   ```sh
   node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" projects --depth any "$ROOT"
   ```

   If it is there, tell the user which depth would find it. Otherwise, tell
   the user that the dep names no project.

**Blocked and ready come from the deps**, never from `status:`
([ADR 0005](${CLAUDE_PLUGIN_ROOT}/docs/adr/0005-blocked-is-derived.md)).
The task list gives them in its `planning` column (see "Overview and
planning"). Never write `status: blocked`. A file that still has it reads as
`todo`. The upgrade to 2.0 rewrites it (see "History").

## Operations (in one project)

**New.** Draw a random 5-character id from `0-9a-z` without `i l o u`
(Crockford Base32: `i`/`l` pass for `1`, `o` for `0`, and no `u` keeps ids
from spelling obscenities), and redraw if a task file already uses it. With
git, also redraw if history ever used it (see "With git").

```sh
bash -c 'used=$(ls .tasks | sed -n "s#^\([0-9a-z]\{5\}\)-.*#\1#p")
  while id=$(LC_ALL=C tr -dc 0-9abcdefghjkmnpqrstvwxyz </dev/urandom | head -c5)
    printf "%s\n" "$used" | grep -qx "$id"; do :; done; echo "$id"'
```

Two people or branches that haven't seen each other can still draw the same
id, but rarely: about 0.03% when each adds 100 tasks. The session hook warns
when it happens, and says what to do.

Create the file with `status: todo`. If `.tasks/README.md` is missing, copy
`README.template.md` from this skill's directory there in the same step.
That README is at the current format, so nothing needs upgrading.

**List.** Run the task list (see "Overview and planning"), and keep the
header and this project's lines. Replace `acme-billing` with the project's
directory under the root. Show id, planning and title.

```sh
node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" list "$ROOT" \
  | awk -F'\t' 'NR == 1 || $1 == "acme-billing"'
```

**Start.** Set `status: doing`.

**Wait on another task.** Add it to `deps`; the status stays as it is. A wait
on something that isn't a task, such as a review or a release, goes in the
body, or becomes a task of its own that this one deps on.

**Done.** Delete the file (`rm .tasks/7kq2x-*.md`) along with the change that
resolves it, so the same change closes the task and ships the fix. Before you
delete it, look up its line (see "Resolve references"). The `needed-by`
column lists the tasks that wait on it, so note them. After you delete the
file, run the task list again, and find the noted tasks in its `file` column.
Tell the user which of them it now shows as `ready`.

## Project policy

A project may keep its own rules in `.tasks/POLICY.md`: its tag vocabulary,
another size scale or none, extra workflow rules. It is prose, with no
schema. Read it whenever you work with the project's tasks; the session hook
reminds you when it exists. Rules apply in this order, each overriding the
one before: this skill, then `POLICY.md`, then what the user says in the
session.

The project owns `POLICY.md`, and the skill owns `.tasks/README.md`. Never
put the project's rules in the README, since an upgrade replaces it. Never
rewrite `POLICY.md` unless the user asks; an upgrade may only propose lines
to add to it (see Format). Don't create it until there is a rule to put in
it.

## Format

A project's files follow a format version, `MAJOR.MINOR`, written in the
marker on the first line of `.tasks/README.md`:

```
<!-- tasks-format: MAJOR.MINOR; ... -->
```

The skill's format version is the marker on the first line of
`README.template.md` in this skill's directory. A README with no marker is
at format 1.0. The version changes only when what a project carries
changes meaning, not with the plugin's version ([ADR 0007](${CLAUDE_PLUGIN_ROOT}/docs/adr/0007-format-version-and-project-policy.md)).
A minor gap is safe to ignore: an older skill can work with files of a newer
minor version. A major gap is not: an older skill would misread them.

At session start the hook names the gap between the two versions. Here is
what to do for each gap:

- **Minor behind:** propose the upgrade once. If the user declines, keep
  working, and don't propose it again in the session.
- **Major behind:** propose the upgrade before you create or edit a task.
  Until the user accepts, only read the tasks.
- **Minor ahead:** the plugin has an update. Keep working.
- **Major ahead:** tell the user to update the plugin
  (`claude plugin update tasks@nikicat`). Until then, only read the tasks.

### History

Each version, and the upgrade that brings a project's files to it from the one
before:

- **1.0:** every README without a marker. `status: blocked` was a status.
- **2.0** ([ADR 0005](${CLAUDE_PLUGIN_ROOT}/docs/adr/0005-blocked-is-derived.md)):
  blocked and ready come from the deps. Upgrade: in each task file, rewrite
  `status: blocked` to `status: todo`. If its body doesn't already say what
  it waits on, and the wait isn't in `deps`, keep the reason in the body.
- **2.1** ([ADR 0007](${CLAUDE_PLUGIN_ROOT}/docs/adr/0007-format-version-and-project-policy.md)):
  the README carries the marker and is generated, the project's own rules go
  in `POLICY.md`, and every task carries a size tag. Upgrade: none. Tasks get
  their size tag when they are next created or updated, as Size says.

### Upgrade

An upgrade is one change in the project. Show the user what it will do, and
on yes:

1. Apply the upgrade of each version in the history after the project's
   version, in order.
2. Upgrade the README. Every version of the template the skill has shipped
   is in `readme-versions/` in this skill's directory, oldest first. Compare
   the README with them, ignoring carriage returns:

   ```sh
   for v in "${CLAUDE_PLUGIN_ROOT}"/skills/tasks/readme-versions/*.md; do
     tr -d '\r' < .tasks/README.md | cmp -s - "$v" && echo "$v"
   done
   ```

   - **It matches one:** it is an unedited copy. Replace it with
     `README.template.md`.
   - **It matches none:** the project edited it. Diff it against each
     version and take the nearest, the one with the fewest changed lines.
     Show the user that diff, and propose where each of the project's own
     lines goes. A rule goes into `POLICY.md`, worded as a rule. A line whose
     content the current template already covers is dropped. On yes, write
     `POLICY.md` (add to it if it exists), then replace the README with
     `README.template.md`.
3. Tell the user the project is at the new version, and what changed.

A project shared with others is upgraded by one change that its owners
review, like any other.

## Overview and planning (all projects)

The task list covers every open task under the projects root. The
dashboard's `list` command prints it:

```sh
node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" list "$ROOT"
```

It prints a header line, then one tab-separated line per task, in planning
order (`${CLAUDE_PLUGIN_ROOT}/docs/design/dashboard/data.md`, "Derived
attributes", rank). The columns are:

- `project`: the project's directory under the root;
- `id`: the task's id;
- `planning`: `doing`, `ready`, `blocked` or `other`
  ([ADR 0005](${CLAUDE_PLUGIN_ROOT}/docs/adr/0005-blocked-is-derived.md));
- `waits-on`: the open tasks it waits on;
- `needed-by`: the open tasks that wait on it;
- `unresolved`: its deps that name no open task, with their state;
- `file`: the task file, in the form below;
- `title`: the task's title.

The `file` column, and each entry of a column that lists tasks, is the path
of a task file under the root, such as `work/api/.tasks/7kq2x-fix-login.md`.
Entries are separated by spaces. In each path, `%` and space are written as
`%25` and `%20`. Such a path is not a ref. To put the task in `deps`, write a
ref as "Referring to tasks" says. The list leaves out a task when the name of
its file, or of a directory above it, holds a tab or a line break. The list
also leaves out due dates. This prints the tasks that have one:

```sh
(cd "$ROOT" && node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" list . \
  | cut -f7 | tail -n +2 \
  | awk '{ gsub(/%20/, " "); gsub(/%25/, "%"); print }' \
  | tr '\n' '\0' | xargs -0 grep -H '^due:')
```

When the user asks "what's open", or to plan their day or week, group the
tasks by project and then rank them:

1. `doing`, since it is already in flight.
2. Overdue, or due within the planning window.
3. Ready, in the order the list gives.
4. Blocked, listed with what each one waits on.

Propose an order that fits the window and ask the user to adjust it. The plan
isn't stored anywhere: it is derived from the files each time.

**Dashboard.** When the user wants to see the tasks rather than read a list,
or to browse their dependency chains, point them to
`/tasks:dashboard "$ROOT"`. Refs resolve only between the projects under the
directory that the command is given, so give it the projects root.

## Setup in a new project

`mkdir .tasks`, then create the first task (see New), which adds
`.tasks/README.md`. Don't add an index, a template task, or a script.

## With git

Everything above works without a VCS. In a git checkout, git adds these. The
user's git rules still apply: staging and committing need their approval.

**History is the archive.** A closed task and every old version of a task
stay in history:

- list closed tasks: `git log --relative --diff-filter=D --format='%h %ad %s' --date=short --name-only -- .tasks/`
- read a closed task: `git show '<commit>^:./.tasks/7kq2x-fix-login-timeout.md'`
- find work by id: `git log --grep T7kq2x` plus `git log -- '.tasks/7kq2x-*'`
- search all task text ever written: `git log -S '<text>' -- .tasks/`
- the Claude sessions that touched a task: the `Claude-Session:` trailers in
  `git log -- '.tasks/7kq2x-*'`. Don't record session ids in the task file.

**Commit messages.** The commit that deletes a task file (see Done) says
`(task T7kq2x)` in its message, never `closes`/`fixes` followed by an id,
since those are GitHub's issue-closing keywords.

**Done or a typo.** A `missing` dep (Dependency state, case 2) is **done**
when `git -C "$d" log --diff-filter=D --format=%h -- '.tasks/xxxxx-*'` prints
a commit. Here `$d` is the directory of the project that the ref names. For a
ref like `T7kq2x`, `$d` is the task's own project. For a ref like
`billing#T7kq2x`, look `$d` up with the `projects` command. It prints every
project under the root, including those with no open tasks, with its path and
its name, such as `acme/billing`. When the ref leaves out the namespace, add
the referring repo's namespace (see below). Then look the name up:

```sh
d="$ROOT/$(node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" projects "$ROOT" \
    | awk -F'\t' '$2 == "acme/billing" { print $1; exit }')"
```

The clone may be stale, so offer to `git -C "$d" fetch` and check
`origin/HEAD` when it matters. When no commit deleted the file, the id never
existed there. Report it, though it doesn't block.

**Ids are never reused.** When drawing a new id, take the used ids from
history too, deleted tasks included, with this `used=` line in New's snippet:

```sh
used=$({ ls .tasks; git log --relative --all --format= --name-only -- .tasks/; } 2>/dev/null \
    | sed -n "s#^\(\.tasks/\)\{0,1\}\([0-9a-z]\{5\}\)-.*#\2#p")
```

**Owners.** Shared repos have teammates, so every task has an owner: the
author of the commit that added the file.

```sh
git log --diff-filter=A --format='%an <%ae>' -- '.tasks/7kq2x-*' | tail -1
```

You may update or close the user's own tasks (git `user.email`) freely. For a
task someone else created, ask the user before changing anything except
appending to Decisions or Ruled out. A task that isn't committed yet belongs
to the user.

**Names from the remote.** A git checkout is named by its origin remote, as
`namespace/repo`, because directory names don't reliably match remote names
(`acme-tracing` may be a clone of `tracing`). The namespace is the user or
organization that owns the remote, such as `acme`. A checkout with no remote
keeps its directory name. References use the remote's forms:

- Same namespace as this repo: `billing#T7kq2x`. This is the usual form.
- Different namespace: `someone-else/lib#T7kq2x`. Use it only when the
  namespace differs from the current repo's. A personal tasks repo in another
  namespace refers to its umbrellas' steps this way.

The task list uses these names. The clones of one remote, such as
worktree-style copies of a repo, share one name. A fork has a remote of its
own, and so a name of its own.

**Progress over a period** counts the task files deleted in each project.
The `projects` command lists the projects:

```sh
node "${CLAUDE_PLUGIN_ROOT}/dashboard/dist/server.mjs" projects "$ROOT" | tail -n +2 | cut -f1 \
  | while IFS= read -r p; do
  n=$(git -C "$ROOT/$p" log --since="1 week ago" --diff-filter=D --format= --name-only -- ".tasks/*-*" 2>/dev/null | grep -c .)
  [ "$n" -eq 0 ] || echo "$p $n"; done
```
