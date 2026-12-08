import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { makeFixture } from '../../test/fixtures.ts';
import { DEFAULT_SEARCH_DEPTH, scan, Scanner, SearchDepth } from './scan.ts';

const TASK = '---\nstatus: todo\n---\n# T\n';

describe('scan', () => {
  it.each([['any'], [3]] as const)('finds every directory with .tasks/ down to depth %s, without version control, skipping hidden, node_modules and untabulable ones', async (depth) => {
    using f = makeFixture([
      { at: '.' },
      { at: 'a' },
      { at: 'x/y/z/w/deep' },
      { at: 'no-tasks', tasks: null },
      { at: '.hidden/e' },
      { at: 'node_modules/f' },
    ]);
    // Not valid project paths, so the fixture cannot make them.
    for (const dir of ['tab\there/.tasks', 'line\nbreak/g/.tasks']) mkdirSync(join(f.root, dir), { recursive: true });
    mkdirSync(join(f.root, 'odd'));
    writeFileSync(join(f.root, 'odd/.tasks'), 'a file, not a directory');
    const snapshot = await scan({ root: f.root, depth: SearchDepth.parse(depth) });
    expect(snapshot.root).toBe(f.root);
    expect(snapshot.projects.map((p) => p.path).sort()).toEqual(depth === 'any' ? ['.', 'a', 'x/y/z/w/deep'] : ['.', 'a']);
  });

  it('finds no project deeper than the search depth', async () => {
    using f = makeFixture([{ at: '.' }, { at: 'a' }, { at: 'a/b' }, { at: 'a/b/c' }]);
    const paths = async (depth: number) => (await scan({ root: f.root, depth: SearchDepth.parse(depth) })).projects.map((p) => p.path).sort();
    expect(await paths(0)).toEqual(['.']);
    expect(await paths(2)).toEqual(['.', 'a', 'a/b']);
    expect(await paths(3)).toEqual(['.', 'a', 'a/b', 'a/b/c']);
  });

  it('finds a project nested in another one, such as a submodule, as a project of its own', async () => {
    using f = makeFixture([
      { at: 'app', git: { remote: 'git@github.com:acme/app.git' }, tasks: { 'bbbbb-app.md': TASK } },
      { at: 'app/libs/sdk', git: { remote: 'git@github.com:vendor/sdk.git' }, tasks: { 'aaaaa-sdk.md': TASK } },
    ]);
    const snapshot = await scan({ root: f.root, depth: DEFAULT_SEARCH_DEPTH });
    expect(snapshot.projects.map((p) => [p.path, p.key])).toEqual([
      ['app', 'acme/app'],
      ['app/libs/sdk', 'vendor/sdk'],
    ]);
    expect(snapshot.tasks.map((t) => [t.project, t.id])).toEqual([
      ['app', 'bbbbb'],
      ['app/libs/sdk', 'aaaaa'],
    ]);
  });

  it('names a project by its directory unless a name source knows better', async () => {
    using f = makeFixture([
      { at: 'one/scratch' },
      { at: 'api-pr262', git: { remote: 'https://github.com/acme/api' } },
      { at: 'api', git: { remote: 'git@github.com:acme/api.git' } },
    ]);
    const snapshot = await scan({ root: f.root, depth: DEFAULT_SEARCH_DEPTH });
    expect(snapshot.projects.map((p) => [p.path, p.name])).toEqual([
      ['api', { kind: 'qualified', namespace: 'acme', name: 'api' }],
      ['api-pr262', { kind: 'qualified', namespace: 'acme', name: 'api' }],
      ['one/scratch', { kind: 'bare', name: 'scratch' }],
    ]);
  });

  it('shows a renamed remote on the next scan', async () => {
    using f = makeFixture([{ at: 'api', git: { remote: 'git@github.com:acme/api.git' } }]);
    const scanner = new Scanner({ root: f.root, depth: DEFAULT_SEARCH_DEPTH });
    expect((await scanner.scan()).projects.map((p) => p.key)).toEqual(['acme/api']);
    execFileSync('git', ['remote', 'set-url', 'origin', 'git@github.com:acme/billing-api.git'], { cwd: join(f.root, 'api') });
    expect((await scanner.scan()).projects.map((p) => p.key)).toEqual(['acme/billing-api']);
  });

  it('reads task files in id order and reports files it cannot use', async () => {
    using f = makeFixture([
      {
        at: 'web',
        tasks: {
          '7kq2x-fix.md': TASK,
          '0007-upgrade.md': TASK,
          'q8rmd-one.md': TASK,
          'q8rmd-two.md': TASK,
          'notes.md': 'not a task',
          'ab-c.md': TASK,
          'ccccc-tab\there.md': TASK,
          'zzzzz-locked.md': TASK,
        },
      },
    ]);
    chmodSync(join(f.root, 'web/.tasks/zzzzz-locked.md'), 0);
    const snapshot = await scan({ root: f.root, depth: DEFAULT_SEARCH_DEPTH });
    expect(snapshot.tasks.map((t) => [t.project, t.file])).toEqual([
      ['web', '.tasks/0007-upgrade.md'],
      ['web', '.tasks/7kq2x-fix.md'],
      ['web', '.tasks/q8rmd-one.md'],
      ['web', '.tasks/q8rmd-two.md'],
    ]);
    expect(snapshot.projects[0]!.problems).toMatchObject([
      { kind: 'bad-task-file', file: '.tasks/ab-c.md' },
      { kind: 'bad-task-file', file: '.tasks/ccccc-tab\there.md' },
      { kind: 'unreadable-task-file', file: '.tasks/zzzzz-locked.md' },
    ]);
  });
});
