import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { byId, graph as graphOf, loc, task } from '../../test/graphs.ts';
import { Relations } from './derive.ts';
import type { TaskId } from './refs.ts';
import { TaskGraph } from './task-graph.ts';

describe('ref resolution', () => {
  const graph = graphOf({
    api: { name: 'acme/api', tasks: { 'aaaaa-a.md': task('todo'), 'bbbbb-b.md': task('todo', ['Taaaaa']) } },
    'api-pr262': { name: 'acme/api', tasks: { 'aaaaa-a.md': task('doing'), 'ccccc-c.md': task('todo', ['api#Taaaaa']) } },
    web: {
      name: 'acme/web',
      tasks: {
        'ddddd-d.md': task('todo', ['api#Taaaaa', 'acme/api#Tbbbbb', 'billing#Tzzzzz', 'api#Tzzzzz']),
      },
    },
    scratch: { name: 'scratch', tasks: { 'eeeee-e.md': task('todo', ['web#Tddddd', 'acme/web#Tddddd']) } },
  });

  it('resolves a local ref in its own project', () => {
    expect(byId(graph, 'api', 'bbbbb').deps).toEqual([
      { ref: { kind: 'local', id: 'aaaaa' }, resolution: { kind: 'open', targets: [loc('api', 'aaaaa-a.md')] } },
    ]);
  });

  it('resolves a ref in the referring project first, when that project has the key the ref names', () => {
    expect(byId(graph, 'api-pr262', 'ccccc').deps[0]!.resolution).toEqual({
      kind: 'open',
      targets: [loc('api-pr262', 'aaaaa-a.md')],
    });
  });

  it('otherwise resolves to every project with the key, and fills in the namespace from the referring project', () => {
    const deps = byId(graph, 'web', 'ddddd').deps.map((d) => d.resolution);
    expect(deps).toEqual([
      { kind: 'open', targets: [loc('api', 'aaaaa-a.md'), loc('api-pr262', 'aaaaa-a.md')] },
      { kind: 'open', targets: [loc('api', 'bbbbb-b.md')] },
      { kind: 'no-project' },
      { kind: 'missing' },
    ]);
  });

  it('gives a bare-named project no namespace to fill in', () => {
    expect(byId(graph, 'scratch', 'eeeee').deps.map((d) => d.resolution.kind)).toEqual(['no-project', 'open']);
  });

  it('lists dependents across projects', () => {
    expect(byId(graph, 'api', 'aaaaa').dependents).toEqual([loc('api', 'bbbbb-b.md'), loc('web', 'ddddd-d.md')]);
  });
});

describe('problems', () => {
  const graph = graphOf({
    p: {
      name: 'acme/p',
      tasks: {
        'aaaaa-self.md': task('todo', ['Taaaaa', 'Tbbbbb']),
        'bbbbb-one.md': task('todo'),
        'bbbbb-two.md': task('todo'),
      },
    },
  });

  it('drops a self-dep and reports it', () => {
    const self = byId(graph, 'p', 'aaaaa');
    expect(self.deps.map((d) => d.ref.id)).toEqual(['bbbbb']);
    expect(self.problems).toEqual([{ kind: 'self-dep', ref: { kind: 'local', id: 'aaaaa' } }]);
  });

  it('keeps both tasks that share an id, reports it, and resolves the id to the first file', () => {
    const sharing = graph.tasks.filter((t) => t.task.id === 'bbbbb');
    expect(sharing.map((t) => t.problems)).toEqual([
      [{ kind: 'duplicate-id', files: ['.tasks/bbbbb-one.md', '.tasks/bbbbb-two.md'] }],
      [{ kind: 'duplicate-id', files: ['.tasks/bbbbb-one.md', '.tasks/bbbbb-two.md'] }],
    ]);
    expect(byId(graph, 'p', 'aaaaa').deps[0]!.resolution).toEqual({ kind: 'open', targets: [loc('p', 'bbbbb-one.md')] });
  });
});

