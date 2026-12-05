// Domain types are zod schemas, so a value of one exists only after its schema
// has checked it (docs/adr/0003-zod-schemas-define-domain-types.md).

import { z } from 'zod';

import type { TaskFilePath } from './task.ts';

export const AbsolutePath = z.string().startsWith('/').brand<'AbsolutePath'>();
export type AbsolutePath = z.infer<typeof AbsolutePath>;

// A project's path relative to the scan root. It names the project in the URL
// (docs/design/dashboard/ui.md, "Visibility").
export const ProjectPath = z.string().min(1).refine((p) => !p.startsWith('/'), 'must be relative').brand<'ProjectPath'>();
export type ProjectPath = z.infer<typeof ProjectPath>;

// The path of the project at the scan root itself.
export const ROOT_PROJECT = ProjectPath.parse('.');

/** Returns where the task file of the project is on disk, under the scan root. */
export function taskFilePath(root: AbsolutePath, project: ProjectPath, file: TaskFilePath): AbsolutePath {
  const dir = project === ROOT_PROJECT ? root : `${root}/${project}`;
  return AbsolutePath.parse(`${dir}/${file}`);
}
