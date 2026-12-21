# claude-tasks

Task tracking as plain Markdown files, with a
[Claude Code](https://claude.com/claude-code) plugin that keeps the files up to
date while you work. There is no database and no service.

- A project is any directory that holds `.tasks/`
  ([ADR 0004](docs/adr/0004-no-vcs-dependency.md)), and only projects are
  touched. Each keeps its open tasks in `.tasks/xxxxx-slug.md`, one file per
  task.
- **Done = deleted** in the change that resolves the task. With git, history
  is the archive.
- Dependencies between projects are written `name#Tm3xaj`. The forms and how
  a project gets its name are in
  [`skills/tasks/SKILL.md`](skills/tasks/SKILL.md), "Referring to tasks".

The rules for the file format and the workflow are in
[`skills/tasks/SKILL.md`](skills/tasks/SKILL.md). A short quick reference,
[`skills/tasks/README.template.md`](skills/tasks/README.template.md), is
generated into each project as `.tasks/README.md`, with the version of the
format on its first line. A project's own rules, such as its tags, go in
`.tasks/POLICY.md` ([ADR 0007](docs/adr/0007-format-version-and-project-policy.md)).
The skill's own checks are the scripts in [`test/`](test/). Each script's
header says what it checks.
[`dashboard/src/server/skill.test.ts`](dashboard/src/server/skill.test.ts)
checks that the skill agrees with the dashboard.

## What the plugin does

- **Every session start, compaction included:** a hook lists the open tasks
  of the project, so Claude knows the context without being told. The hook
  picks the nearest project, starting from the session's directory and going
  up. It also says when the project's format version differs from the
  skill's. Claude then proposes an upgrade of the project, or an update of
  the plugin.
- **During work:** Claude proposes a task when ad-hoc work outgrows the
  session, and keeps the current task's file up to date at checkpoints.
- **Planning:** "plan my week" scans every project in the directory that holds
  them, such as `~/src`, and ranks the open tasks by status, due date and
  dependencies.

## Dashboard

`/tasks:dashboard [--depth N|any] [dir]` starts a read-only dashboard of every
project under `dir` (default: the session's directory), down to a search
depth, and prints its URL. `--depth`, or the `CLAUDE_TASKS_DEPTH` environment
variable, sets the depth. The default and its reasons are in
[ADR 0006](docs/adr/0006-bounded-project-search.md). The server listens on
`127.0.0.1`. The dashboard lists the open tasks in planning order and shows
their dependency chains. Its views are in
[`docs/design/dashboard/ui.md`](docs/design/dashboard/ui.md). The server runs
until the session ends, or until you stop it in Claude Code's `/tasks` list of
background tasks. A ref to another project resolves only when the dashboard
finds both projects, so run it on a directory that holds all your projects,
such as `~/src`.

The plugin ships the dashboard already built, in `dashboard/dist/`. Outside
Claude Code, run `node dashboard/dist/server.mjs --help` for its commands. The
design is in [`docs/design/dashboard/`](docs/design/dashboard/).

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
`mkdir .tasks`.

The session hook needs only a POSIX shell. The dashboard and the skill need
`node` 26 or newer. The skill needs it because it reads its task list from the
dashboard's `list` command. Git is optional
([ADR 0004](docs/adr/0004-no-vcs-dependency.md)). What git adds is in the
"With git" section of [`skills/tasks/SKILL.md`](skills/tasks/SKILL.md).

## License

MIT
