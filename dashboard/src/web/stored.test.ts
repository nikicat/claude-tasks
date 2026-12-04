// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { Stored } from './stored.ts';

const Count = z.codec(z.string(), z.number().int(), { decode: Number, encode: String });

describe('Stored', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('round-trips a value, and null forgets it', () => {
    const count = new Stored('count', Count);
    expect(count.get()).toBeNull();
    count.set(3);
    expect(count.get()).toBe(3);
    count.set(null);
    expect(count.get()).toBeNull();
  });

  it('keeps values of different names apart', () => {
    new Stored('a', Count).set(1);
    expect(new Stored('b', Count).get()).toBeNull();
  });

  it('reads a value that does not decode as null', () => {
    new Stored('count', z.string()).set('many');
    expect(new Stored('count', Count).get()).toBeNull();
  });

  it('reads null and stores nothing when storage is blocked', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('blocked');
      });
    }
    const count = new Stored('count', Count);
    expect(() => count.set(3)).not.toThrow();
    expect(() => count.set(null)).not.toThrow();
    expect(count.get()).toBeNull();
  });
});
