import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { makeFixture } from '../../test/fixtures.ts';
import { gitRemoteName, nameFromRemoteUrl } from './git-remote-name.ts';
import { absolutePath } from './paths.ts';

describe('nameFromRemoteUrl', () => {
  it.each([
    ['git@github.com:acme/api.git', 'acme', 'api'],
    ['https://github.com/acme/api', 'acme', 'api'],
    ['https://github.com/acme/api.git/', 'acme', 'api'],
    ['ssh://git@host:2222/acme/web.git', 'acme', 'web'],
    ['/srv/git/acme/billing.git\n', 'acme', 'billing'],
  ])('%s', (url, namespace, name) => {
    expect(nameFromRemoteUrl(url)).toEqual({ kind: 'qualified', namespace, name });
  });

  it('returns null without an owner/name pair', () => {
    expect(nameFromRemoteUrl('origin')).toBeNull();
  });
});

describe('gitRemoteName', () => {
  it('names a git checkout by its origin, and recognizes nothing else', async () => {
    using f = makeFixture([
      { at: 'api', git: { remote: 'git@github.com:acme/api.git' } },
      { at: 'local', git: {} },
      { at: 'plain' },
    ]);
    const name = (dir: string) => gitRemoteName.name(absolutePath(f.root, dir));
    expect(await name('api')).toEqual({ kind: 'qualified', namespace: 'acme', name: 'api' });
    expect(await name('local')).toBeNull();
    expect(await name('plain')).toBeNull();
  });

  it('reads a linked worktree through the config it shares with its main checkout', async () => {
    using f = makeFixture([{ at: 'main', git: { remote: 'git@github.com:acme/main.git' } }]);
    const worktreeGitDir = join(f.root, 'main/.git/worktrees/wt');
    mkdirSync(worktreeGitDir, { recursive: true });
    writeFileSync(join(worktreeGitDir, 'commondir'), '../..\n');
    mkdirSync(join(f.root, 'wt'));
    writeFileSync(join(f.root, 'wt/.git'), `gitdir: ${worktreeGitDir}\n`);
    expect(await gitRemoteName.name(absolutePath(f.root, 'wt'))).toEqual({ kind: 'qualified', namespace: 'acme', name: 'main' });
  });

  it('recognizes nothing when .git is broken', async () => {
    using f = makeFixture([{ at: 'broken' }]);
    symlinkSync(join(f.root, 'nowhere'), join(f.root, 'broken/.git'));
    expect(await gitRemoteName.name(absolutePath(f.root, 'broken'))).toBeNull();
  });
});
