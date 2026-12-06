import { describe, expect, it } from 'vitest';

import { graph, task, UMBRELLA_AND_CHAINS } from '../../test/graphs.ts';
import { ProjectPath } from '../model/paths.ts';
import { drawnRows, indentSteps, listSections, strataLanes, type Section } from './arrange.ts';
import { Board } from './board.ts';

const board = new Board(graph(UMBRELLA_AND_CHAINS));
const all = board.tasks;
const outline = (sections: Section[]) =>
  sections.map((s) => [s.key, s.rows.map((r) => `${'.'.repeat(indentSteps(r))}${r.task.task.id}${r.context ? '' : '*'}`)]);

describe('List', () => {
  it('groups by project in rank order and nests an umbrella\'s steps beneath it, across projects', () => {
    expect(outline(listSections(board.projects, all, 'project'))).toEqual([
      ['project:tasks', ['uuuuu', '.sssss', '.vvvvv']],
      ['project:api', ['aaaaa', 'bbbbb', 'xxxxx', 'yyyyy', 'ccccc']],
    ]);
  });

  it('gives a nested step from another project the umbrella\'s project as context, so its ref is qualified', () => {
    const step = listSections(board.projects, all, 'project')[0]!.rows[1]!;
    expect(board.from(step.context).label(step.task)).toBe('api#Tsssss');
  });

  it('leaves a step at the top of its own project when its umbrella is not shown', () => {
    const shown = all.filter((t) => t.task.id !== 'uuuuu');
    expect(outline(listSections(board.projects, shown, 'project'))).toEqual([
      ['project:tasks', ['vvvvv']],
      ['project:api', ['aaaaa', 'sssss', 'bbbbb', 'xxxxx', 'yyyyy', 'ccccc']],
    ]);
  });

  it('groups by umbrella, with the rest last, and qualifies refs across projects', () => {
    expect(outline(listSections(board.projects, all, 'umbrella'))).toEqual([
      ['umbrella:tasks//.tasks/uuuuu-u.md', ['uuuuu*', '.sssss*', '.vvvvv*']],
      ['no-umbrella', ['aaaaa*', 'bbbbb*', 'xxxxx*', 'yyyyy*', 'ccccc*']],
    ]);
  });

  it('reads refs from the one project shown', () => {
    const shown = all.filter((t) => t.task.project === 'api');
    expect(outline(listSections(board.projects, shown, 'umbrella'))).toEqual([['no-umbrella', ['aaaaa', 'sssss', 'bbbbb', 'xxxxx', 'yyyyy', 'ccccc']]]);
  });
});

describe('Strata', () => {
  it('keeps a chain together, indents by stratum, and puts cycles in a final lane', () => {
    expect(outline(strataLanes(board.projects, all, []))).toEqual([
      ['project:tasks', ['vvvvv', '.uuuuu']],
      ['project:api', ['aaaaa', '.bbbbb', '..ccccc', 'sssss']],
      ['cycle', ['xxxxx*', 'yyyyy*']],
    ]);
  });

  it('puts a task with deps in two chains after the later chain', () => {
    const chains = new Board(
      graph({
        p: {
          name: 'p',
          tasks: {
            'vvvvv-v.md': task('todo'),
            'kkkkk-k.md': task('todo'),
            'nnnnn-n.md': task('todo', ['Tvvvvv']),
            'wwwww-w.md': task('todo', ['Tnnnnn']),
            'xxxxx-x.md': task('todo', ['Tvvvvv', 'Tkkkkk']),
          },
        },
      }),
    );
    expect(outline(strataLanes(chains.projects, chains.tasks, []))).toEqual([['project:p', ['vvvvv', '.nnnnn', '..wwwww', 'kkkkk', '.xxxxx']]]);
  });

  it("folds the folded projects' lanes, which keep their rows but draw none", () => {
    const lanes = strataLanes(board.projects, all, [ProjectPath.parse('api')]);
    expect(lanes.map((l) => [l.key, l.fold, l.rows.length, drawnRows(l).length])).toEqual([
      ['project:tasks', 'open', 2, 2],
      ['project:api', 'folded', 4, 0],
      ['cycle', 'fixed', 2, 2],
    ]);
  });
});
