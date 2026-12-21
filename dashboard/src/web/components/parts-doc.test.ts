// ui.md, "Customizing the look", lists every part and state a user stylesheet
// may select on (fr-dp.md, rule R5). This checks the lists against the code.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Nodes, Root } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { toString } from 'mdast-util-to-string';
import { gfmTable } from 'micromark-extension-gfm-table';
import { visit } from 'unist-util-visit';
import { expect, it } from 'vitest';

import { captures } from '../../../test/captures.ts';
import { ROW_LISTS } from './RowList.tsx';

const WEB = join(import.meta.dirname, '..');
const UI = fromMarkdown(readFileSync(join(WEB, '../../../docs/design/dashboard/ui.md'), 'utf8'), {
  extensions: [gfmTable()],
  mdastExtensions: [gfmTableFromMarkdown()],
});
// The nodes after the heading "Customizing the look", up to the next heading of its level.
const SECTION: Root = (() => {
  const start = UI.children.findIndex(
    (node) => node.type === 'heading' && node.depth === 2 && toString(node) === 'Customizing the look',
  );
  if (start === -1) throw new Error('ui.md has no section "Customizing the look"');
  const rest = UI.children.slice(start + 1);
  const end = rest.findIndex((node) => node.type === 'heading' && node.depth <= 2);
  return { type: 'root', children: end === -1 ? rest : rest.slice(0, end) };
})();
const SOURCE = readdirSync(WEB, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
  .map((file) => readFileSync(join(WEB, file), 'utf8'))
  .join('\n');

const ticked = (node: Nodes) => {
  const names: string[] = [];
  visit(node, 'inlineCode', ({ value }) => void names.push(value));
  return names;
};
// The inline code in column `index` of every body row of the table whose header row is `header`.
const column = (header: string[], index: number) => {
  const names: string[] = [];
  visit(SECTION, 'table', ({ children: [head, ...rows] }) => {
    if (head?.children.map((cell) => toString(cell)).join('|') !== header.join('|')) return;
    names.push(...rows.flatMap(({ children: cells }) => (cells[index] ? ticked(cells[index]) : [])));
  });
  return names;
};
// The inline code of the paragraph that starts with `lead`.
const paragraph = (lead: string) => {
  const names: string[] = [];
  visit(SECTION, 'paragraph', (node) => {
    if (toString(node).startsWith(lead)) names.push(...ticked(node));
  });
  return names;
};
const sameBothWays = (code: Set<string>, doc: Set<string>, what: string) => {
  expect([...code].filter((name) => !doc.has(name)), `${what} the code sets but ui.md lacks`).toEqual([]);
  expect([...doc].filter((name) => !code.has(name)), `${what} ui.md lists but no code sets`).toEqual([]);
};

it('lists every part the code sets, and no other', () => {
  // A cell also names refs (`billing#`) and aria attributes; parts are plain kebab-case.
  const doc = column(['Where', 'Parts'], 1).filter((name) => /^[a-z-]+$/.test(name) && !name.startsWith('aria-'));
  const literals = captures(SOURCE, /data-part'?(?:=\{?|: )['"]([a-z-]+)['"]/g);
  const dynamic = Object.entries(ROW_LISTS).flatMap(([view, parts]) => [view, parts.section, parts.header, parts.row]);
  sameBothWays(new Set([...literals, ...dynamic]), new Set(doc), 'parts');
});

it('lists every state attribute the code sets, and no other', () => {
  const doc = column(['Attribute', 'On', 'Values'], 0).filter((name) => name.startsWith('data-'));
  const reactAria = paragraph('React Aria adds its own:');
  const code = captures(SOURCE, /(data-[a-z-]+)'?(?:=["{]|: )/g).filter(
    (name) => name !== 'data-part' && !reactAria.includes(name),
  );
  // React Aria's Button sets data-pending from isPending; the table lists it.
  if (SOURCE.includes(' isPending=')) code.push('data-pending');
  sameBothWays(new Set(code), new Set(doc), 'state attributes');
});
