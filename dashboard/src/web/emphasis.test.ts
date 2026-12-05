import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { byId, graph, UMBRELLA_AND_CHAINS } from '../../test/graphs.ts';
import type { TaskId } from '../model/refs.ts';
import { taskKey } from '../model/task-graph.ts';
import { Board } from './board.ts';
import { emphasisLabel, Highlight } from './emphasis.ts';

const board = new Board(graph(UMBRELLA_AND_CHAINS));

describe('Highlight', () => {
  const get = (id: z.input<typeof TaskId>) => byId(board.graph, 'api', id);
  const highlight = new Highlight(board.relations, get('bbbbb'));

  it('marks the selected task, its direct relations and the rest of its chain, each with a label', () => {
    expect(highlight.of(taskKey(get('bbbbb')))).toEqual({ level: 'selected' });
    expect(emphasisLabel(highlight.of(taskKey(get('aaaaa'))))).toBe('needed by selected');
    expect(emphasisLabel(highlight.of(taskKey(get('ccccc'))))).toBe('waits on selected');
    expect(highlight.of(taskKey(get('sssss')))).toEqual({ level: 'none' });
    expect(highlight.selectedKey).toBe(taskKey(get('bbbbb')));
    expect(['aaaaa', 'bbbbb', 'ccccc', 'sssss'].filter((id) => highlight.isRelated(taskKey(get(id))))).toEqual(['aaaaa', 'ccccc']);
  });

  it('counts related tasks that are not shown', () => {
    expect(highlight.count(new Set([taskKey(get('bbbbb')), taskKey(get('aaaaa'))]))).toEqual({
      up: { direct: 1, indirect: 0 },
      down: { direct: 0, indirect: 0 },
      hidden: 1,
    });
  });

  it('labels the chain further out by distance', () => {
    const far = new Highlight(board.relations, get('aaaaa'));
    expect(emphasisLabel(far.of(taskKey(get('ccccc'))))).toBe('2 steps after selected');
  });
});

