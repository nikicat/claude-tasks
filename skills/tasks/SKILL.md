---
name: tasks
description: Track tasks as plain Markdown files in each project's `.tasks/`. One file per open task, deleted when done; with git, history is the archive. Cross-project deps via `name#Tid`, and an overview by scanning ~/src. Promotes ad-hoc work to a tracked task when it outgrows the session. Use when the user wants to add, list, start, or finish a task, or make one wait on another, asks "what's open/next", wants to plan their day/week across projects, wants task tracking set up in a project, references a task id like T7kq2x, api#Tm3xaj or owner/repo#Tm3xaj, or when working in a project that has `.tasks/`.
---

# Tasks as files

No tool, no database, no VCS required. A **project** is any directory that
holds a `.tasks/` directory, and its open tasks live there. A closed task is a
deleted file. Every project has its own tasks, and the overview comes from
scanning `~/src`. Git adds history, owners and names from remotes; everything
that needs it is in "With git" at the end.

**Only projects that already have `.tasks/` are tracked.** Never create
`.tasks/` unless the user asks to set up tracking. The directory is `.tasks/`,
not `tasks/`, because plain `tasks/` is already a code directory in many
projects (Hardhat, Celery, …).

## Layout

```
~/src/acme/api/.tasks/
  README.md                    # quick reference for humans (from README.template.md)
  7kq2x-fix-login-timeout.md
  p2fen-add-export.md
```

Task files are `xxxxx-short-slug.md`, a 5-character random id plus a
kebab-case slug. Ids are random so that tasks created in parallel, on
different branches or machines, never need coordinating (see New). Older
projects may have 4-digit ids like `0007`; keep them, don't rename. Always glob
`.tasks/*-*.md` so the README is skipped. There is no `done/`
directory.

```markdown
---
status: todo                              # todo | doing; blocked or ready comes from deps
deps: [Tc9wdr, billing#Tm3xaj]              # optional
due: 2026-11-07                           # optional
tags: [backend]                           # optional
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
   deps make it blocked while any step is open (see Dependency state).
2. File each step as **a new task** with its own id. Give each one its own
   Goal, and add `part of T7kq2x` (the umbrella's id) to its body. When one
   step has to wait for another, put that step in its `deps`.
3. List every subtask in the umbrella's `deps`. The umbrella is then
   **ready** when they are all closed. Close it after a final check that the
   overall Goal is met.

Each subtask is then closed with the change that finishes it. Don't close
the steps in a checklist inside the umbrella. A step found later becomes
another subtask, added to the umbrella's `deps`. Do the split as soon as the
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

**Whose tasks.** Every task is the user's own, so you may update or close it
freely. With git, a task can belong to a teammate (see "With git", Owners).

## Referring to tasks

A reference names a project by its **name**, not by its local path, because
each person's directory layout is different. A project's name is its
directory's name; with git, the name comes from its remote (see "With git").
The id always carries a `T` prefix, so that GitHub and similar trackers don't
link `#12` to an issue or PR. File names stay `7kq2x-slug.md`.

- Same project: `T7kq2x`.
- Another project: `billing#T7kq2x`.

When writing a reference, use the shortest form that's unambiguous from the
project the task is in.

**Resolve a reference** to a project directory: look under `~/src` for a
directory with that name that holds `.tasks/`. When several match, check each
and report if they disagree.

**A personal tasks project** (say `tasks`, anywhere under `~/src`, usually
private) holds two kinds of task: work that isn't tied to any project, and
umbrella tasks (see "One task, one step") that span projects. Such an umbrella
lists its per-project subtasks in `deps` with references, so it shows as ready
once they are all closed. Each subtask says `part of tasks#Th4tzb` in its
body. If the tasks project is private, leave that backlink out of subtasks in
shared projects, because others can't resolve it.

**Dependency state.** Resolve the reference to a project `$d`, then:

1. `$d/.tasks/xxxxx-*.md` exists → **open**.
2. Otherwise → **closed or unknown**: the task was done, or the id never
   existed, or the project isn't here. With git, tell these apart (see "With
   git").

**Blocked and ready come from the deps**, never from `status:`. A `todo` task
is **blocked** while any of its deps is open, and **ready** when none is. A
dep that is closed or unknown doesn't block. Never write `status: blocked`: it
repeats `deps` and goes stale when a dep closes. A file that still says it
reads as `todo`; change it to `todo` when you next touch the file.

## Operations (in one project)

**New.** Draw a random 5-character id from `0-9a-z` without `i l o u`
(Crockford Base32: `i`/`l` pass for `1`, `o` for `0`, and no `u` keeps ids
from spelling obscenities), and redraw if a task file already uses it. With
git, also redraw if history ever used it (see "With git"), so ids are never
reused.

```sh
bash -c 'used=$(ls .tasks | sed -n "s#^\([0-9a-z]\{5\}\)-.*#\1#p")
  while id=$(LC_ALL=C tr -dc 0-9abcdefghjkmnpqrstvwxyz </dev/urandom | head -c5)
    printf "%s\n" "$used" | grep -qx "$id"; do :; done; echo "$id"'
```

Two people or branches that haven't seen each other can still draw the same
id, but rarely: about 0.03% when each adds 100 tasks. The session hook warns
when it happens; then ask the user which file to rename to a fresh id, and fix
the references to it.

