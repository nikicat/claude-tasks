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

  it('prints the task list of the given directory', async () => {
    using f = makeFixture([{ at: 'api' }]);
    const { code, stdout } = await run('list', f.root);
    expect(code).toBe(0);
    expect(stdout.split('\n')[0]).toBe('project\tid\tplanning\twaits-on\tneeded-by\tunresolved\tfile\ttitle');
  });

  it('prints the projects of the given directory', async () => {
    using f = makeFixture([{ at: 'api', tasks: {} }]);
    const { code, stdout } = await run('projects', f.root);
    expect(code).toBe(0);
    expect(stdout).toBe('path\tname\napi\tapi\n');
  });

  it.each([['json', 'a', 'b'], ['list', 'a', 'b'], ['projects', 'a', 'b'], ['a', 'b'], ['--port', 'x'], ['--port', '1e3'], ['--port', '70000'], ['--bogus']])('exits 2 with usage for %j', async (...args) => {
    const { code, stderr } = await run(...args);
    expect(code).toBe(2);
    expect(stderr).toContain('usage:');
  });

  it.each([['json'], ['list'], []])('exits 2 for %j when DIR is not a directory', async (...args) => {
    using f = makeFixture([]);
    const missing = `${f.root}/missing`;
    const { code, stderr } = await run(...args, missing);
    expect(code).toBe(2);
    expect(stderr).toContain(`not a directory: ${missing}`);
  });
});
