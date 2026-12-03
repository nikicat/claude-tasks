import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

import { makeFixture } from '../../test/fixtures.ts';
import { TaskGraph } from '../model/task-graph.ts';

const MAIN = fileURLToPath(new URL('./main.ts', import.meta.url));
const run = (...args: string[]) =>
  promisify(execFile)('node', [MAIN, ...args]).then(
    ({ stdout }) => ({ code: 0, stdout, stderr: '' }),
    (error: { code: number; stdout: string; stderr: string }) => error,
  );

describe('main', () => {
  it('prints the resolved task graph of the given directory', async () => {
    using f = makeFixture([{ at: 'api' }]);
    const { code, stdout } = await run('json', f.root);
    expect(code).toBe(0);
    expect(TaskGraph.decode(JSON.parse(stdout)).root).toBe(f.root);
  });

  it.each([['json', 'a', 'b'], ['a', 'b'], ['--port', 'x'], ['--port', '1e3'], ['--port', '70000'], ['--bogus']])('exits 2 with usage for %j', async (...args) => {
    const { code, stderr } = await run(...args);
    expect(code).toBe(2);
    expect(stderr).toContain('usage:');
  });
});
