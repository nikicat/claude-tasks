// A project is a directory that holds a `.tasks/` directory. Nothing else about
// it is assumed, version control included (docs/adr/0004-no-vcs-dependency.md).

import { z } from 'zod';

import { ProjectPath } from './paths.ts';
import { ProjectName } from './project-name.ts';
import { TasksEntry } from './task.ts';

export const ProjectProblem = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('bad-task-file'), file: TasksEntry }),
  z.object({ kind: z.literal('unreadable-task-file'), file: TasksEntry, message: z.string() }),
]);
export type ProjectProblem = z.infer<typeof ProjectProblem>;

export const Project = z.object({
  path: ProjectPath,
  name: ProjectName,
  problems: z.array(ProjectProblem),
});
export type Project = z.infer<typeof Project>;
