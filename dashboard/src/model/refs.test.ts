import { describe, expect, it } from 'vitest';

import { RefText, TaskId } from './refs.ts';

describe('TaskId', () => {
  it.each(['7kq2x', 'x4guw', '0007'])('accepts %s', (text) => {
    expect(TaskId.parse(text)).toBe(text);
  });

  it.each(['7KQ2X', '7kq2', '7kq2xy', '007', 'T7kq2x', ''])('rejects %s', (text) => {
    expect(TaskId.safeParse(text).success).toBe(false);
  });
});

describe('RefText', () => {
  it('reads the three forms', () => {
    expect(RefText.parse('T7kq2x')).toEqual({ kind: 'local', id: '7kq2x' });
    expect(RefText.parse('billing#Tm3xaj')).toEqual({ kind: 'sameNamespace', project: 'billing', id: 'm3xaj' });
    expect(RefText.parse('acme/web#T0007')).toEqual({ kind: 'qualified', namespace: 'acme', project: 'web', id: '0007' });
  });

  it.each(['7kq2x', 'T7kq2xy', '#T7kq2x', 'a/b/c#T7kq2x', 'billing#', 'billing#T7kq2x.'])('rejects %s', (text) => {
    expect(RefText.safeParse(text).success).toBe(false);
  });
});
