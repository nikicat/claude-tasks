// A project is a directory that holds a `.tasks/` directory. Nothing else about
// it is assumed, version control included (docs/adr/0004-no-vcs-dependency.md).

import { z } from 'zod';

import { ProjectPath } from './paths.ts';
import { ProjectKey, projectKey, ProjectName } from './project-name.ts';
import { TasksEntry } from './task.ts';

export const ProjectProblem = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('bad-task-file'), file: TasksEntry }),
  z.object({ kind: z.literal('unreadable-task-file'), file: TasksEntry, message: z.string() }),
]);
export type ProjectProblem = z.infer<typeof ProjectProblem>;

export const Project = z
  .object({
    path: ProjectPath,
    name: ProjectName,
    // Refs name a project by its key (data.md, "Resolution").
    key: ProjectKey,
    problems: z.array(ProjectProblem),
  })
  .refine((p) => p.key === projectKey(p.name), { message: 'key is not the key of name', path: ['key'] });
export type Project = z.infer<typeof Project>;

/** Orders projects by key, then path, the order of a snapshot's projects. */
export function compareProjects(a: Project, b: Project): number {
  return a.key.localeCompare(b.key) || a.path.localeCompare(b.path);
}
