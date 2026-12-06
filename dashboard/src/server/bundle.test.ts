// The slash command runs the bundle that the server build writes
// (docs/design/dashboard/pv.md, "CLI and plugin integration").

import { readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import serverConfig from '../../vite.server.config.ts';

const PACKAGE_DIR = fileURLToPath(new URL('../..', import.meta.url));
const REPO_ROOT = join(PACKAGE_DIR, '..');

describe('the server bundle', () => {
  it('is the file that commands/dashboard.md allows and runs', () => {
    const { outDir } = serverConfig.build ?? {};
    const output = serverConfig.build?.rolldownOptions?.output;
    const entry = Array.isArray(output) ? undefined : output?.entryFileNames;
    if (typeof outDir !== 'string' || typeof entry !== 'string') {
      throw new Error('the server build names no bundle file');
    }
    const bundle = relative(REPO_ROOT, resolve(PACKAGE_DIR, outDir, entry));
    const command = readFileSync(join(REPO_ROOT, 'commands/dashboard.md'), 'utf8');
    expect(command.split(`"\${CLAUDE_PLUGIN_ROOT}/${bundle}"`).length - 1).toBeGreaterThanOrEqual(2);
  });
});
