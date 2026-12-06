// A task is everything read from one task file. Its refs are parsed but not yet
// resolved to other tasks (docs/design/dashboard/fr-dp.md, R4).

import { z } from 'zod';

import { FITS_ONE_CELL, ProjectPath } from './paths.ts';
import { Ref, TaskId } from './refs.ts';

export const TASKS_DIR = '.tasks';

// A path under a project's tasks directory, relative to the project.
export const TasksEntry = z.templateLiteral([TASKS_DIR, '/', z.string()]);
export type TasksEntry = z.infer<typeof TasksEntry>;
export const Slug = z.string().regex(/^[^/]+$/).brand<'Slug'>();
export type Slug = z.infer<typeof Slug>;
export const TaskFilePath = z.templateLiteral([TASKS_DIR, '/', TaskId, '-', Slug, '.md']).check(FITS_ONE_CELL);
export type TaskFilePath = z.infer<typeof TaskFilePath>;

export const Tag = z.string().min(1).brand<'Tag'>();
export type Tag = z.infer<typeof Tag>;
export const Markdown = z.string().brand<'Markdown'>();
export type Markdown = z.infer<typeof Markdown>;
// Text with no markup, such as a heading with its formatting removed.
export const PlainText = z.string().brand<'PlainText'>();
export type PlainText = z.infer<typeof PlainText>;

// A task's own status. Whether it is blocked is not a property of the task but
// of its deps, so it is derived, never written (ADR 0005).
export const Status = z.enum(['todo', 'doing']);
export type Status = z.infer<typeof Status>;

// A `blocked` status, written before ADR 0005, reads as todo.
const LEGACY_BLOCKED = 'blocked';

export const StatusField = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('set'), status: Status }),
  z.object({ kind: z.literal('unknown'), asWritten: z.string() }),
  z.object({ kind: z.literal('missing') }),
]);
export type StatusField = z.infer<typeof StatusField>;

export function parseStatus(asWritten: string | undefined): StatusField {
  if (asWritten === undefined) return { kind: 'missing' };
  if (asWritten === LEGACY_BLOCKED) return { kind: 'set', status: 'todo' };
  const status = Status.safeParse(asWritten);
  return status.success ? { kind: 'set', status: status.data } : { kind: 'unknown', asWritten };
}

export const SectionName = z.enum(['goal', 'decisions', 'ruledOut', 'state', 'next']);
export type SectionName = z.infer<typeof SectionName>;

export const TaskProblem = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('no-front-matter') }),
  z.object({ kind: z.literal('bad-front-matter'), message: z.string() }),
  z.object({ kind: z.literal('bad-ref'), asWritten: z.string() }),
  z.object({ kind: z.literal('no-title') }),
]);
export type TaskProblem = z.infer<typeof TaskProblem>;

export const Task = z.object({
  // The project whose `.tasks/` holds the file.
  project: ProjectPath,
  id: TaskId,
  file: TaskFilePath,
  title: PlainText,
  status: StatusField,
  deps: z.array(Ref),
  tags: z.array(Tag),
  partOf: z.array(Ref),
  sections: z.partialRecord(SectionName, Markdown),
  // The Markdown after the front matter.
  body: Markdown,
  // Front-matter keys the task format does not define, with their YAML values.
  extra: z.record(z.string(), z.unknown()),
  problems: z.array(TaskProblem),
});
export type Task = z.infer<typeof Task>;
