# ADR 0004: No dependency on version control

Status: Accepted · 2026-12-03

## Context

Tasks are Markdown files in a `.tasks/` directory. Nothing in that format needs
version control, yet the first dashboard design leaned on git throughout:

- it found repos by their `.git` entries, only 1–3 levels below the scan root;
- it named them by their git remote;
- it showed branches;
- it modelled checkouts, worktrees and clones.

Each of these broke a real case. A submodule 4 levels down was missed, and
projects under another VCS, or under none, could not be shown at all.

## Decision

- **A project is a directory that holds a `.tasks/` directory.** Nothing else
  about it is assumed. The dashboard finds projects by a recursive search for
  `.tasks/` at any depth under the scan root, which skips hidden directories
  and `node_modules`. A project inside another project, such as a submodule or
  a vendored copy, is found like any other.
- **A project is named by its directory.** An optional **name source** may
  recognize the directory and give a better name. The one source today is the
  git adapter (`dashboard/src/server/git-remote-name.ts`). It names a git
  checkout by its origin remote, as the tasks skill does, so that refs such as
  `billing#T7kq2x` keep resolving. It reads git's files and runs no git
  command.
- **No other code knows about any VCS.** The model has projects and project
  names (`qualified`, with a namespace, or `bare`). It has no repos, checkouts
  or branches.

## Consequences

- Any directory tree works, under git, another VCS or none.
- Support for another VCS is one more name source, and nothing else changes.
- Without a name source, a project whose directory name differs from the name
  that refs use cannot be resolved. An example is a clone in `acme-billing` when
  refs say `billing#…`.
- The search walks every non-hidden directory. On the author's workspace that
  is about 13,500 directories, and a scan takes about 1.15 s.
- The tasks skill still assumes git in places: closed tasks live in git
  history, a task's owner is the author of the commit that added it, and repos
  are named by remote. Making the skill VCS-independent is separate work.
