// ui.md, "Customizing the look", lists every part and state a user stylesheet
// may select on (fr-dp.md, rule R5). This checks the lists against the code.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { ROW_LISTS } from './RowList.tsx';

const WEB = join(import.meta.dirname, '..');
const UI = readFileSync(join(WEB, '../../../docs/design/dashboard/ui.md'), 'utf8');
const SECTION = UI.split('## Customizing the look')[1]?.split('\n## ')[0] ?? '';
const SOURCE = readdirSync(WEB, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
  .map((file) => readFileSync(join(WEB, file), 'utf8'))
  .join('\n');

const ticked = (text: string) => [...text.matchAll(/`([^`]+)`/g)].map(([, name = '']) => name);
const column = (header: string, index: number) => {
  const lines = SECTION.slice(SECTION.indexOf(header)).split('\n').slice(2);
  const rows = lines.slice(0, lines.findIndex((line) => !line.trim().startsWith('|')));
  return rows.flatMap((row) => ticked(row.split('|')[index + 1] ?? ''));
};
const sameBothWays = (code: Set<string>, doc: Set<string>, what: string) => {
  expect([...code].filter((name) => !doc.has(name)), `${what} the code sets but ui.md lacks`).toEqual([]);
  expect([...doc].filter((name) => !code.has(name)), `${what} ui.md lists but no code sets`).toEqual([]);
};

it('lists every part the code sets, and no other', () => {
  // A cell also names refs (`billing#`) and aria attributes; parts are plain kebab-case.
  const doc = column('| Where | Parts |', 1).filter((name) => /^[a-z-]+$/.test(name) && !name.startsWith('aria-'));
  const literals = [...SOURCE.matchAll(/data-part'?(?:=\{?|: )['"]([a-z-]+)['"]/g)].map(([, name = '']) => name);
  const dynamic = Object.entries(ROW_LISTS).flatMap(([view, parts]) => [view, parts.section, parts.header, parts.row]);
  sameBothWays(new Set([...literals, ...dynamic]), new Set(doc), 'parts');
});

it('lists every state attribute the code sets, and no other', () => {
  const doc = column('| Attribute | On | Values |', 0).filter((name) => name.startsWith('data-'));
  const reactAria = ticked(/React Aria adds its own:([^.]*)\./.exec(SECTION)?.[1] ?? '');
  const code = [...SOURCE.matchAll(/(data-[a-z-]+)'?(?:=["{]|: )/g)]
    .map(([, name = '']) => name)
    .filter((name) => name !== 'data-part' && !reactAria.includes(name));
  // React Aria's Button sets data-pending from isPending; the table lists it.
  if (SOURCE.includes(' isPending=')) code.push('data-pending');
  sameBothWays(new Set(code), new Set(doc), 'state attributes');
});
