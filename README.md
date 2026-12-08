# claude-tasks

Task tracking as plain Markdown files, with a
[Claude Code](https://claude.com/claude-code) plugin that keeps the files up to
date while you work. There is no database and no service.

- A project is any directory that holds `.tasks/`, and only projects are
  touched. Each keeps its open tasks in `.tasks/xxxxx-slug.md`, one file per
  task.
- **Done = deleted** in the change that resolves the task. With git, history
  is the archive.
- Dependencies between projects are written `name#Tm3xaj`. A project's name
  is its directory's name. A git checkout is named by its remote instead:
  `other-repo#Tm3xaj` for the same owner, or `owner/repo#Tm3xaj`.

The file format and the manual workflow are in
[`skills/tasks/README.template.md`](skills/tasks/README.template.md), which is
copied into each project as `.tasks/README.md`.

## What the plugin does

- **Every session start, compaction included:** a hook lists the open tasks
  of the project, so Claude knows the context without being told. The hook
  picks the nearest project, starting from the session's directory and going
  up.
- **During work:** Claude proposes promoting ad-hoc work to a task when it
  outgrows the session (unfinished, deferred, scope grew, recurring). It
  keeps the current task's *Decisions / Ruled out / State / Next* up to date
  at checkpoints.
- **Closing:** the task file is deleted in the fix commit.
- **Planning:** "plan my week" scans every project in the directory that holds
  them, such as `~/src`, and ranks the open tasks by status, due date and
  dependencies.

## Dashboard

`/tasks:dashboard [--depth N|any] [dir]` starts a read-only dashboard of every
project at most 3 levels under `dir` (default: the session's directory), and
prints its URL. `--depth`, or the `CLAUDE_TASKS_DEPTH` environment variable,
sets another depth. The server
listens on `127.0.0.1`. The dashboard has a List view in planning rank and a
Strata view of the dependency chains. Selecting a task shows it in the task
pane, beside the view, and the pane can be maximized into the Task view. The
server runs until the session ends, or until you stop it in Claude Code's
`/tasks` list of background tasks. A ref to another project resolves only when
both projects are under `dir`. To see every cross-project ref resolved, run it
on a directory that holds all your projects, such as `~/src`.

The dashboard needs `node` 26 or newer, and nothing else. The plugin ships it
already built, in `dashboard/dist/`. Outside Claude Code, run
`node dashboard/dist/server.mjs [--port N] [DIR]`, or
`node dashboard/dist/server.mjs json [DIR]` for the resolved task graph as
JSON. The design is in [`docs/design/dashboard/`](docs/design/dashboard/).

To work on the dashboard, run `npm ci` in `dashboard/`, then `npm run dev`.
Before committing, run `npm run build` and commit `dashboard/dist/` with the
sources. CI fails when `dist/` differs from what the sources build.

## Install

```sh
claude plugin marketplace add nikicat/claude-plugins
claude plugin install tasks@nikicat
```

This installs from the shared
[nikicat/claude-plugins](https://github.com/nikicat/claude-plugins) marketplace.
The repo is still its own marketplace too (`nikicat/claude-tasks`, plugin
`tasks@nikicat-tasks`).

To start tracking a project, ask Claude to "set up tasks here", or run
`mkdir .tasks` yourself and copy the README template into it.

The session hook needs only a POSIX shell. The skill needs `node`, as the
dashboard does, because it reads its task list from the dashboard's `list`
command. Git is optional ([ADR 0004](docs/adr/0004-no-vcs-dependency.md)).
What git adds is in the "With git" section of
[`skills/tasks/SKILL.md`](skills/tasks/SKILL.md).

## License

MIT
