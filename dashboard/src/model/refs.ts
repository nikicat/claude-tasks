// Task ids and refs follow the forms that the tasks skill writes
// (skills/tasks/SKILL.md, "Referring to tasks").

import { z } from 'zod';

import { NAME_PATTERN, Namespace, ProjectShortName, projectKey, type ProjectKey, type ProjectName } from './project-name.ts';

// Ids drawn before the skill excluded `i l o u` still exist, so readers accept
// all of 0-9a-z (docs/design/dashboard/data.md, "Input").
const ID = String.raw`[0-9a-z]{5}|\d{4}`;

export const TaskId = z.string().regex(new RegExp(`^(?:${ID})$`)).brand<'TaskId'>();
export type TaskId = z.infer<typeof TaskId>;

export const Ref = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('local'), id: TaskId }),
  z.object({ kind: z.literal('sameNamespace'), project: ProjectShortName, id: TaskId }),
  z.object({ kind: z.literal('qualified'), namespace: Namespace, project: ProjectShortName, id: TaskId }),
]);
export type Ref = z.infer<typeof Ref>;

const PROJECT_PART = String.raw`(?:(?<namespace>${NAME_PATTERN})/)?(?<project>${NAME_PATTERN})#`;
const ID_PART = `T(?<id>${ID})`;
const REF = new RegExp(`^(?:${PROJECT_PART})?${ID_PART}$`);

// A ref as written in a task: `T<id>`, `name#T<id>` or `namespace/name#T<id>`.
export const WrittenRef = z.string().regex(REF).brand<'WrittenRef'>();
export type WrittenRef = z.infer<typeof WrittenRef>;

// The parts a written ref is made of: the project with its `#` (`billing#`), and the id (`Tm3xaj`).
export const WrittenProject = z.string().regex(new RegExp(`^${PROJECT_PART}$`)).brand<'WrittenProject'>();
export type WrittenProject = z.infer<typeof WrittenProject>;
export const WrittenId = z.string().regex(new RegExp(`^${ID_PART}$`)).brand<'WrittenId'>();
export type WrittenId = z.infer<typeof WrittenId>;

// A ref inside prose, bounded as data.md, "Ref grammar" says.
export const REF_IN_PROSE = new RegExp(String.raw`(?<![\w/#.-])(?:${PROJECT_PART})?${ID_PART}(?![\w-])`, 'g');

export const RefText = WrittenRef.transform((text) => {
  const { namespace, project, id } = REF.exec(text)!.groups!;
  if (namespace !== undefined && project !== undefined) return { kind: 'qualified' as const, namespace, project, id };
  if (project !== undefined) return { kind: 'sameNamespace' as const, project, id };
  return { kind: 'local' as const, id };
}).pipe(Ref);

export function idText(id: TaskId): WrittenId {
  return WrittenId.parse(`T${id}`);
}

/** Returns the project part of a ref as written, or null for a local ref. */
export function refProjectText(ref: Ref): WrittenProject | null {
  switch (ref.kind) {
    case 'local':
      return null;
    case 'sameNamespace':
      return WrittenProject.parse(`${ref.project}#`);
    case 'qualified':
      return WrittenProject.parse(`${ref.namespace}/${ref.project}#`);
  }
}

/** Returns the ref as a task file writes it. RefText reads this form back. */
export function refText(ref: Ref): WrittenRef {
  return WrittenRef.parse(`${refProjectText(ref) ?? ''}${idText(ref.id)}`);
}

/**
 * Returns the key of the project that a ref names. A ref without a namespace
 * takes the referring project's namespace, and names a bare project when the
 * referring project has none (data.md, "Ref grammar").
 */
export function namedKey(ref: Extract<Ref, { kind: 'qualified' }>): ProjectKey;
export function namedKey(ref: Exclude<Ref, { kind: 'local' }>, referring: ProjectName): ProjectKey;
export function namedKey(ref: Exclude<Ref, { kind: 'local' }>, referring?: ProjectName): ProjectKey {
  if (ref.kind === 'qualified') return projectKey({ kind: 'qualified', namespace: ref.namespace, name: ref.project });
  const namespace = referring?.kind === 'qualified' ? referring.namespace : null;
  return projectKey(namespace === null ? { kind: 'bare', name: ref.project } : { kind: 'qualified', namespace, name: ref.project });
}

/**
 * Returns the shortest ref to a task in the target project that reads the same
 * from the given project, or the fully qualified ref when there is no project to
 * read it from (data.md, "Ref grammar"). The two projects are different ones.
 */
export function crossProjectRef(target: ProjectName, from: ProjectName | null, id: TaskId): Ref {
  const sameNamespace = target.kind === 'bare' || (from?.kind === 'qualified' && from.namespace === target.namespace);
  if (target.kind === 'qualified' && !sameNamespace) return { kind: 'qualified', namespace: target.namespace, project: target.name, id };
  return { kind: 'sameNamespace', project: target.name, id };
}
