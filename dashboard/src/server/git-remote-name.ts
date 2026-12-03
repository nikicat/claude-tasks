// The git adapter names a project that is itself a git checkout by its origin
// remote, as the tasks skill names repos (skills/tasks/SKILL.md, "Referring to
// tasks"). It reads git's files and runs no git command; nothing else in the
// dashboard knows about git (docs/adr/0004-no-vcs-dependency.md).

import { readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { parse as parseIni } from 'ini';

import type { AbsolutePath } from '../model/paths.ts';
import { NAME_PATTERN, ProjectName } from '../model/project-name.ts';
import type { NameSource } from './name-sources.ts';

const REMOTE_URL = new RegExp(String.raw`(?<owner>${NAME_PATTERN})/(?<name>${NAME_PATTERN}?)(?:\.git)?/?$`);

export const gitRemoteName: NameSource = {
  async name(project) {
    const gitDir = await findGitDir(project);
    if (gitDir === null) return null;
    // A linked worktree keeps its config in the main checkout's git directory.
    const configDir = (await readPointer(join(gitDir, 'commondir'), /^(.+)$/m)) ?? gitDir;
    const config = await readFile(join(configDir, 'config'), 'utf8').catch(() => '');
    const url: unknown = parseIni(config)['remote "origin"']?.url;
    return typeof url === 'string' ? nameFromRemoteUrl(url) : null;
  },
};

/** Returns the remote's `owner/name` as a qualified name, with the owner as its namespace. Returns null when the URL does not end in `owner/name`. */
export function nameFromRemoteUrl(url: string): ProjectName | null {
  const groups = REMOTE_URL.exec(url.trim())?.groups;
  return groups ? ProjectName.parse({ kind: 'qualified', namespace: groups.owner, name: groups.name }) : null;
}

// `.git` is the git directory, or a file holding `gitdir: <path>` (worktrees, submodules).
async function findGitDir(project: AbsolutePath): Promise<string | null> {
  const dotGit = join(project, '.git');
  const isDir = await stat(dotGit).then(
    (s) => s.isDirectory(),
    () => false,
  );
  return isDir ? dotGit : readPointer(dotGit, /^gitdir:\s*(.+)$/m);
}

/** Returns the path that a pointer file names, resolved against the file's directory. Returns null when the file is unreadable or names nothing. */
async function readPointer(file: string, line: RegExp): Promise<string | null> {
  const target = line.exec(await readFile(file, 'utf8').catch(() => ''))?.[1]?.trim();
  return target ? resolve(dirname(file), target) : null;
}
