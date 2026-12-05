export type Direction = 'forward' | 'backward';

// A node reached by a depth-first walk, with the root the walk started from and its depth below that root.
export interface Visit<N> {
  node: N;
  root: N;
  depth: number;
}

// The walks keep explicit stacks of frames, so a deep graph cannot overflow the call stack.
export class Digraph<N extends string> {
  readonly #forward = new Map<N, Set<N>>();
  readonly #backward = new Map<N, Set<N>>();

  constructor(nodes: Iterable<N>, edges: Iterable<readonly [from: N, to: N]>) {
    for (const node of nodes) this.#add(node);
    for (const [from, to] of edges) {
      this.#add(from).add(to);
      this.#add(to);
      this.#backward.get(to)!.add(from);
    }
  }

  get nodes(): N[] {
    return [...this.#forward.keys()];
  }

  next(node: N, direction: Direction): ReadonlySet<N> {
    return (direction === 'forward' ? this.#forward : this.#backward).get(node) ?? new Set();
  }

  /** Returns every node reachable from the start in one direction, with its distance in edges. The start itself is left out. */
  reachable(start: N, direction: Direction): Map<N, number> {
    const distance = new Map<N, number>([[start, 0]]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i]!;
      for (const next of this.next(node, direction)) {
        if (distance.has(next)) continue;
        distance.set(next, distance.get(node)! + 1);
        queue.push(next);
      }
    }
    distance.delete(start);
    return distance;
  }

  /** Returns the nodes depth first in preorder, walking from each root in turn. Each node is visited once, from the first root that reaches it. */
  preorder(roots: Iterable<N>, direction: Direction): Visit<N>[] {
    const seen = new Set<N>();
    const visits: Visit<N>[] = [];
    for (const root of roots) {
      if (seen.has(root)) continue;
      const frames: Iterator<N>[] = [];
      const enter = (node: N) => {
        seen.add(node);
        visits.push({ node, root, depth: frames.length });
        frames.push(this.next(node, direction).values());
      };
      enter(root);
      while (frames.length > 0) {
        const step = frames.at(-1)!.next();
        if (step.done) frames.pop();
        else if (!seen.has(step.value)) enter(step.value);
      }
    }
    return visits;
  }

  /** Returns the strongly connected components. A node on no cycle is a component of its own. */
  components(): N[][] {
    const index = new Map<N, number>();
    const low = new Map<N, number>();
    const onStack = new Set<N>();
    const stack: N[] = [];
    const result: N[][] = [];
    for (const root of this.nodes) {
      if (index.has(root)) continue;
      const frames: { node: N; edges: Iterator<N> }[] = [];
      const enter = (node: N) => {
        index.set(node, index.size);
        low.set(node, index.get(node)!);
        stack.push(node);
        onStack.add(node);
        frames.push({ node, edges: this.next(node, 'forward').values() });
      };
      enter(root);
      while (frames.length > 0) {
        const frame = frames.at(-1)!;
        const step = frame.edges.next();
        if (!step.done) {
          const next = step.value;
          if (!index.has(next)) enter(next);
          else if (onStack.has(next)) low.set(frame.node, Math.min(low.get(frame.node)!, index.get(next)!));
          continue;
        }
        frames.pop();
        const parent = frames.at(-1);
        if (parent) low.set(parent.node, Math.min(low.get(parent.node)!, low.get(frame.node)!));
        if (low.get(frame.node) === index.get(frame.node)) {
          const component: N[] = [];
          let member: N;
          do {
            member = stack.pop()!;
            onStack.delete(member);
            component.push(member);
          } while (member !== frame.node);
          result.push(component);
        }
      }
    }
    return result;
  }

  /**
   * Returns each node's layer: 0 for a node with no incoming edge, otherwise one
   * more than the highest layer among its predecessors. Nodes on a cycle, and
   * nodes reachable from one, have no layer (null).
   */
  layers(): Map<N, number | null> {
    const layer = new Map<N, number | null>(this.nodes.map((node) => [node, null]));
    for (const node of this.topologicalOrder()) {
      const below = [...this.next(node, 'backward')].map((p) => layer.get(p)!);
      layer.set(node, below.length === 0 ? 0 : Math.max(...below) + 1);
    }
    return layer;
  }

  /**
   * Returns the nodes in a depth-first topological order. A node is ready when all its predecessors have come,
   * and the next node is always one that became ready last. Nodes that become ready together go in the order
   * the graph was given them. Nodes on a cycle, and nodes reachable from one, are left out.
   */
  topologicalOrder(): N[] {
    const left = this.#onOrAfterCycle();
    const position = new Map(this.nodes.map((node, i) => [node, i]));
    const waiting = new Map<N, number>();
    for (const node of this.nodes) if (!left.has(node)) waiting.set(node, this.next(node, 'backward').size);
    const ready = [...waiting.keys()].filter((node) => waiting.get(node) === 0).reverse();
    const order: N[] = [];
    for (let node = ready.pop(); node !== undefined; node = ready.pop()) {
      order.push(node);
      const freed = [...this.next(node, 'forward')].filter((next) => {
        if (left.has(next)) return false;
        waiting.set(next, waiting.get(next)! - 1);
        return waiting.get(next) === 0;
      });
      ready.push(...freed.sort((a, b) => position.get(b)! - position.get(a)!));
    }
    return order;
  }

  // The nodes on a cycle, and the nodes reachable from one.
  #onOrAfterCycle(): Set<N> {
    const cyclic = this.components()
      .filter((c) => c.length > 1 || this.next(c[0]!, 'forward').has(c[0]!))
      .flat();
    const found = new Set<N>(cyclic);
    for (const node of cyclic) for (const next of this.reachable(node, 'forward').keys()) found.add(next);
    return found;
  }

  #add(node: N): Set<N> {
    let out = this.#forward.get(node);
    if (!out) {
      out = new Set();
      this.#forward.set(node, out);
      this.#backward.set(node, new Set());
    }
    return out;
  }
}
