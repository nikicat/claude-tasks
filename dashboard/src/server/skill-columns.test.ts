// The tasks skill reads the columns of `list` and `projects` by position, and
// decodes the paths that `list` encodes (docs/design/dashboard/pv.md, "CLI and
// plugin integration").

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { graph, task } from '../../test/graphs.ts';
import { projectListText, taskListText } from './task-list.ts';

const SKILL = readFileSync(new URL('../../../skills/tasks/SKILL.md', import.meta.url), 'utf8');
const COLUMNS = taskListText(graph({})).trimEnd().split('\t');
const PROJECT_COLUMNS = projectListText(graph({})).trimEnd().split('\t');
const field = (name: string, columns = COLUMNS) => columns.indexOf(name) + 1;

describe('the tasks skill', () => {
  it('lists the columns in order', () => {
    const list = SKILL.split('The columns are:\n\n')[1]?.split('\n\n')[0] ?? '';
    const names = list.split('\n').flatMap((line) => /^- `([^`]+)`:/.exec(line)?.[1] ?? []);
    expect(names).toEqual(COLUMNS);
  });

  it('reads the columns it means by position', () => {
    expect(SKILL).toContain(`$${field('project')} == "acme-billing" && $${field('id')} == "T7kq2x"`);
    expect(SKILL).toContain(`| cut -f${field('file')} |`);
    expect(SKILL).toContain(`$${field('file')} == "acme-billing/.tasks/7kq2x-fix-login.md"`);
    expect(SKILL).toContain(
      `$${field('name', PROJECT_COLUMNS)} == "acme/billing" { print $${field('path', PROJECT_COLUMNS)}; exit }`,
    );
  });

  it('decodes the paths as list encodes them', () => {
    const list = taskListText(graph({ 'web 100%': { name: 'acme/web', tasks: { 'ccccc-c.md': task('todo') } } }));
    const encoded = list.split('\n')[1]?.split('\t')[field('file') - 1] ?? '';
    const awk = SKILL.split('\n').find((line) => line.includes("awk '{ gsub(")) ?? '';
    const decoded = [...awk.matchAll(/gsub\(\/([^/]+)\/, "([^"]*)"\)/g)].reduce(
      (path, [, from = '', to = '']) => path.replaceAll(from, to),
      encoded,
    );
    expect(decoded).toBe('web 100%/.tasks/ccccc-c.md');
  });
});
