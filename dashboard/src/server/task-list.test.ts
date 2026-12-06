import { describe, expect, it } from 'vitest';

import { graph, task } from '../../test/graphs.ts';
import { projectListText, taskListText } from './task-list.ts';

describe('taskListText', () => {
  const lines = taskListText(
    graph({
      api: {
        name: 'acme/api',
        tasks: {
          'aaaaa-a.md': task('doing'),
          'bbbbb-b.md': task('todo', ['Taaaaa', 'Tzzzzz', 'billing#Tyyyyy']),
        },
      },
      'web 100%': { name: 'acme/web', tasks: { 'ccccc-c.md': task('todo', ['api#Tbbbbb']) } },
    }),
  )
    .split('\n')
    .map((line) => line.split('\t'));

  it('prints a header, then one line per task in rank order, and ends with a newline', () => {
    expect(lines[0]).toEqual(['project', 'id', 'planning', 'waits-on', 'needed-by', 'unresolved', 'file', 'title']);
    expect(lines.slice(1).map((l) => l.slice(0, 3))).toEqual([
      ['api', 'Taaaaa', 'doing'],
      ['api', 'Tbbbbb', 'blocked'],
      ['web 100%', 'Tccccc', 'blocked'],
      [''],
    ]);
  });

  it('lists open deps and dependents by their encoded file path under the root, and unresolved deps with their state', () => {
    expect(lines[2]).toEqual([
      'api',
      'Tbbbbb',
      'blocked',
      'api/.tasks/aaaaa-a.md',
      'web%20100%25/.tasks/ccccc-c.md',
      'Tzzzzz:missing billing#Tyyyyy:no-project',
      'api/.tasks/bbbbb-b.md',
      'T',
    ]);
  });
});

describe('projectListText', () => {
  it('prints a header, then each project with its path and the name refs give, open tasks or not', () => {
    const text = projectListText(
      graph({
        api: { name: 'acme/api', tasks: { 'aaaaa-a.md': task('todo') } },
        'libs/notes': { name: 'notes', tasks: {} },
      }),
    );
    expect(text).toBe('path\tname\napi\tacme/api\nlibs/notes\tnotes\n');
  });
});
