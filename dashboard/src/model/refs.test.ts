import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { ProjectName, type Namespace, type ProjectShortName } from './project-name.ts';
import { crossProjectRef, idText, Ref, RefText, refProjectText, refText, TaskId } from './refs.ts';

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

describe('refText', () => {
  it.each(['T7kq2x', 'billing#Tm3xaj', 'acme/web#T0007'])('writes %s back as RefText read it', (text) => {
    expect(refText(RefText.parse(text))).toBe(text);
  });
});

describe('a written ref', () => {
  const refs = [
    { kind: 'local', id: '7kq2x' },
    { kind: 'sameNamespace', project: 'billing', id: 'm3xaj' },
    { kind: 'qualified', namespace: 'acme', project: 'web', id: '0007' },
  ].map((r) => Ref.parse(r));

  it.each(refs)('reads back as the ref it was written from: %o', (ref) => {
    expect(RefText.parse(refText(ref))).toEqual(ref);
  });

  it.each(refs)('reads back from its parts: %o', (ref) => {
    expect(RefText.parse(`${refProjectText(ref) ?? ''}${idText(ref.id)}`)).toEqual(ref);
  });
});

describe('crossProjectRef', () => {
  const name = (namespace: z.input<typeof Namespace>, short: z.input<typeof ProjectShortName>) => ProjectName.parse({ kind: 'qualified', namespace, name: short });
  const id = TaskId.parse('7kq2x');

  it('leaves out a namespace the two projects share, and keeps any other', () => {
    expect(refText(crossProjectRef(name('acme', 'web'), name('acme', 'api'), id))).toBe('web#T7kq2x');
    expect(refText(crossProjectRef(name('acme', 'web'), name('nb', 'api'), id))).toBe('acme/web#T7kq2x');
    expect(refText(crossProjectRef(name('acme', 'web'), null, id))).toBe('acme/web#T7kq2x');
  });
});
