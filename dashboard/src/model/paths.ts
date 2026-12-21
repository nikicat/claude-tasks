// Domain types are zod schemas, so a value of one exists only after its schema
// has checked it (ADR 0003).

import { z } from 'zod';

import type { TaskFilePath } from './task.ts';

export const AbsolutePath = z.string().startsWith('/').brand<'AbsolutePath'>();
export type AbsolutePath = z.infer<typeof AbsolutePath>;

export const FITS_ONE_CELL = z.refine<string>(fitsOneCell, 'must not hold a tab or a line break');

// A project's path relative to the scan root. It names the project in the URL
// (docs/design/dashboard/ui.md, "Visibility").
export const ProjectPath = z
  .string()
  .min(1)
  .refine((p) => !p.startsWith('/'), 'must be relative')
  .check(FITS_ONE_CELL)
  .brand<'ProjectPath'>();
export type ProjectPath = z.infer<typeof ProjectPath>;

// The path of the project at the scan root itself.
export const ROOT_PROJECT = ProjectPath.parse('.');

/** Returns where the task file of the project is on disk, under the scan root. */
export function taskFilePath(root: AbsolutePath, project: ProjectPath, file: TaskFilePath): AbsolutePath {
  const dir = project === ROOT_PROJECT ? root : `${root}/${project}`;
  return AbsolutePath.parse(`${dir}/${file}`);
}

/**
 * Checks whether a name fits one cell of the `list` and `projects` text
 * (docs/design/dashboard/pv.md, "CLI and plugin integration").
 */
export function fitsOneCell(name: string): boolean {
  return !/[\t\n\r]/.test(name);
}
