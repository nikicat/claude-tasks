import { relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ProjectPath, ROOT_PROJECT, taskFilePath } from '../model/paths.ts';
import { TaskFilePath } from '../model/task.ts';
import { absolutePath, projectPath } from './paths.ts';

describe('projectPath', () => {
  it('gives the scan root the root project path', () => {
    const root = absolutePath('/scan');
    const file = TaskFilePath.parse('.tasks/aaaaa-a.md');
    expect(projectPath(relative(root, root))).toBe(ROOT_PROJECT);
    expect(taskFilePath(root, ROOT_PROJECT, file)).toBe('/scan/.tasks/aaaaa-a.md');
    expect(taskFilePath(root, projectPath(relative(root, '/scan/api')), file)).toBe('/scan/api/.tasks/aaaaa-a.md');
  });
});

describe('ProjectPath', () => {
  it('rejects a path with a tab or a line break, since it would split a line of the task list', () => {
    expect(ProjectPath.safeParse('a\tb').success).toBe(false);
    expect(ProjectPath.safeParse('a\nb').success).toBe(false);
    expect(ProjectPath.safeParse('a/b').success).toBe(true);
  });
});
