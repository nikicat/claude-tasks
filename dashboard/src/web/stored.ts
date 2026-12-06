// Preferences that this browser keeps in local storage between visits (ui.md,
// "Layout" and "Visibility"). Storage can be missing or blocked. A value then
// reads as missing, and storing it does nothing.

import type { z } from 'zod';

/** A value kept in local storage under one name, in the text form that its codec gives (ADR 0003). */
export class Stored<T> {
  readonly #key: string;
  readonly #codec: z.ZodType<T, string>;

  constructor(name: string, codec: z.ZodType<T, string>) {
    this.#key = `claude-tasks:${name}`;
    this.#codec = codec;
  }

  /** Returns the stored value, or null when none is stored or the stored text does not decode. */
  get(): T | null {
    try {
      const text = localStorage.getItem(this.#key);
      return text === null ? null : (this.#codec.safeDecode(text).data ?? null);
    } catch {
      return null;
    }
  }

  /** Stores the value, or forgets it for null. */
  set(value: T | null): void {
    const text = value === null ? null : this.#codec.encode(value);
    try {
      if (text === null) localStorage.removeItem(this.#key);
      else localStorage.setItem(this.#key, text);
    } catch {}
  }
}
