// The git adapter names a project that is itself a git checkout by its origin
// remote, as the tasks skill names repos (skills/tasks/SKILL.md, "Referring to
// tasks"). It reads git's files and runs no git command; nothing else in the
// dashboard knows about git (docs/adr/0004-no-vcs-dependency.md).

import { readFile, stat } from 'node:fs/promises';
import { dirname } from 'node:path';

import { parse as parseIni } from 'ini';

import { z } from 'zod';

import type { AbsolutePath } from '../model/paths.ts';
import { NAME_PATTERN, ProjectName } from '../model/project-name.ts';
import type { NameSource } from './name-sources.ts';
import { absolutePath } from './paths.ts';

// A remote's URL as git's config writes it: an scp-like `host:path`, a URL or a local path.
export const RemoteUrl = z.string().trim().min(1).brand<'RemoteUrl'>();
export type RemoteUrl = z.infer<typeof RemoteUrl>;

const REMOTE_URL = new RegExp(String.raw`(?<owner>${NAME_PATTERN})/(?<name>${NAME_PATTERN}?)(?:\.git)?/?$`);

export const gitRemoteName: NameSource = {
  async nameFile(project) {
    const gitDir = await findGitDir(project);
    if (gitDir === null) return null;
    // A linked worktree keeps its config in the main checkout's git directory.
    const configDir = (await readPointer(absolutePath(gitDir, 'commondir'), /^(.+)$/m)) ?? gitDir;
    return absolutePath(configDir, 'config');
  },
  parseName(config) {
    const url = RemoteUrl.safeParse(parseIni(config)['remote "origin"']?.url);
    return url.success ? nameFromRemoteUrl(url.data) : null;
  },
};

/** Returns the remote's `owner/name` as a qualified name, with the owner as its namespace. Returns null when the URL does not end in `owner/name`. */
export function nameFromRemoteUrl(url: RemoteUrl): ProjectName | null {
  const groups = REMOTE_URL.exec(url)?.groups;
  return groups ? ProjectName.parse({ kind: 'qualified', namespace: groups.owner, name: groups.name }) : null;
}

// `.git` is the git directory, or a file holding `gitdir: <path>` (worktrees, submodules).
async function findGitDir(project: AbsolutePath): Promise<AbsolutePath | null> {
  const dotGit = absolutePath(project, '.git');
  const isDir = await stat(dotGit).then(
    (s) => s.isDirectory(),
    () => false,
  );
  return isDir ? dotGit : readPointer(dotGit, /^gitdir:\s*(.+)$/m);
}

/** Returns the path that a pointer file names, resolved against the file's directory. Returns null when the file is unreadable or names nothing. */
async function readPointer(file: AbsolutePath, line: RegExp): Promise<AbsolutePath | null> {
  const target = line.exec(await readFile(file, 'utf8').catch(() => ''))?.[1]?.trim();
  return target ? absolutePath(dirname(file), target) : null;
}
