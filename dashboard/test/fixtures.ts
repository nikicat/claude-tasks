import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { z } from 'zod';

import { AbsolutePath, ProjectPath } from '../src/model/paths.ts';
import { tasksEntry, TaskFileText } from '../src/model/task-file.ts';
import { TASKS_DIR } from '../src/model/task.ts';
import { RemoteUrl } from '../src/server/git-remote-name.ts';
import { absolutePath } from '../src/server/paths.ts';

const FixtureProject = z.object({
  // Relative to the fixture root; '.' is the root itself.
  at: ProjectPath,
  // Maps a file name in `.tasks/`, a task's or any other, to its text. Null means the
  // directory has no `.tasks/`.
  tasks: z.record(z.string(), TaskFileText).nullable().optional(),
  // Makes the directory a git checkout, with an origin remote when one is given.
  git: z.object({ remote: RemoteUrl.optional() }).optional(),
});
type FixtureProject = z.infer<typeof FixtureProject>;
export type ProjectSpec = z.input<typeof FixtureProject>;

export interface Fixture extends Disposable {
  root: AbsolutePath;
  /** Returns the absolute path of a directory given relative to the root. */
  path(at: z.input<typeof ProjectPath>): AbsolutePath;
}

/** Creates the projects in a new temporary directory. Disposing the fixture deletes the directory. */
export function makeFixture(projects: ProjectSpec[]): Fixture {
  const root = absolutePath(mkdtempSync(join(tmpdir(), 'tasks-dashboard-')));
  const fixture: Fixture = {
    root,
    path: (at) => absolutePath(root, ProjectPath.parse(at)),
    [Symbol.dispose]: () => rmSync(root, { recursive: true, force: true }),
  };
  for (const spec of projects.map((p) => FixtureProject.parse(p))) makeProject(fixture.path(spec.at), spec);
  return fixture;
}

function makeProject(path: AbsolutePath, spec: FixtureProject): void {
  mkdirSync(path, { recursive: true });
  if (spec.git) {
    git(path, 'init', '-q', '-b', 'main');
    if (spec.git.remote) git(path, 'remote', 'add', 'origin', spec.git.remote);
  }
  if (spec.tasks !== null) {
    mkdirSync(join(path, TASKS_DIR));
    writeFileSync(join(path, tasksEntry('README.md')), '# Tasks\n');
    for (const [name, text] of Object.entries(spec.tasks ?? {})) writeFileSync(join(path, tasksEntry(name)), text);
  }
}

// The arguments are git's command line.
function git(cwd: AbsolutePath, ...args: string[]): void {
  execFileSync('git', args, { cwd, stdio: 'ignore' });
}
