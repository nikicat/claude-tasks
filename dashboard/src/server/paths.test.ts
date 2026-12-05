import { relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ROOT_PROJECT, taskFilePath } from '../model/paths.ts';
import { absolutePath, projectPath } from './paths.ts';

describe('projectPath', () => {
  it('gives the scan root the root project path', () => {
    const root = absolutePath('/scan');
    expect(projectPath(relative(root, root))).toBe(ROOT_PROJECT);
    expect(taskFilePath(root, ROOT_PROJECT, '.tasks/aaaaa-a.md')).toBe('/scan/.tasks/aaaaa-a.md');
    expect(taskFilePath(root, projectPath(relative(root, '/scan/api')), '.tasks/aaaaa-a.md')).toBe('/scan/api/.tasks/aaaaa-a.md');
  });
});
