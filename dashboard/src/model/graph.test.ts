import { describe, expect, it } from 'vitest';

import { Digraph } from './graph.ts';

const graph = (edges: string, nodes: string[] = []) =>
  new Digraph(
    nodes,
    edges
      .split(/\s+/)
      .filter(Boolean)
      .map((e) => e.split('>') as [string, string]),
  );

describe('Digraph', () => {
  it('layers a chain and a diamond by their longest path', () => {
    const g = graph('a>b b>c a>d d>e e>c', ['lone']);
    expect(Object.fromEntries(g.layers())).toEqual({ a: 0, b: 1, d: 1, e: 2, c: 3, lone: 0 });
  });

  it('gives no layer to a cycle or anything downstream of it', () => {
    const g = graph('a>b b>c c>b c>d x>y');
    expect(Object.fromEntries(g.layers())).toEqual({ a: 0, b: null, c: null, d: null, x: 0, y: 1 });
  });

  it('treats a self-loop as a cycle', () => {
    expect(Object.fromEntries(graph('a>a a>b').layers())).toEqual({ a: null, b: null });
  });

  it('orders a chain topologically', () => {
    expect(graph('a>b b>c').topologicalOrder()).toEqual(['a', 'b', 'c']);
  });

  it('puts a node that waits on two chains after the later one, each freed node followed by its own chain', () => {
    expect(graph('a>b b>c x>y y>c a>d').topologicalOrder()).toEqual(['a', 'b', 'd', 'x', 'y', 'c']);
  });

  it('breaks ties by the order the graph was given the nodes', () => {
    expect(graph('r>q r>p', ['z', 'r', 'p', 'q']).topologicalOrder()).toEqual(['z', 'r', 'p', 'q']);
  });

  it('leaves out a cycle and what it reaches', () => {
    expect(graph('a>b b>c c>b c>d a>e d>e', ['a']).topologicalOrder()).toEqual(['a']);
  });

  it('walks depth first from each root in turn, visiting each node once, cycles included', () => {
    const visits = graph('u>s u>v v>w x>y y>x').preorder(['u', 'w', 'y', 'x'], 'forward');
    expect(visits.map(({ node, root, depth }) => `${node}<${root}:${depth}`)).toEqual(['u<u:0', 's<u:1', 'v<u:1', 'w<u:2', 'y<y:0', 'x<y:1']);
  });

  it('finds strongly connected components', () => {
    const components = graph('a>b b>c c>a c>d d>e e>d').components().map((c) => c.sort().join(''));
    expect(components.sort()).toEqual(['abc', 'de']);
  });

  it('measures reachability in either direction, without the start', () => {
    const g = graph('a>b b>c a>c c>d');
    expect(Object.fromEntries(g.reachable('a', 'forward'))).toEqual({ b: 1, c: 1, d: 2 });
    expect(Object.fromEntries(g.reachable('d', 'backward'))).toEqual({ c: 1, b: 2, a: 2 });
    expect(g.reachable('d', 'forward').size).toBe(0);
  });

  it('handles a long chain without overflowing the stack', () => {
    const n = 20_000;
    const g = new Digraph(
      [],
      Array.from({ length: n - 1 }, (_, i) => [`n${i}`, `n${i + 1}`] as const),
    );
    expect(g.layers().get(`n${n - 1}`)).toBe(n - 1);
    expect(g.components()).toHaveLength(n);
  });
});