Create the file with `status: todo`. If `.tasks/README.md` is missing, copy
`README.template.md` from this skill's directory there in the same step.

**List.** `grep -H '^status:' .tasks/*-*.md`. Show id, status and title.

**Start.** Set `status: doing`.

**Wait on another task.** Add it to `deps`; the status stays as it is. A wait
on something that isn't a task, such as a review or a release, goes in the
body, or becomes a task of its own that this one deps on.

**Done.** Delete the file (`rm .tasks/7kq2x-*.md`) along with the change that
resolves it, so the same change closes the task and ships the fix. Then check
whether this unblocks anything elsewhere:
`bash -c "grep -l '<name>#T7kq2x' ~/src/{*,*/*,*/*/*}/.tasks/*-*.md"`.

## Overview and planning (all projects)

Projects sit at depth 1 to 3 under `~/src`. This scan finds every open task:

```sh
bash -c "grep -H -e '^status:' -e '^due:' -e '^deps:' -e '^# ' ~/src/{*,*/*,*/*/*}/.tasks/*-*.md 2>/dev/null"
```

When the user asks "what's open", or to plan their day or week, group the
results by project and then rank them:

1. `doing`, since it is already in flight.
2. Overdue, or due within the planning window.
3. Ready (`todo` with no open deps). Prefer tasks that other tasks depend on,
   because finishing them unblocks the most.
4. Blocked (`todo` with open deps), listed with what each one waits on.

Propose an order that fits the window and ask the user to adjust it. The plan
isn't stored anywhere: it is derived from the files each time.

**Dashboard.** When the user wants to see the tasks rather than read a list,
or to browse their dependency chains, point them to `/tasks:dashboard [dir]`.
Refs resolve only between the projects under `dir`, so for cross-project deps
run it on `~/src`.

## Setup in a new project

Only when the user asks for it: `mkdir .tasks`, then copy `README.template.md`
from this skill's directory to `.tasks/README.md`, then create the first task.
If the user ran just `mkdir .tasks` themselves, the README gets added with the
first new task (see New).
Don't add an index, a template task, or a script.

## With git

Everything above works without a VCS. In a git checkout, git adds these. The
user's git rules still apply: staging and committing need their approval.

**History is the archive.** A closed task and every old version of a task
stay in history:

- list closed tasks: `git log --diff-filter=D --format='%h %ad %s' --date=short --name-only -- .tasks/`
- read a closed task: `git show <commit>^:.tasks/7kq2x-fix-login-timeout.md`
- find work by id: `git log --grep T7kq2x` plus `git log -- '.tasks/7kq2x-*'`
- search all task text ever written: `git log -S '<text>' -- .tasks/`
- the Claude sessions that touched a task: the `Claude-Session:` trailers in
  `git log -- '.tasks/7kq2x-*'`. Don't record session ids in the task file.

**Commit messages.** Delete the task file in the commit that resolves it, and
write `(task T7kq2x)` in the message, never `closes`/`fixes` followed by an
id, since those are GitHub's issue-closing keywords.

**Done or unknown.** A dep whose file is gone (Dependency state, case 2) is
**done** when `git -C "$d" log --diff-filter=D --format=%h -- '.tasks/xxxxx-*'`
prints a commit. The clone may be stale: offer to `git -C "$d" fetch` and
check `origin/HEAD` when it matters. Otherwise it is **unknown** (not cloned,
or the id never existed): report it, though it doesn't block.

**Ids are never reused.** When drawing a new id, take the used ids from
history too, deleted tasks included, with this `used=` line in New's snippet:

```sh
used=$({ ls .tasks; git log --all --format= --name-only -- .tasks/; } 2>/dev/null \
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
`owner/repo`, because directory names don't reliably match remote names
(`acme-tracing` may be a clone of `tracing`). A checkout with no remote keeps
its directory name. References use the remote's forms:

- Same owner as this repo: `billing#T7kq2x`. This is the usual form.
- Different owner: `someone-else/lib#T7kq2x`. Use it only when the
  owner differs from the current repo's. A personal tasks repo under another
  owner refers to its subtasks this way.

To resolve a reference, match on the remote. Build the map once per session,
which takes a few seconds:

```sh
bash -c 'for d in ~/src/{*,*/*,*/*/*}/; do [ -e "$d/.git" ] || continue
  u=$(git -C "$d" remote get-url origin 2>/dev/null) || continue
  printf "%s %s\n" "$(echo "$u" | sed -E "s#\.git\$##; s#.*[:/]([^/]+/[^/]+)\$#\1#")" "${d%/}"
done'   # lines: owner/repo  path
```

Look up `<owner>/<repo>`, taking the owner from the current repo when the
reference leaves it out. One remote can have several clones (forks,
worktree-style copies, submodules): check each, and report if they disagree.

**Progress over a period**, per repo with a `.tasks/` (either now or in the
past):

```sh
bash -c 'for r in ~/src/{*,*/*,*/*/*}/; do [ -e "$r/.git" ] || continue
  n=$(git -C "$r" log --since="1 week ago" --diff-filter=D --format= --name-only -- ".tasks/*-*" 2>/dev/null | grep -c .)
  [ "$n" -gt 0 ] && echo "${r#$HOME/src/} $n"; done'
```
