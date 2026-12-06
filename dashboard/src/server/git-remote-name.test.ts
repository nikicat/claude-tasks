import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { makeFixture } from '../../test/fixtures.ts';
import type { ProjectPath } from '../model/paths.ts';
import { nameFromRemoteUrl, RemoteUrl } from './git-remote-name.ts';
import { ProjectNamer } from './name-sources.ts';

describe('nameFromRemoteUrl', () => {
  it.each([
    ['git@github.com:acme/api.git', 'acme', 'api'],
    ['https://github.com/acme/api', 'acme', 'api'],
    ['https://github.com/acme/api.git/', 'acme', 'api'],
    ['ssh://git@host:2222/acme/web.git', 'acme', 'web'],
    ['/srv/git/acme/billing.git\n', 'acme', 'billing'],
  ])('%s', (url, namespace, name) => {
    expect(nameFromRemoteUrl(RemoteUrl.parse(url))).toEqual({ kind: 'qualified', namespace, name });
  });

  it('returns null without an owner/name pair', () => {
    expect(nameFromRemoteUrl(RemoteUrl.parse('origin'))).toBeNull();
  });

  it('reads a remote URL from config without its surrounding space, and nothing else as one', () => {
    expect(RemoteUrl.parse(' git@github.com:acme/api.git\n')).toBe('git@github.com:acme/api.git');
    expect(RemoteUrl.safeParse('  ').success).toBe(false);
    expect(RemoteUrl.safeParse(['a', 'b']).success).toBe(false);
  });
});

describe('the git name source', () => {
  const namer = new ProjectNamer();

  it('names a git checkout by its origin, and leaves any other directory its own name', async () => {
    using f = makeFixture([
      { at: 'api', git: { remote: 'git@github.com:acme/api.git' } },
      { at: 'local', git: {} },
      { at: 'plain' },
    ]);
    const name = (dir: z.input<typeof ProjectPath>) => namer.name(f.path(dir));
    expect(await name('api')).toEqual({ kind: 'qualified', namespace: 'acme', name: 'api' });
    expect(await name('local')).toEqual({ kind: 'bare', name: 'local' });
    expect(await name('plain')).toEqual({ kind: 'bare', name: 'plain' });
  });

  it('reads a linked worktree through the config it shares with its main checkout', async () => {
    using f = makeFixture([{ at: 'main', git: { remote: 'git@github.com:acme/main.git' } }]);
    const worktreeGitDir = join(f.root, 'main/.git/worktrees/wt');
    mkdirSync(worktreeGitDir, { recursive: true });
    writeFileSync(join(worktreeGitDir, 'commondir'), '../..\n');
    mkdirSync(join(f.root, 'wt'));
    writeFileSync(join(f.root, 'wt/.git'), `gitdir: ${worktreeGitDir}\n`);
    expect(await namer.name(f.path('wt'))).toEqual({ kind: 'qualified', namespace: 'acme', name: 'main' });
  });

  it('leaves a project its own name when .git is broken', async () => {
    using f = makeFixture([{ at: 'broken' }]);
    symlinkSync(join(f.root, 'nowhere'), join(f.root, 'broken/.git'));
    expect(await namer.name(f.path('broken'))).toEqual({ kind: 'bare', name: 'broken' });
  });
});
