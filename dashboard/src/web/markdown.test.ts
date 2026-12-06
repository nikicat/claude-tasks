import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString } from 'mdast-util-to-string';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Markdown, { type ExtraProps } from 'react-markdown';
import { visit } from 'unist-util-visit';
import { describe, expect, it } from 'vitest';

import type { Ref } from '../model/refs.ts';
import { remarkDropTitle, remarkTaskRefs, taskRefOf } from './markdown.ts';

const refsIn = (text: string) => {
  const tree = fromMarkdown(text);
  remarkTaskRefs()(tree);
  const found: string[] = [];
  visit(tree, 'taskRef', (node) => {
    found.push(toString(node));
  });
  return found;
};

describe('remarkTaskRefs', () => {
  it('finds every ref form in prose', () => {
    expect(refsIn('After T7kq2x, billing#Tm3xaj and acme/web#Tq8rmd (and T0012).')).toEqual(['T7kq2x', 'billing#Tm3xaj', 'acme/web#Tq8rmd', 'T0012']);
  });

  it('leaves refs in code, in links, and inside longer words or paths', () => {
    expect(refsIn('`T7kq2x`\n\n```\nT7kq2x\n```\n\n[T7kq2x](https://x.test) [*T7kq2x*](https://x.test) xT7kq2x T7kq2xx src/T7kq2x')).toEqual([]);
  });

  it('renders a ref as a link that taskRefOf reads back', () => {
    const links: (Ref | undefined)[] = [];
    const a = ({ node }: ExtraProps) => {
      links.push(taskRefOf(node));
      return null;
    };
    renderToStaticMarkup(createElement(Markdown, { remarkPlugins: [remarkTaskRefs], components: { a } }, 'See billing#Tm3xaj and [docs](https://x.test).'));
    expect(links).toEqual([{ kind: 'sameNamespace', project: 'billing', id: 'm3xaj' }, undefined]);
  });
});

describe('remarkDropTitle', () => {
  it('drops the first level-1 heading only', () => {
    const tree = fromMarkdown('# Title\n\n## Goal\n\nText\n\n# Other');
    remarkDropTitle()(tree);
    expect(toString(tree)).toBe('GoalTextOther');
  });
});
