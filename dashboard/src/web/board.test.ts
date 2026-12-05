import { describe, expect, it } from 'vitest';

import { byId, graph, task, UMBRELLA_AND_CHAINS } from '../../test/graphs.ts';
import { ProjectPath } from '../model/paths.ts';
import { RefText } from '../model/refs.ts';
import { Board } from './board.ts';

const board = new Board(graph(UMBRELLA_AND_CHAINS));

describe('Board', () => {
  it('finds a typed ref, qualified or not', () => {
    expect(board.findRef('api#Tbbbbb')?.task.id).toBe('bbbbb');
    expect(board.findRef(' nb/tasks#Tuuuuu ')?.task.id).toBe('uuuuu');
    expect(board.findRef('Tvvvvv')?.task.project).toBe('tasks');
    expect(board.findRef('other#Tvvvvv')).toBeUndefined();
    expect(board.findRef('login')).toBeUndefined();
  });

  it('opens the first in rank order of the tasks a ref names in projects sharing a key', () => {
    const clones = new Board(
      graph({
        api: { name: 'nb/api', tasks: { 'aaaaa-a.md': task('todo') } },
        'api-wt': { name: 'nb/api', tasks: { 'aaaaa-a.md': task('doing') } },
        web: { name: 'nb/web', tasks: { 'wwwww-w.md': task('todo') } },
      }),
    );
    expect(clones.from(ProjectPath.parse('web')).resolve(RefText.parse('api#Taaaaa'))?.task.project).toBe('api-wt');
    expect(clones.findRef('nb/api#Taaaaa')?.task.project).toBe('api-wt');
  });

  it('labels refs by the shortest form from a project, and fully with none', () => {
    const s = byId(board.graph, 'api', 'sssss');
    expect(board.from(s.task.project).label(s)).toBe('Tsssss');
    expect(board.from(null).label(s)).toBe('nb/api#Tsssss');
  });

  it('adds the path to a ref whose project shares its name with another', () => {
    const clones = new Board(
      graph({
        api: { name: 'nb/api', tasks: { 'aaaaa-a.md': task('todo') } },
        'api-wt': { name: 'nb/api', tasks: { 'aaaaa-a.md': task('todo') } },
      }),
    );
    const copy = byId(clones.graph, 'api-wt', 'aaaaa');
    expect(clones.from(ProjectPath.parse('api')).parts(copy)).toEqual({ project: 'api#', id: 'Taaaaa', path: 'api-wt' });
    expect(clones.from(null).label(copy)).toBe('nb/api#Taaaaa (api-wt)');
    expect(clones.from(ProjectPath.parse('api-wt')).parts(copy).path).toBeNull();
  });

  it('counts the problems of a project and of all its tasks', () => {
    const selfDep = new Board(graph({ api: { name: 'nb/api', tasks: { 'aaaaa-a.md': task('todo', ['Taaaaa']), 'bbbbb-b.md': task('todo') } } }));
    expect(selfDep.problemCount(ProjectPath.parse('api'))).toBe(1);
  });
});
