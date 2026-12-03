import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { AbsolutePath } from '../src/model/paths.ts';
import { absolutePath } from '../src/server/paths.ts';

export interface ProjectSpec {
  // Relative to the fixture root; '' is the root itself.
  at: string;
  // Maps a file name in `.tasks/` to its content. Null means the directory has no `.tasks/`.
  tasks?: Record<string, string> | null;
  // Makes the directory a git checkout, with an origin remote when one is given.
  git?: { remote?: string };
}

export interface Fixture extends Disposable {
  root: AbsolutePath;
}

/** Creates the projects in a new temporary directory. Disposing the fixture deletes the directory. */
export function makeFixture(projects: ProjectSpec[]): Fixture {
  const root = absolutePath(mkdtempSync(join(tmpdir(), 'tasks-dashboard-')));
  for (const spec of projects) makeProject(join(root, spec.at), spec);
  return { root, [Symbol.dispose]: () => rmSync(root, { recursive: true, force: true }) };
}

function makeProject(path: string, spec: ProjectSpec): void {
  mkdirSync(path, { recursive: true });
  if (spec.git) {
    git(path, 'init', '-q', '-b', 'main');
    if (spec.git.remote) git(path, 'remote', 'add', 'origin', spec.git.remote);
  }
  if (spec.tasks !== null) {
    mkdirSync(join(path, '.tasks'));
    writeFileSync(join(path, '.tasks', 'README.md'), '# Tasks\n');
    for (const [name, content] of Object.entries(spec.tasks ?? {})) writeFileSync(join(path, '.tasks', name), content);
  }
}

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', args, { cwd, stdio: 'ignore' });
}
