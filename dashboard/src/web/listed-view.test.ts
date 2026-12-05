import { describe, expect, it } from 'vitest';

import { stepTarget } from './listed-view.ts';

describe('stepTarget', () => {
  const rows = ['a', 'b', 'c'];

  it('steps to the next or previous row, and to none past either end', () => {
    expect(stepTarget(rows, 1, 1)).toBe('c');
    expect(stepTarget(rows, 1, -1)).toBe('a');
    expect(stepTarget(rows, 2, 1)).toBeUndefined();
    expect(stepTarget(rows, 0, -1)).toBeUndefined();
  });

  it('steps from no position to the first or the last row', () => {
    expect(stepTarget(rows, null, 1)).toBe('a');
    expect(stepTarget(rows, null, -1)).toBe('c');
    expect(stepTarget([], null, 1)).toBeUndefined();
  });
});