describe('umbrellas', () => {
  const graph = graphOf({
    tasks: { name: 'nb/tasks', tasks: { 'uuuuu-u.md': task('todo', ['api#Tsssss']), 'vvvvv-v.md': task('todo') } },
    api: {
      name: 'nb/api',
      tasks: { 'sssss-s.md': task('doing', [], '\npart of tasks#Tuuuuu, and part of tasks#Tvvvvv, part of tasks#Tzzzzz\n') },
    },
  });

  it('takes the first resolving part-of ref as the primary umbrella', () => {
    expect(byId(graph, 'api', 'sssss').umbrella).toEqual({
      primary: loc('tasks', 'uuuuu-u.md'),
      also: [loc('tasks', 'vvvvv-v.md')],
    });
  });

  it('lists an umbrella\'s steps', () => {
    expect(byId(graph, 'tasks', 'uuuuu').steps).toEqual([loc('api', 'sssss-s.md')]);
    expect(byId(graph, 'tasks', 'vvvvv').steps).toEqual([loc('api', 'sssss-s.md')]);
  });
});

describe('ready, strata and rank', () => {
  // a -> b -> d, a -> c -> d (a diamond), x <-> y (a cycle) -> z, m waiting on a missing dep,
  // and n with a status the format does not define. b still says the legacy `blocked`.
  const graph = graphOf({
    p: {
      name: 'acme/p',
      tasks: {
        'aaaaa-a.md': task('doing'),
        'bbbbb-b.md': task('blocked', ['Taaaaa']),
        'ccccc-c.md': task('todo', ['Taaaaa']),
        'ddddd-d.md': task('todo', ['Tbbbbb', 'Tccccc']),
        'xxxxx-x.md': task('todo', ['Tyyyyy']),
        'yyyyy-y.md': task('todo', ['Txxxxx']),
        'zzzzz-z.md': task('todo', ['Tyyyyy']),
        'mmmmm-m.md': task('todo', ['Tqqqqq']),
        'nnnnn-n.md': task('waiting'),
      },
    },
  });
  const get = (id: z.input<typeof TaskId>) => byId(graph, 'p', id);

  it('calls a todo task ready when none of its deps is open, a missing dep included, and blocked otherwise', () => {
    const status = Object.fromEntries(graph.tasks.map((t) => [t.task.id, t.planning]));
    expect(status).toEqual({
      aaaaa: 'doing',
      bbbbb: 'blocked',
      ccccc: 'blocked',
      ddddd: 'blocked',
      mmmmm: 'ready',
      nnnnn: 'other',
      xxxxx: 'blocked',
      yyyyy: 'blocked',
      zzzzz: 'blocked',
    });
  });

  it('places tasks by their longest chain of open deps, and puts cycles and what waits on them apart', () => {
    const strata = Object.fromEntries(graph.tasks.map((t) => [t.task.id, t.stratum.kind === 'placed' ? t.stratum.level : t.stratum.kind]));
    expect(strata).toEqual({
      aaaaa: 0,
      bbbbb: 1,
      ccccc: 1,
      ddddd: 2,
      xxxxx: 'stuck-on-cycle',
      yyyyy: 'stuck-on-cycle',
      zzzzz: 'stuck-on-cycle',
      mmmmm: 0,
      nnnnn: 0,
    });
  });

  it('orders doing, ready, blocked, then other statuses, most dependents first within a bucket', () => {
    const order = graph.tasks.toSorted((a, b) => a.rank - b.rank).map((t) => t.task.id);
    expect(order).toEqual(['aaaaa', 'mmmmm', 'xxxxx', 'yyyyy', 'bbbbb', 'ccccc', 'ddddd', 'zzzzz', 'nnnnn']);
  });

  it('finds related tasks in both directions with their distance', () => {
    const relations = new Relations(graph);
    expect(relations.of(loc('p', 'bbbbb-b.md'))).toEqual([
      { task: loc('p', 'aaaaa-a.md'), direction: 'up', distance: 1 },
      { task: loc('p', 'ddddd-d.md'), direction: 'down', distance: 1 },
    ]);
    expect(relations.of(loc('p', 'xxxxx-x.md'))).toEqual([
      { task: loc('p', 'yyyyy-y.md'), direction: 'up', distance: 1 },
      { task: loc('p', 'zzzzz-z.md'), direction: 'down', distance: 2 },
    ]);
  });

  it('survives a trip through JSON', () => {
    const decoded = TaskGraph.decode(JSON.parse(JSON.stringify(TaskGraph.encode(graph))));
    expect({ ...decoded, scannedAt: null }).toEqual({ ...graph, scannedAt: null });
  });
});
