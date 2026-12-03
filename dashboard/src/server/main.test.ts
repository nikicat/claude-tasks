import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

import { makeFixture } from '../../test/fixtures.ts';
import { Snapshot } from '../model/snapshot.ts';

const MAIN = fileURLToPath(new URL('./main.ts', import.meta.url));
const run = (...args: string[]) =>
  promisify(execFile)('node', [MAIN, ...args]).then(
    ({ stdout }) => ({ code: 0, stdout, stderr: '' }),
    (error: { code: number; stdout: string; stderr: string }) => error,
  );

describe('main', () => {
  it('prints the snapshot of the given directory', async () => {
    using f = makeFixture([{ at: 'api' }]);
    const { code, stdout } = await run('json', f.root);
    expect(code).toBe(0);
    expect(Snapshot.decode(JSON.parse(stdout)).root).toBe(f.root);
  });

  it.each([[], ['serve'], ['json', 'a', 'b'], ['--bogus']])('exits 2 with usage for %j', async (...args) => {
    const { code, stderr } = await run(...args);
    expect(code).toBe(2);
    expect(stderr).toContain('usage:');
  });
});
