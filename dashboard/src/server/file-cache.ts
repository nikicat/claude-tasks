import type { BigIntStats } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';

import { z } from 'zod';

import type { AbsolutePath } from '../model/paths.ts';

// The whole text of a file, as read from disk.
export const FileText = z.string().brand<'FileText'>();
export type FileText = z.infer<typeof FileText>;

type Stamp = Pick<BigIntStats, 'mtimeNs' | 'size'>;

function sameStamp(a: Stamp, b: Stamp): boolean {
  return a.mtimeNs === b.mtimeNs && a.size === b.size;
}

/**
 * Values parsed from files. A file whose modification time and size are
 * unchanged is not read again (docs/design/dashboard/pv.md, "Server (security)").
 */
export class FileCache<T> {
  readonly #entries = new Map<AbsolutePath, { stamp: Stamp; value: T }>();

  /** Returns what `parse` makes of the file's text. Errors when the file cannot be read, or with what `parse` throws. */
  async read(path: AbsolutePath, parse: (text: FileText) => T): Promise<T> {
    const { mtimeNs, size } = await stat(path, { bigint: true });
    const stamp: Stamp = { mtimeNs, size };
    const cached = this.#entries.get(path);
    if (cached && sameStamp(cached.stamp, stamp)) return cached.value;
    const value = parse(FileText.parse(await readFile(path, 'utf8')));
    this.#entries.set(path, { stamp, value });
    return value;
  }
}
