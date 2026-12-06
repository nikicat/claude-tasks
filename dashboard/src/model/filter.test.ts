import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { graph, task } from '../../test/graphs.ts';
import { againstScan, hasTag, isShown, matchesFilter, onlyUmbrellas, showOnly, tagCounts, TaskFilter, toggleEye, toggleOnlyUmbrellas, toggleShown, type Visibility } from './filter.ts';
import { ProjectPath } from './paths.ts';
import { Tag } from './task.ts';

const g = graph({
  api: {
    name: 'acme/api',
    tasks: {
      'aaaaa-login.md': task('doing', [], '', ['backend']),
      'bbbbb-b.md': task('todo', ['Tzzzzz'], '', ['frontend', 'backend']),
      'ccccc-c.md': task('todo', [], '\npart of Taaaaa\n'),
    },
  },
});
const api = g.projects[0]!;
const filter = (raw: Partial<z.input<typeof TaskFilter>>) => TaskFilter.parse({ statuses: [], tags: [], text: '', ...raw });
const ids = (raw: Partial<z.input<typeof TaskFilter>>) => g.tasks.filter((t) => matchesFilter(filter(raw), t, api.key)).map((t) => t.task.id);
const paths = (...p: z.input<typeof ProjectPath>[]) => p.map((x) => ProjectPath.parse(x));

describe('task filter', () => {
  it('filters by planning status, where a todo task waiting only on a missing dep is ready', () => {
    expect(ids({ statuses: ['ready'] })).toEqual(['bbbbb', 'ccccc']);
    expect(ids({ statuses: ['doing', 'blocked'] })).toEqual(['aaaaa']);
  });

  it('filters by every one of the tags, by umbrellas, and by text', () => {
    expect(ids({ tags: ['backend'] })).toEqual(['aaaaa', 'bbbbb']);
    expect(ids({ tags: ['frontend', 'backend'] })).toEqual(['bbbbb']);
    expect(ids({ only: 'umbrellas' })).toEqual(['aaaaa']);
    expect(ids({ text: 'LOGIN' })).toEqual([]);
    expect(ids({ text: 'tbbb' })).toEqual(['bbbbb']);
    expect(ids({ text: 'acme/api' })).toHaveLength(3);
  });

  it('has a tag only when the tag is among its tags', () => {
    expect(hasTag(filter({ tags: ['backend'] }), Tag.parse('backend'))).toBe(true);
    expect(hasTag(filter({ tags: ['backend'] }), Tag.parse('frontend'))).toBe(false);
  });

  it('counts the tags of the tasks, in tag order', () => {
    expect(tagCounts([...g.tasks].reverse())).toEqual([
      { tag: 'backend', count: 2 },
      { tag: 'frontend', count: 1 },
    ]);
  });
});

describe('umbrellas quick filter', () => {
  it('toggles keeping only umbrellas', () => {
    const on = toggleOnlyUmbrellas(filter({}));
    expect([onlyUmbrellas(on), onlyUmbrellas(toggleOnlyUmbrellas(on))]).toEqual([true, false]);
  });
});

describe('visibility', () => {
  const all: Visibility = { kind: 'all' };

  it('toggles an eye into except mode, or within only mode, and back to all when the list empties', () => {
    const hidden = toggleEye(all, ProjectPath.parse('vendor'));
    expect(hidden).toEqual({ kind: 'except', hidden: ['vendor'] });
    expect(isShown(hidden, ProjectPath.parse('vendor'))).toBe(false);
    expect(isShown(hidden, ProjectPath.parse('later-worktree'))).toBe(true);
    expect(toggleEye(hidden, ProjectPath.parse('vendor'))).toEqual(all);
    expect(toggleEye({ kind: 'only', shown: paths('a', 'b') }, ProjectPath.parse('a'))).toEqual({ kind: 'only', shown: ['b'] });
  });

  it('a plain click shows only that project', () => {
    expect(showOnly(ProjectPath.parse('a'))).toEqual({ kind: 'only', shown: ['a'] });
  });

  it('Ctrl-click shows only that project, leaving except mode', () => {
    expect(toggleShown({ kind: 'except', hidden: paths('x') }, ProjectPath.parse('a'))).toEqual({ kind: 'only', shown: ['a'] });
  });

  it('reports and drops paths that no project has any more', () => {
    const v: Visibility = { kind: 'except', hidden: paths('api', 'gone') };
    expect(againstScan(v, g.projects)).toEqual({ visibility: { kind: 'except', hidden: ['api'] }, missing: ['gone'] });
    expect(againstScan({ kind: 'only', shown: paths('gone') }, g.projects)).toEqual({ visibility: all, missing: ['gone'] });
  });
});
