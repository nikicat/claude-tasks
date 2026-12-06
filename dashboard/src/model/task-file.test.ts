import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { fixtureName } from '../../test/graphs.ts';
import { ProjectPath } from './paths.ts';
import { parseTaskFileName, readTask, TaskFileText, type TaskFileName } from './task-file.ts';
import { TaskFilePath } from './task.ts';

const PROJECT = ProjectPath.parse('api');
const NAME = fixtureName('7kq2x-fix-login-timeout.md');
const read = (text: z.input<typeof TaskFileText>, name: TaskFileName = NAME) => readTask(PROJECT, name, TaskFileText.parse(text));
const problems = (text: z.input<typeof TaskFileText>) => read(text).problems;

describe('parseTaskFileName', () => {
  it('splits the id from the slug', () => {
    expect(NAME).toEqual({ id: '7kq2x', slug: 'fix-login-timeout', file: '.tasks/7kq2x-fix-login-timeout.md' });
    expect(parseTaskFileName('0007-upgrade.md')).toMatchObject({ kind: 'task', name: { id: '0007', slug: 'upgrade' } });
  });

  it('tells a bad task file name from a file that is not a task', () => {
    expect(parseTaskFileName('ab-c.md')).toEqual({ kind: 'bad-name' });
    expect(parseTaskFileName('ABCDE-x.md')).toEqual({ kind: 'bad-name' });
    expect(parseTaskFileName('7kq2x-a\tb.md')).toEqual({ kind: 'bad-name' });
    expect(parseTaskFileName('7kq2x-a\nb.md')).toEqual({ kind: 'bad-name' });
    expect(parseTaskFileName('README.md')).toEqual({ kind: 'other' });
    expect(parseTaskFileName('7kq2x-x.txt')).toEqual({ kind: 'other' });
  });
});

describe('TaskFilePath', () => {
  it('rejects a path that would split a line of the task list', () => {
    expect(TaskFilePath.safeParse('.tasks/7kq2x-ab.md').success).toBe(true);
    expect(TaskFilePath.safeParse('.tasks/7kq2x-a\tb.md').success).toBe(false);
  });

  it('rejects a path whose file name is not a task file name', () => {
    expect(TaskFilePath.safeParse('.tasks/README.md').success).toBe(false);
    expect(TaskFilePath.safeParse('.tasks/ab-c.md').success).toBe(false);
    expect(TaskFilePath.safeParse('.tasks/7kq2x-sub/dir.md').success).toBe(false);
  });
});

describe('readTask front matter', () => {
  it('reads the legacy status blocked as todo, since blocked is derived from the deps', () => {
    expect(read('---\nstatus: blocked\ndeps: [Tc9wdr]\n---\n# T\n').status).toEqual({ kind: 'set', status: 'todo' });
  });

  it('reads the format from the skill, comments and due included', () => {
    const task = read(
      [
        '---',
        'status: doing                   # todo | doing',
        'deps: [Tc9wdr, billing#Tm3xaj]   # optional',
        'due: 2026-11-07              # optional',
        'tags: [backend, "two words"]',
        '---',
        '# Fix login timeout',
        '',
      ].join('\n'),
    );
    expect(task).toMatchObject({
      project: 'api',
      id: '7kq2x',
      file: '.tasks/7kq2x-fix-login-timeout.md',
      title: 'Fix login timeout',
      status: { kind: 'set', status: 'doing' },
      deps: [
        { kind: 'local', id: 'c9wdr' },
        { kind: 'sameNamespace', project: 'billing', id: 'm3xaj' },
      ],
      tags: ['backend', 'two words'],
      extra: {},
      problems: [],
    });
  });

  it('accepts block lists and CRLF line ends', () => {
    const task = read('---\r\nstatus: doing\r\ndeps:\r\n  - Tc9wdr\r\n---\r\n# T\r\n');
    expect(task.status).toEqual({ kind: 'set', status: 'doing' });
    expect(task.deps).toEqual([{ kind: 'local', id: 'c9wdr' }]);
    expect(task.body).toBe('# T\r\n');
  });

  it('keeps unknown statuses and keys as written', () => {
    const task = read('---\nstatus: waiting\nowner: nb\n---\n# T\n');
    expect(task.status).toEqual({ kind: 'unknown', asWritten: 'waiting' });
    expect(task.extra).toEqual({ owner: 'nb' });
    expect(task.problems).toEqual([]);
  });

  it('reports a missing status, front matter or title', () => {
    expect(read('---\ntags: [x]\n---\n# T\n').status).toEqual({ kind: 'missing' });
    const bare = read('Some text.\n');
    expect(bare.status).toEqual({ kind: 'missing' });
    expect(bare.title).toBe('fix login timeout');
    expect(bare.problems).toEqual([{ kind: 'no-front-matter' }, { kind: 'no-title' }]);
  });

  it('reports bad YAML, a bad shape and bad refs, and keeps the rest of the task', () => {
    expect(problems('---\nstatus: todo\nstatus: doing\n---\n# T\n')).toMatchObject([{ kind: 'bad-front-matter' }]);
    expect(problems('---\nstatus: todo\ndeps: Tc9wdr\n---\n# T\n')).toMatchObject([{ kind: 'bad-front-matter' }]);
    const task = read('---\nstatus: todo\ndeps: [Tc9wdr, nope]\n---\n# T\n');
    expect(task.deps).toEqual([{ kind: 'local', id: 'c9wdr' }]);
    expect(task.problems).toEqual([{ kind: 'bad-ref', asWritten: 'nope' }]);
    expect(read('---\nstatus: [todo\n---\n# Still titled\n').title).toBe('Still titled');
  });

  it('treats an unclosed front matter as none', () => {
    expect(problems('---\nstatus: todo\n# T\n')).toEqual([{ kind: 'no-front-matter' }]);
  });
});

describe('readTask body', () => {
  const body = [
    '# Ledger `rewrite`',
    '',
    'part of nb/tasks#Th4tzb, and again part of nb/tasks#Th4tzb; also part of Th4tzb.',
    '',
    '## Goal',
    'Move the ledger.',
    '',
    '### Detail',
    'kept in Goal',
    '',
    '## Notes',
    'not a known section',
    '## Ruled out',
    '```',
    '## not a heading',
    'part of Tabcde',
    '```',
    '## Next',
    '',
  ].join('\n');
  const task = read(`---\nstatus: todo\n---\n${body}`);

  it('reads the title, the known sections and the body', () => {
    expect(task.title).toBe('Ledger rewrite');
    expect(task.sections).toEqual({
      goal: 'Move the ledger.\n\n### Detail\nkept in Goal',
      ruledOut: '```\n## not a heading\npart of Tabcde\n```',
    });
    expect(task.body).toBe(body);
  });

  it('finds part-of refs in prose only, once each', () => {
    expect(task.partOf).toEqual([
      { kind: 'qualified', namespace: 'nb', project: 'tasks', id: 'h4tzb' },
      { kind: 'local', id: 'h4tzb' },
    ]);
    expect(read('---\nstatus: todo\n---\napart of T7kq2x, part of T7kq2xy, part of the plan\n').partOf).toEqual([]);
  });

  it('ends a part-of ref where a ref in prose ends, outside link text', () => {
    expect(read("---\nstatus: todo\n---\npart of T7kq2x's plan, [part of Tm3xaj](https://x.test)\n").partOf).toEqual([{ kind: 'local', id: '7kq2x' }]);
  });
});
